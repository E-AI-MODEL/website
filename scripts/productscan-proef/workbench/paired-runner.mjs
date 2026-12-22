import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {realpathSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {aggregate} from './ocr-runner.mjs';
import {cases} from '../browser-lab/ranking/label-frames.mjs';
import {planMenu} from '../browser-lab/ranking/question-menu.mjs';

const scenes=['scherp','klein'];
const norm=s=>s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const hash=s=>createHash('sha256').update(s).digest('hex');
export const visionRevision='d039ab0d4b9311b617e8ffec1d06c8464364aeb3';
const css=()=>({exact:0,correctRule:0,excludedPasses:0});
export function pair(ocrText,visionText) {
  const ocr=JSON.parse(ocrText),vision=JSON.parse(visionText);
  assert.deepEqual(vision.unexpected,[]);
  assert.equal(vision.version,ocr.version);
  assert.equal(vision.result.length,16);
  const a=new Map(ocr.result.map(r=>[r.id+':'+r.scene,r]));
  const b=new Map(vision.result.map(r=>[r.id+':'+r.scene,r]));
  assert.equal(b.size,16);
  const frames=[], byScene={};
  for(const scene of scenes){
    const row=byScene[scene]={ocr:css(),vision:css(),ocrModel:0};
    for(const [id,name,detail,expected] of cases){
      const key=id+':'+scene,x=a.get(key),y=b.get(key);
      assert.ok(x&&y&&/^[a-f0-9]{64}$/.test(x.frameSha256)&&x.frameSha256===y.frameSha256,
        'Beeldpaar ontbreekt of wijkt af: '+key);
      assert.equal(y.expected,expected);
      assert.equal(x.expected,expected);
      const full=norm(name+' '+detail);
      // Apply the same text-only rules without a reader-specific confidence
      // threshold. The separate 40-image OCR test retains the actual threshold.
      const op=planMenu(x.read,100),vp=planMenu(y.transcript,100);
      const single=plan=>plan?.matches.length===1?plan.matches[0]:null;
      assert.ok(typeof x.read==='string' && typeof y.transcript==='string');
      frames.push([key,x.frameSha256]);
      if(norm(x.read)===full)row.ocr.exact++;
      if(norm(y.transcript)===full)row.vision.exact++;
      if(expected==='exclude'){
        if(op)row.ocr.excludedPasses++;
        if(vp)row.vision.excludedPasses++;
      }else{
        if(single(op)===expected)row.ocr.correctRule++;
        if(single(vp)===expected)row.vision.correctRule++;
        if(x.actual.model===expected)row.ocrModel++;
      }
    }
  }
  return {protocol:'zelfde-etiket-v1',visionRevision,observations:frames.length,browser:vision.version,
    frameSetSha256:hash(JSON.stringify(frames)),visionRawSha256:hash(visionText.trimEnd()),byScene};
}
const run=(p,args,timeout)=>{
  const r=spawnSync(process.execPath,[p,...args],{encoding:'utf8',timeout,maxBuffer:160000});
  if(r.status!==0)throw Error('Browsermeting niet voltooid: '+p.split('/').at(-1));
  return r.stdout;
};
if(process.argv[1]&&realpathSync(process.argv[1])===fileURLToPath(import.meta.url)){
  const [dir,out]=process.argv.slice(2);
  if(!out)throw Error('Gebruik: node paired-runner.mjs PROEFWERKMAP RAPPORT.json');
  const o=run(resolve(dir,'ocr-vraagproef.mjs'),[resolve(dir,'ocr'),resolve(dir,'model')],145000);
  const freshOcr=aggregate(o);
  let paired=null;
  try {
    const w=run(resolve(dir,'beeld-vraagproef.mjs'),[resolve(dir,'vision')],310000);
    paired=pair(o,w);
  }catch(e){console.error(e.message);}
  const receipt={freshOcr,paired};
  writeFileSync(out,JSON.stringify(receipt,null,2)+'\n');
  console.log(JSON.stringify(receipt));
  if(!paired)process.exitCode=1;
}
