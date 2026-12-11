import {classifyFront,hasReadableFrontText,readFrontCue} from '../front-label.mjs';
import {createCaptureSession,createApprovalReader} from '../capture-session.mjs';
import {scanSelectedBarcode} from '../browser-lab/barcode-local.mjs';
import {catalogue,hosts,labelRegion,barcodeRegion} from './catalogue.mjs';

const $=s=>document.querySelector(s), photo=$('#photo'), preview=$('#preview'), status=$('#status');
const questions=$('#questions'), answer=$('#answer'), modeButton=$('#mode'), cameraLabel=$('#camera-label');
let mode='auto';
const questionLabels={veiligheid:'Waar moet ik op letten?',kleurwas:'Voor welke was is dit?',temperatuur:'Op welke temperatuur kan ik wassen?',hoeveelheid:'Hoeveel heb ik nodig?'};
const target=p=>new URL('../browser-lab/'+p,import.meta.url).href;
let ocr;
async function getOcr(){
  if(!ocr)ocr=(async()=>{
    await new Promise((ok,no)=>{
      const s=document.createElement('script');s.src=target('node_modules/tesseract.js/dist/tesseract.min.js');
      s.onload=ok;s.onerror=no;document.head.append(s);
    });
    const worker=await Tesseract.createWorker('nld',1,{
      workerPath:target('node_modules/tesseract.js/dist/worker.min.js'),
      corePath:target('node_modules/tesseract.js-core'),langPath:target('models'),workerBlobURL:false,cacheMethod:'none'
    });
    return worker;
  })().catch(e=>{ocr=null;throw e;});
  return ocr;
}
let pendingOCR=Promise.resolve();
function readLabel(blob,region,segmentation=6){
  const step=pendingOCR.then(async()=>{
    const img=await createImageBitmap(blob);
    try{
      const width=Math.max(1,Math.floor(img.width*region.w)),height=Math.max(1,Math.floor(img.height*region.h));
      const scale=Math.min(1,1600/Math.max(width,height)),c=document.createElement('canvas');
      c.width=Math.floor(width*scale)||1;c.height=Math.floor(height*scale)||1;
      const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
      ctx.drawImage(img,Math.floor(img.width*region.x),Math.floor(img.height*region.y),width,height,0,0,c.width,c.height);
      const worker=await getOcr();await worker.setParameters({tessedit_pageseg_mode:segmentation});
      const {data}=await worker.recognize(c);
      return {text:data.text.trim(),confidence:data.confidence};
    }finally{img.close();}
  });
  pendingOCR=step.catch(()=>{});
  return step;
}
const approvalsPath=new URL('./approved.json',import.meta.url).pathname;
const session=createCaptureSession({scanBarcode:scanSelectedBarcode,readLabel,catalogue,hosts,
  readApprovals:createApprovalReader(approvalsPath)});
