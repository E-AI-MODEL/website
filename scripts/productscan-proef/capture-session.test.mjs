import test from 'node:test';
import assert from 'node:assert/strict';
import {createCaptureSession,sourceBundleDigest} from './capture-session.mjs';

const gtin='2012345678903', label='proefmerk kleur 22';
const photo=new Blob(['synthetic fixture only'],{type:'image/png'});
async function makeProduct(){
  const p={gtin,label,category:'wasmiddel',source:{url:'https://example.test/variant',state:'approved',expiresAt:2000,
    sections:{veiligheid:'Proefbron, geen productadvies.',kleurwas:'Bronpassage A.',temperatuur:'Bronpassage B.'}}};
  p.source.sha256=await sourceBundleDigest(p); return p;
}
const opts=async(extra={})=>({...{
  scanBarcode:async()=>({status:'gelezen',gtin}),
  readLabel:async()=>({text:label,confidence:85}),
  catalogue:[await makeProduct()],hosts:['example.test'],now:()=>1000
},...extra});
test('both local signals and verified source are required before answers',async()=>{
  const s=createCaptureSession(await opts()); const v=await s.inspect(photo);
  assert.deepEqual(v.questions,['veiligheid','kleurwas','temperatuur']);
  assert.equal(s.answer(v,'kleurwas').text,'Bronpassage A.');
  assert.equal(s.answer({...v},'kleurwas'),null);
});
test('a visual resemblance with no read barcode cannot reach OCR or model',async()=>{
  let reads=0;
  const s=createCaptureSession(await opts({scanBarcode:async()=>({status:'onleesbaar',gtin:null}),readLabel:async()=>{reads++}}));
  assert.equal((await s.inspect(photo)).reason,'barcode-onleesbaar');assert.equal(reads,0);
});
test('readable barcode plus different pack count does not select old instructions',async()=>{
  const s=createCaptureSession(await opts({readLabel:async()=>({text:'proefmerk kleur 24',confidence:99})}));
  const v=await s.inspect(photo);assert.equal(v.reason,'etiket-komt-niet-overeen');assert.deepEqual(v.questions,[]);
});
test('changed answer text cannot borrow an approved hash',async()=>{
  const p=await makeProduct();p.source.sections.kleurwas='Overschreven tekst.';
  const v=await createCaptureSession(await opts({catalogue:[p]})).inspect(photo);
  assert.equal(v.reason,'broninhoud-gewijzigd');assert.deepEqual(v.questions,[]);
});
test('the ranking model runs only after consent and cannot invent questions',async()=>{
  let runs=0;
  const s=createCaptureSession(await opts({rankQuestions:async()=>{runs++;return ['temperatuur','nieuwe-vraag'];}}));
  const baseline=await s.inspect(photo);assert.equal(runs,0);
  const v=await s.inspect(photo,{modelConsent:true});
  assert.equal(runs,1);assert.deepEqual(v.questions,['veiligheid','temperatuur','kleurwas']);
  assert.equal(s.answer(v,'nieuwe-vraag'),null);assert.equal(s.answer(baseline,'kleurwas'),null);
});
test('superseded scans and expired answers never resurface',async()=>{
  let clock=1000,release;
  const s=createCaptureSession(await opts({now:()=>clock,rankQuestions:()=>new Promise(r=>release=r)}));
  const pending=s.inspect(photo,{modelConsent:true});
  while(!release)await new Promise(r=>setImmediate(r));
  const next=await s.inspect(photo);
  release(['temperatuur']);
  assert.equal((await pending).reason,'vervangen');
  assert.equal(s.answer(next,'temperatuur').text,'Bronpassage B.');
  clock=2000;assert.equal(s.answer(next,'temperatuur'),null);
});
test('weak OCR, duplicate variants and medicines fail closed',async()=>{
  const weak=createCaptureSession(await opts({readLabel:async()=>({text:label,confidence:46})}));
  assert.equal((await weak.inspect(photo)).reason,'etiket-onvoldoende-zeker');
  const p=await makeProduct();
  assert.equal((await createCaptureSession(await opts({catalogue:[p,p]})).inspect(photo)).reason,'variant-niet-eenduidig');
  const m={...p,category:'geneesmiddel'};
  assert.equal((await createCaptureSession(await opts({catalogue:[m]})).inspect(photo)).reason,'geneesmiddelroute-gesloten');
});
