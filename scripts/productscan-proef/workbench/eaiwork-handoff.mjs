import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {mkdtempSync,readFileSync,realpathSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
const PIN='6a353db7cd484f583e5aba51d1e456b8c08fdf0e';
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const is40=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
const hashs=(...a)=>a.every(x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x));

export function makeWorkerInput(report,{revision,runId,attempt}){
  assert.ok(is40(revision)&&/^[1-9][0-9]{0,15}$/.test(runId)&&/^[1-9][0-9]{0,5}$/.test(attempt),
    'GitHub-run en exacte revisie vereist');
  const {sha256, ...signed}=report??{};
  assert.equal(sha(signed),sha256,'Rapporthash wijkt af');
  assert.equal(signed.revision,revision,'Rapport komt van een andere revisie');
  assert.equal(signed.eaiworkRevision,PIN);
  assert.equal(signed.scope,'workbench-only');
  assert.equal(signed.releaseAuthorized,false);
  const {bron,ocr,vision,vergelijking,vrijgavecontrole}=signed.steps??{};
  for(const s of [bron,ocr,vision,vergelijking,vrijgavecontrole]){
    assert.ok(s&&typeof s==='object','Meetstap ontbreekt');
    const {sha256,...step}=s;
    assert.equal(sha(step),sha256,'Hash meetstap wijkt af');
  }
  assert.equal(bron.evidence.admissionTestsPassed,true,'Brontests niet geslaagd');
  assert.equal(vergelijking.reason,'zelfde-synthetische-etiketten-geen-toestelbewijs','Geen gepaarde browsermeting');
  assert.equal(vrijgavecontrole.outcome,'blocked','Proefrapport mag geen vrijgave geven');
  assert.deepEqual(vergelijking.dependencies,[ocr.sha256,vision.sha256]);
  assert.deepEqual(vrijgavecontrole.dependencies,[bron.sha256,vergelijking.sha256]);
  assert.ok(hashs(sha256,vergelijking.evidence.frameSetSha256));
  const runUrl='https://github.com/E-AI-MODEL/website/actions/runs/'+runId+'/attempts/'+attempt;
  const revisionUrl='https://github.com/E-AI-MODEL/website/commit/'+revision;
  // Project only fixed messages, hashes and constructed links. No caller-supplied text.
  return {runUrl,revisionUrl,text:[
    'Productscan: synthetische desktopmeting, geen productvrijgave.',
    'Rapport: '+sha256,
    'Beeldset: '+vergelijking.evidence.frameSetSha256,
    '[Meetrun]('+runUrl+')',
    '[Website-revisie]('+revisionUrl+')',
  ].join('\n')};
}

export async function executeHandoff(basis,report,ids){
  const payload=makeWorkerInput(report,ids);
  const get=p=>import(pathToFileURL(resolve(basis,'packages/operations/src',p)));
  const [{OpsStore},{evaluateBuiltin,runMissionUntilBlocked}]=await Promise.all([get('store.ts'),get('execution.ts')]);
  const dir=mkdtempSync(join(tmpdir(),'productscan-journal-'));
  let store=new OpsStore(dir);
  const mission='productscan-overdracht';
  const workers=['text-normalize','reference-extract'];
  const emit=(event,actor={kind:'person',id:'productscan-test-runner'})=>
    store.append({id:'productscan-'+randomUUID(),at:new Date().toISOString(),actor,event});
  try{
    for(const id of workers){
      const contract={id,version:'1.0.0',name:id,specialization:'Controlled Productscan evidence receipt',
        taskKinds:[id],inputSchema:{type:'object'},outputSchema:{type:'object'},
        tools:[],requestedPermissions:[],modelPolicy:{preferred:'deterministic'},
        testSuite:'builtin-fixture-v1',stopConditions:['invalid-input']};
      emit({type:'worker.register',contract});
      const measurement=evaluateBuiltin(id,contract);
      assert.equal(measurement.numerator,measurement.denominator);
      const evidenceRef='fixture:'+id+':1.0.0',measuredAt=new Date().toISOString();
      emit({type:'quality.record',measurement:{id:'measurement-'+id,workerId:id,version:'1.0.0',
        taskKind:id,dataset:measurement.dataset,suiteVersion:measurement.suiteVersion,
        cohort:measurement.cohort,metric:measurement.metric,numerator:measurement.numerator,
        denominator:measurement.denominator,measuredAt,evidenceRef}},{kind:'check',id:'check:builtins'});
      emit({type:'worker.release',id,evidenceRef}); // Release in the ephemeral test registry only.
    }
    emit({type:'mission.create',plan:{id:mission,title:'Productscan bewijsregister',goal:'Registreer het meetbewijs zonder vrijgave.',
      executionPreference:'local',tasks:[
        {id:'meetbewijs',title:'Normaliseer ontvangstbewijs',taskKind:workers[0],effect:'local',
          dependsOn:[],input:{text:payload.text}},
        {id:'herkomst',title:'Registreer de twee bronlinks',taskKind:workers[1],effect:'local',
          dependsOn:['meetbewijs'],textFrom:'meetbewijs'}
      ]}});
    const run=runMissionUntilBlocked(store,mission,4);
    assert.equal(run.stopReason,'complete');
    assert.deepEqual(run.batches.flatMap(x=>x.completed),['meetbewijs','herkomst']);
    store.close();
    store=new OpsStore(dir);
    const saved=store.snapshot().missions[mission].tasks;
    const refs=saved.herkomst.run.output.references.map(x=>x.url);
    assert.deepEqual(refs,[payload.runUrl,payload.revisionUrl]);
    assert.equal(saved.herkomst.run.inputHash,sha({text:saved.meetbewijs.run.output.text}));
    const replay=runMissionUntilBlocked(store,mission,4);
    assert.equal(replay.stopReason,'complete');
    assert.deepEqual(replay.batches,[]);
    return {revision:ids.revision,reportSha256:report.sha256,readOnly:true,releaseAuthorized:false,
      repositoryWrites:0,scope:'github-runner-ephemeral-eaiwork-journal',refs,
      workers:Object.values(saved).map(t=>({task:t.spec.id,worker:t.run.workerId,outputSha256:t.run.outputHash})),
      repeatStarted:0,independentReview:'not-performed'};
  }finally{store.close();rmSync(dir,{recursive:true,force:true});}
}

if(process.argv[1]&&realpathSync(process.argv[1])===fileURLToPath(import.meta.url)){
  const [basis,report,output]=process.argv.slice(2);
  assert.equal(spawnSync('git',['-C',basis,'rev-parse','HEAD'],{encoding:'utf8'}).stdout?.trim(),PIN);
  const result=await executeHandoff(basis,JSON.parse(readFileSync(report,'utf8')),
    {revision:process.env.WEBSITE_COMMIT,runId:process.env.GITHUB_RUN_ID,attempt:process.env.GITHUB_RUN_ATTEMPT});
  writeFileSync(output,JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify(result));
}
