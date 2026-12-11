import test from 'node:test';
import assert from 'node:assert/strict';
import {createCaptureSession,sourceBundleDigest,createApprovalReader} from './capture-session.mjs';

const gtin='2012345678903', label='proefmerk kleur 22';
const photo=new Blob(['synthetic fixture only'],{type:'image/png'});
async function makeProduct(){
  const p={gtin,label,category:'wasmiddel',source:{url:'https://example.test/variant',state:'approved',expiresAt:2000,
    sections:{veiligheid:'Proefbron, geen productadvies.',kleurwas:'Bronpassage A.',temperatuur:'Bronpassage B.'}}};
  p.source.sha256=await sourceBundleDigest(p); return p;
}
const approvals=(active)=>({version:1,issuedAt:500,expiresAt:2500,active});
const opts=async(extra={})=>{
  const product=await makeProduct();
  return {scanBarcode:async()=>({status:'gelezen',gtin}),readLabel:async()=>({text:label,confidence:85}),
    catalogue:[product],hosts:['example.test'],now:()=>1000,
    readApprovals:async()=>approvals([{gtin,sha256:product.source.sha256}]),...extra};
};
test('both local signals and verified source are required before answers',async()=>{
  const s=createCaptureSession(await opts()); const v=await s.inspect(photo);
  assert.deepEqual(v.questions,['veiligheid','kleurwas','temperatuur']);
  assert.equal((await s.answer(v,'kleurwas')).text,'Bronpassage A.');
  assert.equal(await s.answer({...v},'kleurwas'),null);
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
  assert.equal(await s.answer(v,'nieuwe-vraag'),null);assert.equal(await s.answer(baseline,'kleurwas'),null);
});
test('superseded scans and expired answers never resurface',async()=>{
  let clock=1000,release;
  const s=createCaptureSession(await opts({now:()=>clock,rankQuestions:()=>new Promise(r=>release=r)}));
  const pending=s.inspect(photo,{modelConsent:true});
  while(!release)await new Promise(r=>setImmediate(r));
  const next=await s.inspect(photo);
  release(['temperatuur']);
  assert.equal((await pending).reason,'vervangen');
  assert.equal((await s.answer(next,'temperatuur')).text,'Bronpassage B.');
  clock=2000;assert.equal(await s.answer(next,'temperatuur'),null);
});
test('weak OCR, duplicate variants and medicines fail closed',async()=>{
  const weak=createCaptureSession(await opts({readLabel:async()=>({text:label,confidence:46})}));
  assert.equal((await weak.inspect(photo)).reason,'etiket-onvoldoende-zeker');
  const p=await makeProduct();
  assert.equal((await createCaptureSession(await opts({catalogue:[p,p]})).inspect(photo)).reason,'variant-niet-eenduidig');
  const m={...p,category:'geneesmiddel'};
  assert.equal((await createCaptureSession(await opts({catalogue:[m]})).inspect(photo)).reason,'geneesmiddelroute-gesloten');
});

test('warm and cold sessions both refuse an independently withdrawn bundle',async()=>{
  const product=await makeProduct();
  let active=[{gtin,sha256:product.source.sha256}];
  const options=await opts({catalogue:[product],readApprovals:async()=>approvals(active)});
  const warm=createCaptureSession(options);const initial=await warm.inspect(photo);
  assert.equal((await warm.answer(initial,'kleurwas')).text,'Bronpassage A.');
  active=[];
  assert.equal(await warm.answer(initial,'kleurwas'),null);
  for(const s of [warm,createCaptureSession(options)]) {
    const v=await s.inspect(photo);assert.equal(v.reason,'bron-niet-actief');assert.deepEqual(v.questions,[]);
  }
});
test('same immutable frame reaches both readers; invalid frame and outage fail closed',async()=>{
  let scanned;
  const s=createCaptureSession(await opts({
    scanBarcode:async b=>{scanned=b;return {status:'gelezen',gtin};},
    readLabel:async b=>{assert.equal(b,scanned);assert.equal(b,photo);return {text:label,confidence:91};},
    readApprovals:async()=>{throw new Error('offline');}
  }));
  assert.equal((await s.inspect(photo)).reason,'bron-niet-actief');
  assert.equal((await s.inspect({pixelData:'veranderlijk'})).reason,'foto-onleesbaar');
});
test('the approval refresh is fixed and avoids caches, redirects, cookies and user data',async()=>{
  const fn=createApprovalReader('/productscan/approved.json',{origin:'https://example.test',fetchImpl:async(url,init)=>{
    assert.equal(url,'https://example.test/productscan/approved.json');
    assert.deepEqual(init,{method:'GET',cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
    return new Response(JSON.stringify(approvals([])));
  }});
  assert.deepEqual(await fn(),approvals([]));
  for (const bad of ['//example.org/file','/productscan/a?identifier=private','/path#fragment'])
    assert.throws(()=>createApprovalReader(bad,{origin:'https://example.test'}));
});

test('withdrawal during local ranking also hides the question list',async()=>{
  const product=await makeProduct();
  let active=[{gtin,sha256:product.source.sha256}],begin,release;
  const started=new Promise(resolve=>{begin=resolve;});
  const ranking=new Promise(resolve=>{release=resolve;});
  const session=createCaptureSession(await opts({
    catalogue:[product],
    readApprovals:async()=>approvals(active),
    rankQuestions:()=>{begin();return ranking;}
  }));
  const pending=session.inspect(photo,{modelConsent:true});
  await started;
  active=[];
  release(['temperatuur']);
  const result=await pending;
  assert.equal(result.reason,'bron-niet-actief');
  assert.deepEqual(result.questions,[]);
  assert.equal(await session.answer(result,'temperatuur'),null);
});