let previewURL, frame=0, questionTurn=0;
function clear(){
  session.reset();questions.replaceChildren();answer.replaceChildren();
  if(previewURL)URL.revokeObjectURL(previewURL);
  previewURL=null;preview.removeAttribute('src');preview.hidden=true;
}
function setMode(next){
  mode=next;frame++;questionTurn++;clear();
  modeButton.textContent=next==='auto'?'Direct naar de barcode':'Terug naar vrije foto';
  cameraLabel.textContent=next==='auto'?'Maak of kies een foto':'Maak of kies een barcodefoto';
  status.textContent=next==='auto'?'':'Zet de barcode en de variantnaam op één foto.';
}
modeButton.onclick=()=>setMode(mode==='auto'?'exact':'auto');
const frontRegions=[
  [{x:.39,y:.51,w:.24,h:.15},6],
  [{x:.28,y:.37,w:.44,h:.35},6],
  [{x:.15,y:.24,w:.70,h:.65},11],
];
async function scanFront(item,run,{unknownBarcode=false}={}){
  let value,readable=false,observedCue=null;
  for(const [region,psm] of frontRegions){
    const read=await readLabel(item,region,psm);
    if(run!==frame)return;
    readable ||= hasReadableFrontText(read);
    if(region===frontRegions.at(-1)[0])observedCue=readFrontCue(read);
    const candidate=classifyFront(read);
    if(candidate.reason==='geneesmiddelroute-gesloten'){value=candidate;break;}
    if(candidate.kind==='family')value=candidate;
  }
  if(value?.kind!=='family'){
    status.textContent=value?.reason==='geneesmiddelroute-gesloten'?'Deze proef geeft geen informatie over geneesmiddelen.':
      observedCue?'Op het etiket gelezen: '+observedCue+'. Product niet bevestigd. Geen antwoord beschikbaar.':
      readable?'Tekst gelezen, product niet bevestigd. Ik toon geen antwoord.':
      unknownBarcode?'Barcode gelezen, product niet in de lijst. Ik kon de tekst niet lezen.':
      'Naam niet zeker gelezen. Zet merk en variant groot in beeld, of kies de barcodescan.';
    return;
  }
  if(unknownBarcode){
    status.textContent='Gelezen: '+value.label+'. Deze barcode staat niet in de productlijst. Ik toon geen antwoord.';
    return;
  }
  status.textContent='Gelezen: '+value.label+'. Zet de barcode en de variantnaam op één foto om antwoorden te zien.';
  const next=document.createElement('button');next.type='button';next.textContent='Maak een barcodefoto';
  next.onclick=()=>{setMode('exact');photo.click();};
  answer.replaceChildren(next);
}
window.addEventListener('pagehide',()=>{frame++;clear();});
photo.addEventListener('change',async()=>{
  const item=photo.files?.[0];photo.value='';
  if(!item)return;
  const run=++frame;questionTurn++;clear();
  if(item.size>15000000||!['image/png','image/jpeg','image/webp'].includes(item.type)){
    status.textContent='Kies een JPG-, PNG- of WebP-foto van maximaal 15 MB.';return;
  }
  previewURL=URL.createObjectURL(item);preview.src=previewURL;preview.hidden=false;
  status.textContent='Etiket lezen…';
  let v;
  try {v=await session.inspect(item,{barcodeCrop:barcodeRegion,labelCrop:labelRegion});}
  catch {v={route:'onbekend',reason:'bron-of-etiket-niet-beschikbaar',questions:[]};}
  if(run!==frame)return;
  if(v.route!=='wasmiddel'){
    if(mode==='auto'&&['barcode-onleesbaar','barcode-onbekend'].includes(v.reason)){
      try{await scanFront(item,run,{unknownBarcode:v.reason==='barcode-onbekend'});}
      catch{if(run===frame)status.textContent='Ik kon deze foto niet lezen. Zet de barcode en de variantnaam op één scherpe foto.';}
      return;
    }
    const messages={
      'barcode-onleesbaar':'Ik lees de barcode niet. Zet de barcode en de variantnaam op één scherpe foto.',
      'barcode-onbekend':'Barcode gelezen, product niet in de lijst.',
      'variant-niet-eenduidig':'Deze barcode staat niet voor één verpakking in mijn productlijst.',
      'etiket-komt-niet-overeen':'De barcode en variantnaam komen niet overeen met de gegevens die ik heb.',
      'bron-niet-actief':'De gecontroleerde bron is nu niet beschikbaar. Probeer het later opnieuw.',
      'bron-verlopen':'De gecontroleerde bron is verlopen. Ik toon geen antwoord.',
      'geneesmiddelroute-gesloten':'Deze proef geeft geen informatie over geneesmiddelen.'
    };
    status.textContent=messages[v.reason]??'Ik kan deze verpakking niet aan een gecontroleerde bron koppelen. Zet de barcode en de variantnaam op één scherpe foto.';
    return;
  }
  status.textContent='Wat wil je weten?';
  for(const id of v.questions){
    if(!Object.hasOwn(questionLabels,id))continue;
    const b=document.createElement('button');b.type='button';b.textContent=questionLabels[id];b.setAttribute('aria-pressed','false');
    b.onclick=async()=>{
      const q=++questionTurn;answer.replaceChildren();
      for(const btn of questions.children)btn.setAttribute('aria-pressed',String(btn===b));
      const value=await session.answer(v,id);
      if(run!==frame||q!==questionTurn)return;
      if(!value){status.textContent='De bron is niet meer beschikbaar. Maak een nieuwe scan.';questions.replaceChildren();return;}
      const p=document.createElement('p');p.textContent=value.text;
      const a=document.createElement('a');a.textContent='Bekijk de bron';a.href=value.url;a.referrerPolicy='no-referrer';
      answer.append(p,a);
    };
    questions.append(b);
  }
});
