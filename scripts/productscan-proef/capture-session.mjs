import {planQuestions, questionOrder, getAnswer} from './product-route.mjs';

const deny = reason => Object.freeze({route:'onbekend',reason,questions:Object.freeze([])});
const proof = new WeakMap();

// This verifies the content of a trusted static bundle, not the identity or honesty of its publisher.
// This serializer intentionally binds expiry, exact variant and every displayed answer to the same hash.
export async function sourceBundleDigest(product) {
  const {gtin,label,category,source}=product??{};
  if(typeof gtin!=='string'||typeof label!=='string'||typeof category!=='string'||
     !source||typeof source.url!=='string'||!Number.isSafeInteger(source.expiresAt)||
     !source.sections||typeof source.sections!=='object'||Array.isArray(source.sections)) return null;
  const entries=Object.entries(source.sections).sort(([a],[b])=>a<b?-1:Number(a>b));
  if(!entries.length||entries.some(([k,v])=>!(/^[a-z][a-z0-9-]{0,40}$/).test(k)||typeof v!=='string')) return null;
  const payload=new TextEncoder().encode(JSON.stringify([1,gtin,label,category,source.url,source.expiresAt,entries]));
  const hash=await crypto.subtle.digest('SHA-256',payload);
  return [...new Uint8Array(hash)].map(v=>v.toString(16).padStart(2,'0')).join('');
}

function snapshot(catalogue) {
  if(!Array.isArray(catalogue))return [];
  // Do not keep a shared mutable source while waiting for OCR, hashing or model execution.
  try {return structuredClone(catalogue);} catch{return [];}
}

// The scanner and OCR are local adapters. The ranker is a local worker adapter only;
// the page must separately enforce and test the network isolation of those adapters.
export function createCaptureSession({scanBarcode,readLabel,catalogue,hosts,rankQuestions,now=()=>Date.now()}) {
  if(typeof scanBarcode!=='function'||typeof readLabel!=='function'||!Array.isArray(hosts))throw new TypeError('Lokale lezers en bronhosts vereist');
  const records=snapshot(catalogue);
  const allowHosts=hosts.slice();
  let active=0,visible=null;
  return Object.freeze({
    async inspect(photo,{barcodeCrop,labelCrop,modelConsent=false}={}) {
      visible=null;
      const run=++active;
      const stale=()=>run!==active;
      const stop=reason=>deny(stale()?'vervangen':reason);
      let decoded;
      try {decoded=await scanBarcode(photo,barcodeCrop);} catch{return stop('barcode-onleesbaar');}
      if(stale()||decoded?.status!=='gelezen'||typeof decoded.gtin!=='string')return stop('barcode-onleesbaar');
      const matches=records.filter(x=>x?.gtin===decoded.gtin);
      if(matches.length!==1)return stop('variant-niet-eenduidig');
      const product=matches[0];
      if(product.category==='geneesmiddel')return stop('geneesmiddelroute-gesloten');
      let observed,digest;
      try {
        observed=await readLabel(photo,labelCrop);
        if(stale())return stop('vervangen');
        const text=observed?.text;
        if(typeof text!=='string'||!text.trim()||text.length>300)return stop('etiket-onleesbaar');
        if(!Number.isFinite(observed.confidence)||observed.confidence<65)return stop('etiket-onvoldoende-zeker');
        digest=await sourceBundleDigest(product);
      } catch{return stop('bron-of-etiket-niet-beschikbaar');}
      if(stale())return stop('vervangen');
      if(!digest||digest!==product.source?.sha256)return stop('broninhoud-gewijzigd');
      const plan=planQuestions({gtin:decoded.gtin,label:observed.text,medicineSignal:observed.medicineSignal===true},[product],{now:now(),hosts:allowHosts});
      if(plan.route!=='wasmiddel')return stop(plan.reason);
      let order;
      if(modelConsent===true&&typeof rankQuestions==='function') {
        try {order=await rankQuestions([...plan.questions]);} catch {/* preserve default order */}
      }
      if(stale())return stop('vervangen');
      if(product.source.expiresAt<=now())return stop('bron-verlopen');
      const value=Object.freeze({route:plan.route,reason:null,questions:Object.freeze(questionOrder(plan,order))});
      proof.set(value,{plan,expiresAt:product.source.expiresAt});
      visible=value;
      return value;
    },
    answer(value,id) {
      const current=value===visible&&value?proof.get(value):null;
      return current&&current.expiresAt>now()?getAnswer(current.plan,id):null;
    },
    reset(){visible=null;active++;}
  });
}
