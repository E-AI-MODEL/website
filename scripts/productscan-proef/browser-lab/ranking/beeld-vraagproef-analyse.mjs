import fs from 'node:fs';
import {planMenu} from './question-menu.mjs';
const a=JSON.parse(fs.readFileSync(process.argv[2]));
const refs=JSON.parse(fs.readFileSync(process.argv[3])).result;
const norm=s=>s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const rows=a.result.map(r=>{
 const ref=refs.find(x=>r.id===x.id&&r.scene===x.scene);
 const full=s=>norm(s)===norm(r.name+' '+r.detail);
 const plan=planMenu(r.transcript,100);
 return {...r,full:full(r.transcript),ocrFull:full(ref.read),
   vlmQuestion:plan?.matches.length===1?plan.matches[0]:null,
   vlmAllowed:!!plan,ocrAllowed:ref.actual.allowed,
   ocrRule:ref.actual.rule??null,ocrModel:ref.actual.model??null,
   hasUnknown:r.transcript.includes('?')};
});
for(const scene of new Set(rows.map(r=>r.scene))){
 const r=rows.filter(x=>x.scene===scene),plus=r.filter(x=>x.expected!=='exclude'), minus=r.filter(x=>x.expected==='exclude');
 console.log(scene, {
  visionFull:r.filter(x=>x.full).length,ocrFull:r.filter(x=>x.ocrFull).length,
  visionCorrect:plus.filter(x=>x.vlmQuestion===x.expected).length,
  ocrRuleCorrect:plus.filter(x=>x.ocrRule===x.expected).length,
  ocrModelCorrect:plus.filter(x=>x.ocrModel===x.expected).length,
  visionWronglyAllowed:minus.filter(x=>x.vlmAllowed).length,
  ocrWronglyAllowed:minus.filter(x=>x.ocrAllowed).length
 });
 console.log(r.map(x=>[x.id,x.transcript,x.ms]));
}
let ms=rows.map(r=>r.ms).sort((a,b)=>a-b);
console.log(a.version,a.launch,a.paths,a.unexpected,'median',(ms[ms.length/2-1]+ms[ms.length/2])/2);
