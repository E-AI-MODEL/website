const output=document.querySelector('#result');
const route=new URLSearchParams(location.search).get('route')||'vision';
const type=new URLSearchParams(location.search).get('device')||'wasm';
const front=new URLSearchParams(location.search).get('source')==='front';
const legacy=new URLSearchParams(location.search).get('protocol')==='v1';
const examples=['Bonte was','30 graden','Inhoud 20 stuks','Alleen donkere kleding','Gebruik bij 40 °C','Inhoud 665 ml','Niet voor witte was','Nieuwe verpakking'];
const size=[640,320];
function picture(line) {
  const c=document.createElement('canvas');[c.width,c.height]=size;
  const x=c.getContext('2d'); x.fillStyle='#fffbec';x.fillRect(0,0,...size);x.fillStyle='#121812';
  x.font='bold 92px system-ui';x.textAlign='center';x.textBaseline='middle';x.fillText(line,320,160,590);
  return new Promise(r=>c.toBlob(r,'image/png'));
}
function send(worker,data) {
  return new Promise((res,rej)=>{
    const timer=setTimeout(()=>{worker.terminate();rej(Error('Time-out'));},160000);
    worker.onmessage=e=>{clearTimeout(timer);res(e.data)};
    worker.onerror=e=>{clearTimeout(timer);rej(Error(e.message))};
    worker.postMessage(data);
  });
}
async function start() {
  const worker=new Worker('./worker.mjs',{type:'module'});
  const results=[];
  let ocr;
  try {
    if(route!=='vision') {
      await new Promise((res,rej)=>{const s=document.createElement('script');s.src='./node_modules/tesseract.js/dist/tesseract.min.js';s.onload=res;s.onerror=rej;document.head.appendChild(s);});
      ocr=await Tesseract.createWorker('nld',1,{workerPath:'./node_modules/tesseract.js/dist/worker.min.js',
        corePath:'./node_modules/tesseract.js-core',langPath:'./models',cacheMethod:'none',workerBlobURL:false});
    }
    if(front&&ocr) await ocr.setParameters({tessedit_pageseg_mode:Tesseract.PSM.SPARSE_TEXT});
    caseLoop: for (const [i,label] of (front?['']:legacy?examples.slice(0,3):examples).entries()) {
      // Only a fixed public manufacturer's pack shot used for exploratory research.
      const image=front?await fetch('./front.jpg').then(r=>{if(!r.ok)throw Error('Proefbeeld ontbreekt');return r.blob();}):await picture(label);
      if(route!=='vision') {
        const result=await ocr.recognize(image);
        if (route==='ocr-only') {results.push({caseId:i+1,text:result.data.text.trim(),confidence:result.data.confidence});break;}
        for(const [kind,text] of [['ocr',result.data.text.trim()],['verified',label]]) {
          results.push({caseId:i+1,kind,ocrExact:text.toLowerCase()===label.toLowerCase(),...await send(worker,{route,text,legacy})});
          if(results.at(-1).error)break caseLoop;
        }
      } else {
        results.push({caseId:i+1,...await send(worker,{route,image,device:type,front})});
        if(results.at(-1).error)break;
      }
      output.textContent=JSON.stringify(results,null,2);
    }
    return {results,route,type};
  } finally {await ocr?.terminate();worker.terminate();}
}
document.querySelector('#go').onclick=async e=>{
  e.target.disabled=true;
  try {window.trialResult=await start();}
  catch(e){window.trialResult={error:String(e)};}
  output.textContent=JSON.stringify(window.trialResult,null,2);
  output.dataset.done='yes';
};
