const FIXED = 'veiligheid';
const DEFAULT = [FIXED, 'kleurwas', 'temperatuur', 'hoeveelheid'];
const VIA_RESOLVE = new WeakMap();
const norm = value => String(value ?? '').normalize('NFKC').toLowerCase().trim().replace(/\s+/g,' ');
const no = reason => ({route:'onbekend',reason,questions:[]});
const linkOK = (url,hosts) => {
  try {
    const u=new URL(url);
    return u.protocol==='https:' && hosts.has(u.hostname) && !u.username && !u.password &&
      !u.search && !u.port && typeof url==='string';
  } catch { return false; }
};
function gtinValid(code) {
  if(typeof code!=='string' || !/^(?:\d{8}|\d{12,14})$/.test(code)) return false;
  const n=[...code].reverse().map(Number);
  return n.reduce((sum,d,i)=>sum+d*(i%2===0?1:3),0)%10===0;
}
// Trusted catalogue and source bundle are inputs from the approved static build,
// not fields accepted from the camera, OCR output, browser model, or a worker.
export function planQuestions(observation, catalogue, {now=Date.now(),hosts=[]}={}) {
  if(!observation || !Array.isArray(catalogue)) return no('geen-identificatie');
  if(observation.medicineSignal===true || observation.rvg!=null) {
    return {route:'geneesmiddel',reason:'afzonderlijke-route-nog-niet-vrijgegeven',questions:[]};
  }
  if(!gtinValid(observation.gtin) || !norm(observation.label)) return no('kaartje-onvolledig');
  const matches=catalogue.filter(v=>v?.gtin===observation.gtin);
  if(matches.length!==1) return no('code-onbekend-of-dubbel');
  const product=matches[0];
  if(product.category==='geneesmiddel') return {route:'geneesmiddel',reason:'afzonderlijke-route-nog-niet-vrijgegeven',questions:[]};
  if(product.category!=='wasmiddel' || norm(product.label)!==norm(observation.label)) return no('etiket-komt-niet-overeen');
  const src=product.source;
  if(!src || src.state!=='approved' || !Number.isFinite(now) || !Number.isFinite(src.expiresAt) ||
    src.expiresAt<=now || !/^[a-f0-9]{64}$/.test(src.sha256??'') ||
    !linkOK(src.url,new Set(hosts)) || !src.sections || !Object.hasOwn(src.sections,FIXED)) return no('bron-niet-beschikbaar');
  const sections=Object.create(null);
  for(const id of DEFAULT) if(Object.hasOwn(src.sections,id) && typeof src.sections[id]==='string' && src.sections[id].trim()) sections[id]=src.sections[id];
  if(!sections[FIXED]) return no('veiligheidssectie-ontbreekt');
  const plan=Object.freeze({route:'wasmiddel',reason:null,questions:Object.freeze(Object.keys(sections))});
  VIA_RESOLVE.set(plan,{sections,url:src.url,sha256:src.sha256});
  return plan;
}
export function questionOrder(plan, proposed) {
  const valid=VIA_RESOLVE.get(plan);
  if(!valid) return [];
  const allowed=plan.questions;
  const choice=Array.isArray(proposed)&&proposed.length<=allowed.length? proposed : [];
  return [...new Set([FIXED,...choice.filter(id=>typeof id==='string'&&allowed.includes(id)),...allowed])];
}
export function getAnswer(plan,id) {
  const binding=VIA_RESOLVE.get(plan);
  if(!binding || !Object.hasOwn(binding.sections,id)) return null;
  return {text:binding.sections[id],url:binding.url,sha256:binding.sha256};
}
