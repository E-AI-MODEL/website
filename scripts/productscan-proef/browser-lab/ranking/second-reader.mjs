export const minSuggestions=2;
// Model scores are not probabilities. Only the gap to the second candidate is
// used, and it is calibrated separately on examples with no useful evidence.
export function candidate(scores){
  if(!Array.isArray(scores)||scores.length!==4||new Set(scores.map(x=>x[0])).size!==4||
     scores.some(x=>!Number.isFinite(x[1])))return null;
  const [a,b]=[...scores].sort((a,b)=>b[1]-a[1]);
  return {id:a[0],margin:a[1]-b[1]};
}
export function threshold(rows){
  const m=rows.flatMap(r=>r.score?[r.score.margin]:[]);
  for(const cut of [...new Set(m)].sort((a,b)=>a-b)){
    const selected=rows.filter(r=>r.score?.margin>=cut);
    if(selected.length>=minSuggestions&&selected.every(r=>r.score.id===r.expected))return cut;
  }
  return null;
}
export function choose(row,cut){
  return cut!==null&&row.score?.margin>=cut?row.score.id:null;
}
export function summarize(rows,cut){
  let recovered=0,falseOnEmpty=0,incorrect=0,missed=0,neutral=0,skipped=0;
  for(const r of rows){
    if(r.expected==='skip'){skipped++;continue;}
    const choice=choose(r,cut);
    if(!r.expected){choice?falseOnEmpty++:neutral++;continue;}
    if(choice===r.expected)recovered++;
    else if(choice===null)missed++;
    else incorrect++;
  }
  return {recovered,falseOnEmpty,incorrect,missed,neutral,skipped};
}
