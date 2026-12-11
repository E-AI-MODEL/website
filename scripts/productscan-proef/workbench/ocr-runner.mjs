import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {realpathSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';

const protocol='ocr-vraagproef-v1';
const revision='1427fd652930e4ba29e8149678df786c240d8825';
const ids=['inhoud','bruis','bewaren','smaak','geen-bruis','niet-bruisend','alcohol','onduidelijk'];
const scenes=['scherp','klein','schuin','glans','afsnijding'];
const questions=['hoeveelheid','bruis','bewaren','smaak'];

export function aggregate(text) {
  const x=JSON.parse(text);
  assert.match(x.version,/^[0-9.]+$/);
  assert.deepEqual(x.unexpected,[]);
  assert.equal(x.result.length,40);
  const keys=new Set();
  const stats={correctModel:0,correctRules:0,negativePasses:0,orderChanges:0};
  for(const row of x.result){
    const i=ids.indexOf(row.id), key=row.id+':'+row.scene;
    assert.ok(i>=0&&scenes.includes(row.scene)&&!keys.has(key));
    keys.add(key);
    assert.equal(row.expected,i<4?questions[i]:'exclude');
    assert.equal(typeof row.actual.allowed,'boolean');
    if(row.actual.allowed){
      assert.ok([row.actual.model,row.actual.reverse,row.actual.rule].every(id=>id===null||questions.includes(id)));
      if(i>=4)stats.negativePasses++;
      if(i<4 && row.actual.model===row.expected)stats.correctModel++;
      if(i<4 && row.actual.rule===row.expected)stats.correctRules++;
      if(row.actual.model!==row.actual.reverse)stats.orderChanges++;
    }
  }
  return {protocol,modelRevision:revision,browser:x.version,observations:40,positiveCases:20,negativeCases:20,
    ...stats,rawSha256:createHash('sha256').update(text.trimEnd()).digest('hex')};
}

if(process.argv[1] && realpathSync(process.argv[1])===fileURLToPath(import.meta.url)){
  const [runner,bundle,model,out]=process.argv.slice(2);
  if(!out)throw Error('Gebruik: node ocr-runner.mjs PROEFSCRIPT OCRBUNDEL MODELMAP RESULTAAT');
  const r=spawnSync(process.execPath,[resolve(runner),resolve(bundle),resolve(model)],
    {encoding:'utf8',timeout:145000,maxBuffer:150000});
  // Nooit stdout/stderr van de browser als artefact of log doorgeven.
  if(r.status!==0)throw Error('De OCR-browserproef is niet voltooid.');
  const result=aggregate(r.stdout);
  writeFileSync(out,JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify(result));
}
