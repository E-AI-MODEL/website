import {NONE, layouts, rules, score} from './ranking.mjs';
export const freeze = '99bf8367a28a85da0f5967253797870ede9bf2740dacf2d39a83165896f3f506';

export function decide(options, scores, threshold) {
  if (options.length!==3 || scores.length!==3 || scores.some(x=>!Number.isFinite(x))) return null;
  const order=options.map((id,i)=>({id,value:scores[i]})).sort((a,b)=>b.value-a.value);
  const [a,b]=order;
  return a.value===b.value || a.value<threshold.min || a.value-b.value<threshold.margin ? NONE : a.id;
}

export function evaluate(cases, raw, threshold) {
  const panel={cases};
  const goldById=new Map(cases.map(c=>[c.id,c]));
  const predictions=raw.map(x=>{
    const c=goldById.get(x.id);
    if(!c)throw Error('Onbekend geval');
    const options=layouts(c.options)[x.layout];
    if(!options)throw Error('Onbekende volgorde');
    return {id:x.id,layout:x.layout,text:decide(options,x.scores,threshold)};
  });
  return score(panel,predictions);
}

export function calibrate(cases, raw) {
  let best;
  for(let m=-16;m<=20;m++) for(let g=0;g<=12;g++){
    const threshold={min:m/2,margin:g/2};
    const metrics=evaluate(cases,raw,threshold);
    if(metrics.invalid || metrics.falseSelect)continue;
    const candidate={threshold,metrics};
    if(!best || metrics.both>best.metrics.both ||
        (metrics.both===best.metrics.both && (metrics.exact>best.metrics.exact ||
        (metrics.exact===best.metrics.exact && (threshold.min>best.threshold.min ||
        (threshold.min===best.threshold.min && threshold.margin>best.threshold.margin)))))) best=candidate;
  }
  if(!best)throw Error('Geen vooraf toegestane veilige kalibratie');
  return best;
}
export function control(cases) {
  return score({cases},cases.flatMap(c=>layouts(c.options).map((opts,layout)=>({id:c.id,layout,text:rules(c.label,opts)}))));
}
