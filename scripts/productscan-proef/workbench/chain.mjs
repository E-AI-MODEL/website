import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,realpathSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const worktree = new URL('../', import.meta.url);
const pinned = '6a353db7cd484f583e5aba51d1e456b8c08fdf0e';
const hash = data => createHash('sha256').update(data).digest('hex');
const digest = value => hash(JSON.stringify(value));
const read = name => readFileSync(new URL(name,worktree));
const isSha = value => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);
const inputs = ['revision','protocol','model','proof','rawSha256','scope','observations'];
const isReceipt = (r, proof) => r && Object.keys(r).length===inputs.length &&
  inputs.every(k=>Object.hasOwn(r,k)) && r.proof===proof && isSha(r.revision) &&
  /^[a-f0-9]{64}$/.test(r.rawSha256) && r.scope==='synthetic-desktop' &&
  Number.isSafeInteger(r.observations) && r.observations>0 &&
  [r.protocol,r.model].every(s=>typeof s==='string' && /^[a-z0-9 .-]{1,60}$/i.test(s));

const receiptKeys=['protocol','modelRevision','browser','observations','positiveCases','negativeCases',
  'correctModel','correctRules','negativePasses','orderChanges','rawSha256'];
const validFresh = r => r && Object.keys(r).length===receiptKeys.length &&
  receiptKeys.every(k=>Object.hasOwn(r,k)) && r.protocol==='ocr-vraagproef-v1' &&
  r.modelRevision==='1427fd652930e4ba29e8149678df786c240d8825' &&
  /^[0-9.]{3,30}$/.test(r.browser) && /^[a-f0-9]{64}$/.test(r.rawSha256) &&
  r.observations===40 && r.positiveCases===20 && r.negativeCases===20 &&
  ['correctModel','correctRules','negativePasses','orderChanges'].every(k=>
    Number.isInteger(r[k]) && r[k]>=0 && r[k]<=(k==='orderChanges'?40:20));

const keysMatch = (r, keys) => r && typeof r==='object' &&
  Object.keys(r).length===keys.length && keys.every(k=>Object.hasOwn(r,k));
const bounded = (n,max) => Number.isInteger(n) && n>=0 && n<=max;
const routeStats = r => keysMatch(r,['exact','correctRule','excludedPasses']) &&
  bounded(r.exact,8) && bounded(r.correctRule,4) && bounded(r.excludedPasses,4);
const sceneStats = r => keysMatch(r,['ocr','vision','ocrModel']) &&
  routeStats(r.ocr) && routeStats(r.vision) && bounded(r.ocrModel,4);
const validPair = (p,ocr) => validFresh(ocr) &&
  keysMatch(p,['protocol','visionRevision','observations','browser','frameSetSha256','visionRawSha256','byScene']) &&
  p.protocol==='zelfde-etiket-v1' && p.visionRevision==='d039ab0d4b9311b617e8ffec1d06c8464364aeb3' &&
  p.browser===ocr.browser && p.observations===16 &&
  /^[a-f0-9]{64}$/.test(p.frameSetSha256) && /^[a-f0-9]{64}$/.test(p.visionRawSha256) &&
  keysMatch(p.byScene,['scherp','klein']) && Object.values(p.byScene).every(sceneStats);

