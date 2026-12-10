import {createCaptureSession,createApprovalReader} from '../capture-session.mjs';
import {scanSelectedBarcode} from '../browser-lab/barcode-local.mjs';
import {catalogue,hosts,labelRegion,barcodeRegion} from './catalogue.mjs';

const $=s=>document.querySelector(s), photo=$('#photo'), preview=$('#preview'), status=$('#status');
const questions=$('#questions'), answer=$('#answer');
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
function readLabel(blob,region){
  const step=pendingOCR.then(async()=>{
    const img=await createImageBitmap(blob);
    try{
      const width=Math.max(1,Math.floor(img.width*region.w)),height=Math.max(1,Math.floor(img.height*region.h));
      const scale=Math.min(1,1600/Math.max(width,height)),c=document.createElement('canvas');
      c.width=Math.floor(width*scale)||1;c.height=Math.floor(height*scale)||1;
      const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
      ctx.drawImage(img,Math.floor(img.width*region.x),Math.floor(img.height*region.y),width,height,0,0,c.width,c.height);
      const worker=await getOcr();const {data}=await worker.recognize(c);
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
    status.textContent=v.reason==='barcode-onleesbaar'?'Draai de verpakking om en fotografeer de barcode met het etiket.':
      v.reason==='geneesmiddelroute-gesloten'?'Deze proef geeft geen informatie over geneesmiddelen.':
      'Ik kan deze verpakking niet aan een gecontroleerde bron koppelen. Probeer een scherpere foto van het hele etiket.';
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
