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