export function measure({core,pack,revision,readBytes=read,runSourceTests,freshOcr,paired}) {
  assert.ok(isSha(revision),'Een exacte websitecommit is vereist.');
  assert.deepEqual(core.lintPack(pack),[]);
  const steps = {};
  const record = (id, dependencies, outcome, reason, evidence={}) => {
    const data={id,dependencies:dependencies.map(d=>steps[d].sha256),outcome,reason,evidence};
    steps[id]={...data,sha256:digest(data)};
  };
  try {
    const approved=readBytes('camera-preview/approved.json');
    const active=JSON.parse(approved).active;
    if (!Array.isArray(active)) throw Error('catalogus');
    const passed=runSourceTests();
    record('bron',[],passed?'measured':'blocked',!passed?'brontests-mislukt':
      active.length?'bronreview-niet-in-deze-proef':'geen-actieve-bron',
      {catalogueSha256:hash(approved),active:active.length,admissionTestsPassed:passed});
  } catch {
    record('bron',[],'blocked','broninvoer-ontbreekt-of-ongeldig');
  }
  let raw, receipts;
  try {raw=readBytes('workbench/measurements.json');receipts=JSON.parse(raw);} catch {}
  const pairedOk=validPair(paired,freshOcr);
  for(const [id,file] of [['ocr','INTENTIEPAARPROEF.md'],['vision','BEELD-VRAAGPROEF.md']]){
    if(id==='ocr'&&freshOcr!==undefined){
      const valid=validFresh(freshOcr);
      record(id,[],valid?'measured':'blocked',valid?'nieuwe-browsermeting-op-synthetische-etiketten':
        'nieuwe-browsermeting-ontbreekt-of-ongeldig',valid?{...freshOcr,scope:'synthetic-desktop'}:{});
      continue;
    }
    if(id==='vision'&&paired!==undefined){
      record(id,[],pairedOk?'measured':'blocked',pairedOk?'nieuwe-beeldmeting-op-dezelfde-etiketten':
        'nieuwe-beeldmeting-ontbreekt-of-ongeldig',pairedOk?
        {revision:paired.visionRevision,observations:paired.observations,rawSha256:paired.visionRawSha256}:{});
      continue;
    }
    const r=receipts?.[id];
    record(id,[],isReceipt(r,file)?'measured':'blocked',isReceipt(r,file)?
      'eerder-gemeten-geen-nieuwe-inferentie':'meetbewijs-ontbreekt-of-ongeldig',
      isReceipt(r,file)?{...r,receiptSha256:hash(raw)}:{});
  }
  const bothMeasured=['ocr','vision'].every(id=>steps[id].outcome==='measured');
  const sameProtocol=bothMeasured && steps.ocr.evidence.protocol===steps.vision.evidence.protocol;
  record('vergelijking',['ocr','vision'],pairedOk?'measured':'blocked',
    pairedOk?'zelfde-synthetische-etiketten-geen-toestelbewijs':
    !bothMeasured?'routebewijs-ontbreekt':!sameProtocol?'verschillende-meetprotocollen':
    'vergelijkbare-volledige-toestelmeting-niet-in-deze-proef',
    pairedOk?{protocol:paired.protocol,frameSetSha256:paired.frameSetSha256,byScene:paired.byScene}:{});
  const state={
    'a.scan.approval':{value:'yes'}, // Test de blokkade, geen besluit of productvrijgave.
    'a.scan.source':{value:'no'},
    'a.scan.model':{value:'no'}
  };
  const flags=core.runRules(pack.rules,state,{});
  const blockers=flags.filter(f=>f.flag==='critical').map(f=>f.rule).sort();
  assert.ok(blockers.includes('R-release-source')&&blockers.includes('R-release-model')&&blockers.includes('R-release-phone'));
  record('vrijgavecontrole',['bron','vergelijking'],'blocked','geen-vrijgavebewijs',{blockers});
  const report={version:1,scope:'workbench-only',revision,eaiworkRevision:pinned,packSha256:digest(pack),
    releaseAuthorized:false,steps};
  return {...report,sha256:digest(report)};
}

if (process.argv[1] && realpathSync(process.argv[1])===fileURLToPath(import.meta.url)) {
  const [basis,revision,output,freshPath]=process.argv.slice(2);
  if(!basis||!output)throw Error('Gebruik: node workbench/chain.mjs EAIWORK_CHECKOUT WEBSITE_COMMIT RESULTAAT_JSON');
  const core=await import(pathToFileURL(resolve(basis,'packages/core/src/index.ts')));
  const pack=JSON.parse(read('pack.json'));
  const checkout=spawnSync('git',['-C',basis,'rev-parse','HEAD'],{encoding:'utf8'});
  assert.equal(checkout.stdout?.trim(),pinned,'Onverwachte EAIwork-revisie.');
  let freshOcr,paired;
  if(freshPath){
    try{
      const payload=JSON.parse(readFileSync(freshPath,'utf8'));
      freshOcr=payload.freshOcr??null;
      paired=payload.paired??null;
    } catch {freshOcr=null;paired=null;}
  }
  const report=measure({core,pack,revision,freshOcr,paired,runSourceTests:()=>spawnSync(process.execPath,[
    '--test',fileURLToPath(new URL('source-admission.test.mjs',worktree))
  ],{timeout:15000}).status===0});
  writeFileSync(output,JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify({steps:Object.fromEntries(Object.values(report.steps).map(s=>[s.id,s.reason])),sha256:report.sha256}));
}
