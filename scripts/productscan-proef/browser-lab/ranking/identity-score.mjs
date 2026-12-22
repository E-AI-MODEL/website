import assert from 'node:assert/strict';
const compact=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[^a-z0-9]/g,'');
const norm=s=>compact(s).replace(/(?<=[a-z])0(?=[a-z])/g,'o').replace(/(?<=\d)o/g,'0');
function distance(a,b){
  let row=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){
    const next=[i];
    for(let j=1;j<=b.length;j++)next[j]=Math.min(row[j]+1,next[j-1]+1,row[j-1]+(a[i-1]!==b[j-1]));
    row=next;
  }
  return row.at(-1);
}
export function fuzzy(observation,entry){
  const a=norm(observation),b=norm(entry);
  return 1-distance(a,b)/Math.max(1,a.length,b.length);
}
export function best(scores){
  assert.ok(scores.length>=2&&scores.every(Number.isFinite));
  const order=scores.map((value,i)=>({i,value})).sort((a,b)=>b.value-a.value);
  const gap=order[0].value-order[1].value;
  return {i:order[0].i,max:order[0].value,gap};
}
export function evaluate(rows,threshold,options){
  const scored=rows.map(({id,layout,scores})=>{
    const row=options.get(id+':'+layout), p=best(scores);
    const chosen=p.gap>0&&p.max>=threshold.min&&p.gap>=threshold.gap?row.order[p.i]:null;
    return {id,layout,expected:row.expected,chosen,exact:chosen===row.expected};
  });
  const negative=scored.filter(r=>r.expected===null);
  const positive=scored.filter(r=>r.expected!==null);
  return {correct:scored.filter(r=>r.exact).length,total:scored.length,
    correctPositive:positive.filter(r=>r.exact).length,positive:positive.length,
    falseOnNegative:negative.filter(r=>r.chosen!==null).length,negative:negative.length,
    both:[...new Set(scored.map(r=>r.id))].filter(id=>scored.filter(r=>r.id===id).every(r=>r.exact)).length,
    scored};
}
export function tune(rows,options){
  const points=rows.map(r=>best(r.scores)),values=[...new Set(points.map(x=>x.max))],gaps=[...new Set(points.map(x=>x.gap))];
  const candidates=[...values,Math.max(...values)+1].flatMap(min=>[0,...gaps].map(gap=>{
    const threshold={min,gap};
    return {threshold,metrics:evaluate(rows,threshold,options)};
  })).filter(x=>x.metrics.falseOnNegative===0);
  candidates.sort((a,b)=>b.metrics.correctPositive-a.metrics.correctPositive||b.threshold.min-a.threshold.min||b.threshold.gap-a.threshold.gap);
  return candidates[0];
}
