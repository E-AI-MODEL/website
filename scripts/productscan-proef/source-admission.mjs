// During curation only. Checks explicit review fields; never verifies an observed
// package, assesses licensing, authenticates the reviewer or activates any record.
const questions = new Set(['veiligheid','kleurwas','temperatuur','hoeveelheid']);
const canonical = value => {
  if(typeof value!=='string'||!/^(?:\d{8}|\d{12,14})$/.test(value)||/^0+$/.test(value))return null;
  const sum=[...value].reverse().reduce((s,d,i)=>s+(i%2===0?1:3)*Number(d),0);
  return sum%10===0?value.padStart(14,'0'):null;
};
const text = (value,max=240) => typeof value==='string' && value.trim().length>0 && value.length<=max;
const digest = value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const normalized = value=>text(value)?value.normalize('NFKC').toLowerCase().trim().replace(/\s+/g,' '):null;
const validDate=value=>{
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
  const stamp=Date.parse(value+'T00:00:00Z');
  return Number.isFinite(stamp)&&new Date(stamp).toISOString().slice(0,10)===value;
};
function sourceURL(value,hosts){
  try{
    const u=new URL(value);
    return u.protocol==='https:'&&hosts.has(u.hostname)&&!u.username&&!u.password&&!u.search&&!u.port;
  }catch{return false;}
}
export function checkSourceAdmission(record,{today,allowedHosts=[]}={}) {
  if(!validDate(today)||!Array.isArray(allowedHosts))throw new TypeError('Controledatum en bronhosts vereist');
  const reasons=new Set(), sections=Array.isArray(record?.sections)?record.sections:[];
  const pack=record?.pack, source=record?.source, review=record?.review;
  const exact=canonical(record?.gtin), label=normalized(record?.label);
  if(record?.market!=='NL'||record?.category!=='wasmiddel')reasons.add('scope');
  if(!exact||!label)reasons.add('identiteit');
  if(!exact||!label||pack?.kind!=='physically-observed'||pack.market!=='NL'||canonical(pack.gtin)!==exact||
     normalized(pack.variant)!==label||!validDate(pack.observedOn)||pack.observedOn>today||!digest(pack.evidenceSha256))reasons.add('verpakking');
  if(!exact||!label||!sourceURL(source?.url,new Set(allowedHosts))||source.market!=='NL'||
     canonical(source.gtin)!==exact||normalized(source.variant)!==label||!digest(source.snapshotSha256))
    reasons.add('fabrikantbron');
  if(!validDate(review?.on)||review.on>today||!validDate(review?.until)||review.until<=today||
    review.on<pack?.observedOn||!text(review?.evidenceId)||review?.outcome!=='approved')reasons.add('bronreview');
  if(!sections.length||sections.length>questions.size||new Set(sections.map(s=>s?.id)).size!==sections.length||
     !sections.some(s=>s?.id==='veiligheid'))reasons.add('antwoordset');
  for(const s of sections){
    if(!questions.has(s?.id)||!text(s?.reference)||s?.match!=='label-and-source'||
       !['approved-summary','licensed-text'].includes(s?.reuse)||!text(s?.reuseEvidenceId))reasons.add('antwoordbewijs');
    if(s?.basis==='formula'){
      if(!text(pack?.formulaRef)||pack.formulaRef!==source?.formulaRef||!text(s?.formulaLinkEvidenceId))
        reasons.add('formule');
    }else if(s?.basis!=='variant')reasons.add('antwoordbewijs');
    if(s?.id==='veiligheid'&&s?.basis!=='formula')reasons.add('veiligheidsbewijs');
  }
  return Object.freeze({eligible:reasons.size===0,reasons:Object.freeze([...reasons])});
}
