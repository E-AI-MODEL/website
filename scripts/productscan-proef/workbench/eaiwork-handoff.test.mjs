import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {measure} from './chain.mjs';
import {executeHandoff,makeWorkerInput} from './eaiwork-handoff.mjs';

const basis=process.env.PRODUCTSCAN_EAIWORK;
const core=await import(pathToFileURL(resolve(basis,'packages/core/src/index.ts')));
const readBytes=name=>readFileSync(new URL('../'+name,import.meta.url));
const options={core,pack:JSON.parse(readBytes('pack.json')),revision:'a'.repeat(40),
  runSourceTests:()=>true,readBytes};
const ids={revision:options.revision,runId:'1234',attempt:'1'};
const freshOcr={protocol:'ocr-vraagproef-v1',modelRevision:'1427fd652930e4ba29e8149678df786c240d8825',
  browser:'158.0.8127.0',observations:40,positiveCases:20,negativeCases:20,correctModel:7,correctRules:8,
  negativePasses:9,orderChanges:0,rawSha256:'c'.repeat(64)};
const stats={exact:0,correctRule:0,excludedPasses:0};
const scene={ocr:{...stats,exact:8},vision:stats,ocrModel:3};
const paired={protocol:'zelfde-etiket-v1',visionRevision:'d039ab0d4b9311b617e8ffec1d06c8464364aeb3',
  observations:16,browser:freshOcr.browser,frameSetSha256:'d'.repeat(64),visionRawSha256:'e'.repeat(64),
  byScene:{scherp:scene,klein:scene}};
test('echte EAIwork-workers geven het ontvangstbewijs door en herhalen geen werk',async()=>{
  const report=measure({...options,freshOcr,paired});
  const result=await executeHandoff(basis,report,ids);
  assert.equal(result.reportSha256,report.sha256);
  assert.deepEqual(result.workers.map(x=>x.worker),['text-normalize','reference-extract']);
  assert.equal(result.repeatStarted,0);
  assert.equal(result.releaseAuthorized,false);
});
test('revisie, tampering en ontbrekend bewijs blokkeren vóór uitvoering',()=>{
  const report=measure({...options,freshOcr,paired});
  assert.throws(()=>makeWorkerInput(report,{...ids,revision:'b'.repeat(40)}),/andere revisie/);
  const tampered=structuredClone(report);
  tampered.steps.ocr.evidence.correctModel=20;
  assert.throws(()=>makeWorkerInput(tampered,ids),/Rapporthash/);
  assert.throws(()=>makeWorkerInput(measure({...options,freshOcr,paired:null}),ids),/Geen gepaarde/);
  assert.throws(()=>makeWorkerInput(measure({...options,freshOcr,paired,runSourceTests:()=>false}),ids),/Brontests/);
});
