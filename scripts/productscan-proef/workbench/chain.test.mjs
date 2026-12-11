import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {measure} from './chain.mjs';

const core=await import(pathToFileURL(resolve(process.env.PRODUCTSCAN_EAIWORK,'packages/core/src/index.ts')));
const readBytes=name=>readFileSync(new URL('../'+name,import.meta.url));
const options={core,pack:JSON.parse(readBytes('pack.json')),revision:'a'.repeat(40),
  runSourceTests:()=>true,readBytes};
test('bestaande meetuitvoer stroomt door zonder vals vrijgavesignaal',()=>{
  const r=measure(options);
  assert.equal(r.steps.bron.reason,'geen-actieve-bron');
  assert.equal(r.steps.ocr.evidence.observations,15);
  assert.equal(r.steps.vision.evidence.observations,16);
  assert.deepEqual(r.steps.vergelijking.dependencies,[r.steps.ocr.sha256,r.steps.vision.sha256]);
  assert.equal(r.steps.vergelijking.reason,'verschillende-meetprotocollen');
  assert.equal(r.releaseAuthorized,false);
});
test('ontbrekende beeldmeting en mislukte bronchecks blokkeren',()=>{
  const r=measure({...options,runSourceTests:()=>false,readBytes:name=>name.endsWith('measurements.json')?
    Buffer.from(JSON.stringify({ocr:JSON.parse(readBytes(name)).ocr})):readBytes(name)});
  assert.equal(r.steps.bron.reason,'brontests-mislukt');
  assert.equal(r.steps.vision.outcome,'blocked');
  assert.equal(r.steps.vergelijking.reason,'routebewijs-ontbreekt');
  assert.equal(r.releaseAuthorized,false);
});
test('een herhaling heeft dezelfde hash, een andere revisie niet',()=>{
  assert.equal(measure(options).sha256,measure(options).sha256);
  assert.notEqual(measure(options).sha256,measure({...options,revision:'b'.repeat(40)}).sha256);
});
test('extra velden worden niet doorgestuurd als bewijs',()=>{
  const r=measure({...options,readBytes:name=>{
    if(!name.endsWith('measurements.json'))return readBytes(name);
    const data=JSON.parse(readBytes(name));data.ocr.invoer='niet meesturen';
    return Buffer.from(JSON.stringify(data));
  }});
  assert.equal(r.steps.ocr.outcome,'blocked');
  assert.ok(!JSON.stringify(r).includes('niet meesturen'));
});
const fresh={protocol:'ocr-vraagproef-v1',modelRevision:'1427fd652930e4ba29e8149678df786c240d8825',
  browser:'158.0.8127.0',observations:40,positiveCases:20,negativeCases:20,correctModel:7,correctRules:8,
  negativePasses:9,orderChanges:0,rawSha256:'c'.repeat(64)};
test('verse OCR-inferentie wordt doorgegeven zonder een vergelijkbare beeldmeting te verzinnen',()=>{
  const r=measure({...options,freshOcr:fresh});
  assert.equal(r.steps.ocr.reason,'nieuwe-browsermeting-op-synthetische-etiketten');
  assert.equal(r.steps.ocr.evidence.negativePasses,9);
  assert.equal(r.steps.vergelijking.dependencies[0],r.steps.ocr.sha256);
  assert.equal(r.steps.vergelijking.reason,'verschillende-meetprotocollen');
  assert.equal(r.releaseAuthorized,false);
});
test('mislukte nieuwe inferentie valt niet stil terug op oude resultaten',()=>{
  for(const bad of [null,{...fresh,transcript:'geen uitvoer naar buiten'},{...fresh,negativePasses:21}]){
    const r=measure({...options,freshOcr:bad});
    assert.equal(r.steps.ocr.outcome,'blocked');
    assert.equal(r.steps.vergelijking.reason,'routebewijs-ontbreekt');
    assert.deepEqual(r.steps.ocr.evidence,{});
  }
});
test('gelijke synthetische beelden leveren een vergelijking op, geen vrijgave',()=>{
  const counts={exact:0,correctRule:0,excludedPasses:0};
  const scene={ocr:{...counts,exact:8},vision:counts,ocrModel:3};
  const paired={protocol:'zelfde-etiket-v1',visionRevision:'d039ab0d4b9311b617e8ffec1d06c8464364aeb3',
    observations:16,browser:fresh.browser,frameSetSha256:'d'.repeat(64),visionRawSha256:'e'.repeat(64),
    byScene:{scherp:scene,klein:scene}};
  const r=measure({...options,freshOcr:fresh,paired});
  assert.equal(r.steps.vergelijking.outcome,'measured');
  assert.equal(r.steps.vrijgavecontrole.outcome,'blocked');
  assert.equal(measure({...options,freshOcr:fresh,paired:{...paired,browser:'1.0'}}).steps.vision.outcome,'blocked');
  assert.equal(measure({...options,freshOcr:fresh,paired:null}).steps.vision.outcome,'blocked');
});
