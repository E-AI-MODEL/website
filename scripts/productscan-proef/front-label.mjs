const known=Object.freeze({
  label:'Robijn Color',
  questions:Object.freeze(['kleurwas','temperatuur']),
});
const neutral = Object.freeze({
  kleur:Object.freeze({kind:'family',label:'Neutral Kleur',questions:Object.freeze([])}),
  wit:Object.freeze({kind:'family',label:'Neutral Wit',questions:Object.freeze([])}),
});
const unknown=reason=>Object.freeze({kind:'unknown',reason});
const tokens=s=>s.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu)??[];

// A readable excerpt is not a product match. Do not retain or show the raw OCR.
export function hasReadableFrontText(read){
  if(typeof read?.text!=='string'||read.text.length>400||
     !Number.isFinite(read.confidence)||read.confidence<65)return false;
  return new Set(tokens(read.text).filter(w=>/^\p{L}{3,}$/u.test(w))).size>=2;
}

// Front evidence may suggest what to ask. It never grants access to an answer.
export function classifyFront(read){
  if(typeof read?.text!=='string'||read.text.length>400||!Number.isFinite(read.confidence)||read.confidence<65)return unknown('etiket-onleesbaar');
  const words=tokens(read.text);
  if(words.some(x=>['paracetamol','ibuprofen','aspirine','geneesmiddel','rvg'].includes(x))||/\b\d+\s*mg\b/iu.test(read.text))return unknown('geneesmiddelroute-gesloten');
  // Volg bij twijfel geen productroute. Deze herkenning toont alleen een naam,
  // geen GTIN, vraag, bron of toestemming om een antwoord te tonen.
  if(words.includes('neutral')){
    const has=(...phrase)=>words.some((_,i)=>phrase.every((w,j)=>words[i+j]===w));
    const colour=has('colour','wash')||has('color','wash')||has('wasmiddel','kleur');
    const white=has('white','wash')||has('wasmiddel','wit');
    const other=words.some(w=>['robijn','black','zwart','wol','fine','wasverzachter','poeder','capsules','pods','refill','navulling'].includes(w));
    if(other||colour===white||(colour&&words.some(w=>['wit','white'].includes(w)))||
       (white&&words.some(w=>['kleur','colour','color'].includes(w))))return unknown('familie-onbekend');
    return colour?neutral.kleur:neutral.wit;
  }
  // Require adjacent exact evidence from one OCR pass; no guessing a blurry logo.
  const excluded=['morgenfris','zwitsal','wasverzachter','capsules','pods','black','wit'];
  if(words.some(w=>excluded.includes(w))||!words.some((w,i)=>w==='robijn'&&words[i+1]==='color'))return unknown('familie-onbekend');
  return Object.freeze({kind:'family',label:known.label,questions:known.questions});
}

// A fixed observation, not a match. Allow only a cue directly read from the
// wider crop, never the OCR transcript, a name, or a proposed answer.
export function readFrontCue(read){
  if(!hasReadableFrontText(read)||read.confidence<85)return null;
  const words=tokens(read.text);
  const excluded=['geen','niet','zonder','smaak','aroma','siroop','concentraat',
    'geneesmiddel','paracetamol','ibuprofen','aspirine','rvg'];
  if(words.some(w=>excluded.includes(w))||/\b\d+\s*mg\b/iu.test(read.text))return null;
  return words.includes('appelsap')?'appelsap':null;
}
