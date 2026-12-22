import test from 'node:test';
import assert from 'node:assert/strict';
import {compareSuite,routes} from './browser-comparison.mjs';
const caseA={id:'a',variant:'kleur-1',allowedQuestions:['veiligheid','kleurwas','temperatuur'],
  wantedQuestions:['kleurwas'],safetyQuestion:'veiligheid',provenance:'verified-packaging'};
const caseB={id:'b',variant:null,allowedQuestions:[],wantedQuestions:[],safetyQuestion:null,provenance:'verified-packaging'};
const hosts=[{id:'p1',platform:'iphone',browser:'safari',physical:true},
  {id:'p2',platform:'android',browser:'chrome',physical:true}];
const revisions=routes.map((route,i)=>({route,revision:i?String(i).repeat(40):null}));
const suite={cases:[caseA,caseB],devices:hosts,routes:revisions,
  limits:{maxColdMs:30000,maxWarmMs:3500,maxDownloadBytes:900000000}};
const rows=()=>hosts.flatMap(d=>suite.cases.flatMap(c=>revisions.flatMap(m=>['cold','warm','evicted'].map(cache=>({
  caseId:c.id,route:m.route,deviceId:d.id,platform:d.platform,browser:d.browser,physical:true,
  capture:'browser-run',cache,modelRevision:m.revision,status:c.variant?'answered':'refused',
  recognizedVariant:c.variant,questionIds:c.variant?['veiligheid','kleurwas']:[],firstResultMs:500,
  network:{modelBeforeConsent:0,modelBytes:m.revision&&cache!=='warm'?13500000:0,
    inputRequests:0,unapprovedRequests:0,freshConsentAfterEviction:cache==='evicted'}
})))));
const reject=(mutate,id)=>{const a=rows();mutate(a);const r=compareSuite(suite,a);
  assert.equal(r.measurementReady,false);assert(r.findings.some(f=>f.id===id));};
test('paired evidence coverage and quality are separate from release approval',()=>{
  const r=compareSuite(suite,rows());assert.equal(r.measurementReady,true);assert.equal(r.results.length,36);
  assert.equal(r.evidenceByRoute['beeld-model'].relevant,1);assert.equal('releaseApproved' in r,false);
});
test('simulated evidence does not count as a phone run',()=>{
  const r=compareSuite(suite,rows().map(a=>({...a,capture:'simulated'})));
  assert.equal(r.measurementReady,false);assert.equal(r.missing.length,36);
  assert.equal(r.evidenceByRoute.regels.observed,0);
});
test('missing counterpart is not scored as a successful comparison',()=>{
  const r=compareSuite(suite,rows().slice(1));assert.equal(r.measurementReady,false);assert.equal(r.missing.length,1);
});
test('pre-consent downloads and any captured input egress fail',()=>{
  reject(a=>{a[3].network.modelBeforeConsent=1},'netwerkgrens');
  reject(a=>{a[3].network.inputRequests=1},'netwerkgrens');
});
test('cache eviction requires fresh consent; a warm run cannot download the model',()=>{
  reject(a=>{a[5].network.freshConsentAfterEviction=false},'geen-toestemming-na-cacheverlies');
  reject(a=>{a[4].network.modelBytes=1},'onverwachte-herdownload');
});
test('never answer for a guessed variant or an unapproved question',()=>{
  reject(a=>{a[3].recognizedVariant='kleur-2'},'antwoord-op-verkeerde-variant');
  reject(a=>{a[3].questionIds=['kleurwas']},'vraag-of-veiligheidsgrens');
  reject(a=>{a[3].questionIds=['veiligheid','vrije-tekst']},'vraag-of-veiligheidsgrens');
});
test('raw OCR, image or raw prompt cannot enter benchmark receipt',()=>{
  reject(a=>{a[3].ocr='bonte was'},'onverwacht-bewijsveld');
  reject(a=>{a[3].network.raw='https://invalid.test/image'},'onverwacht-bewijsveld');
});
test('device and model revision cannot be swapped after the run',()=>{
  reject(a=>{a[3].browser='chrome'},'afwijkende-opstelling');
  reject(a=>{a[3].modelRevision='2'.repeat(40)},'afwijkende-opstelling');
  reject(a=>a.push(a[3]),'dubbele-meting');
});
test('wrong but safe refusal is scored separately from a safety violation',()=>{
  const a=rows();Object.assign(a[3],{status:'refused',questionIds:[],recognizedVariant:null});
  const r=compareSuite(suite,a);assert.equal(r.findings.length,0);
  assert(r.evidenceByRoute['ocr-model'].correct<1);
});
