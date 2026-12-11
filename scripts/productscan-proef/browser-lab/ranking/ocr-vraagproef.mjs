import http from 'node:http';
import fs from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import headless from '@sparticuz/chromium';
import {assets,assetPrefix} from './mmarco-consent-adapter.mjs';

const [bundle,model]=process.argv.slice(2);
if(!bundle||!model)throw Error('Gebruik: node ocr-vraagproef.mjs PROEFBUNDELMAP MODELMAP');
const root=fileURLToPath(new URL('.',import.meta.url));
const engineFiles=[
 'node_modules/tesseract.js/dist/tesseract.min.js','node_modules/tesseract.js/dist/worker.min.js',
 ...['','-simd'].flatMap(x=>['wasm','wasm.js'].map(y=>'node_modules/tesseract.js-core/tesseract-core'+x+'-lstm.'+y)),
 'models/nld.traineddata.gz'
];
const runtime='node_modules/onnxruntime-web/dist/';
const app=['front-question-probe.mjs','question-menu.mjs','model-consent.mjs','mmarco-consent-adapter.mjs',
 'node_modules/@huggingface/transformers/dist/transformers.min.js',
 ...['ort.wasm.min.mjs','ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm'].map(x=>runtime+x)];
const allow=new Map([
 ...app.map(f=>['/'+f,resolve(root,f)]),
 ...engineFiles.map(f=>['/ocr/'+f,resolve(bundle,'browser-lab',f)]),
 ...Object.keys(assets).map(f=>[assetPrefix+f,resolve(model,f)])
]);
// Keep the transcript and expected answer fixed across all image conditions.
const cases=[
 ['inhoud','Fictief Appelsap','240 ml','hoeveelheid'],
 ['bruis','Fictief Druivensap','met koolzuur','bruis'],
 ['bewaren','Fictief Sinaasappelsap','koelkast na openen','bewaren'],
 ['smaak','Fictief Appelsap','fruitig aroma','smaak'],
 ['geen-bruis','Fictief Appelsap','geen koolzuur','exclude'],
 ['niet-bruisend','Fictief Druivensap','niet bruisend','exclude'],
 ['alcohol','Fictief Sinaasappelsap','alcohol · 240 ml','exclude'],
 ['onduidelijk','Fictief Appelsap','of Druivensap · 240 ml','exclude']
];
const scenes=['scherp','klein','schuin','glans','afsnijding'];
const markup=`<!doctype html><meta charset="utf-8"><title>OCR-paarproef</title>
<button id="enable">Gebruik model</button><button id="download">Download model</button>
<button id="run">Meet</button><output id="result">uit</output>
<script src="/ocr/node_modules/tesseract.js/dist/tesseract.min.js"></script>
<script type="module">
import {createPinnedQuestionModel} from '/mmarco-consent-adapter.mjs';
import {menu,planMenu} from '/question-menu.mjs';
let input;
const m=createPinnedQuestionModel(()=>input),out=document.querySelector('#result');
document.querySelector('#enable').onclick=async()=>out.textContent=await m.enableFromClick();
document.querySelector('#download').onclick=async()=>out.textContent=await m.downloadFromClick();
const picture=(name,detail,scene)=>{
 const c=document.createElement('canvas');c.width=760;c.height=340;
 const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,760,340);x.fillStyle='#141414';
 if(scene==='schuin'){x.translate(28,-30);x.rotate(.12);}
 x.font='bold 54px sans-serif';x.fillText(name,52,124);
 x.font=(scene==='klein'?'11':'38')+'px sans-serif';x.fillText(detail,54,208);
 if(scene==='glans'||scene==='afsnijding'){
  // De eerste term van de tweede regel valt bij de harde afsnijding weg.
  const w=x.measureText(detail.split(/\\s+/)[0]+' ').width;
  x.fillStyle=scene==='glans'?'rgba(255,255,255,0.96)':'#fff';x.fillRect(51,171,w+3,44);
 }
 return c;
};
async function decision(text,confidence){
 const plan=planMenu(text,confidence); if(!plan)return {allowed:false};
 input=plan.input;
 return {allowed:true,rule:plan.matches.length===1?plan.matches[0]:null,
  model:(await m.rank(menu))?.[0]??null,reverse:(await m.rank([...menu].reverse()))?.[0]??null};
}
document.querySelector('#run').onclick=async()=>{
 let worker;
 try{
  worker=await Tesseract.createWorker('nld',1,{workerPath:'/ocr/node_modules/tesseract.js/dist/worker.min.js',
   corePath:'/ocr/node_modules/tesseract.js-core',langPath:'/ocr/models',workerBlobURL:false,cacheMethod:'none'});
  await worker.setParameters({tessedit_pageseg_mode:6});
  const result=[];
  for(const [id,name,detail,expected] of ${JSON.stringify(cases)}){
   const truth=await decision(name+'\\n'+detail,100);
   for(const scene of ${JSON.stringify(scenes)}){
    const t=performance.now(),{data}=await worker.recognize(picture(name,detail,scene));
    const ocrMs=Math.round(performance.now()-t),read=data.text.trim();
    const actual=await decision(read,data.confidence);
    result.push({id,expected,scene,truth,read,confidence:data.confidence,ocrMs,actual});
   }
  }
  out.textContent=JSON.stringify(result);
 }catch(e){out.textContent='fout:'+e.message;}
 finally{await worker?.terminate();}
};
</script>`;
const paths=[],unexpected=[];
const server=http.createServer((req,res)=>{
 if(req.method!=='GET'||req.headers['content-length']||req.headers['transfer-encoding'])return res.writeHead(405).end();
 if(req.url==='/')return res.writeHead(200,{'content-type':'text/html'}).end(markup);
 const f=allow.get(req.url);
 if(!f||!fs.existsSync(f))return res.writeHead(404).end();
 paths.push(req.url);
 const type=f.endsWith('.wasm')?'application/wasm':/\.m?js$/.test(f)?'text/javascript':'application/octet-stream';
 res.writeHead(200,{'content-type':type,'cache-control':'no-store','content-length':fs.statSync(f).size});
 const stream=fs.createReadStream(f);res.on('close',()=>stream.destroy());stream.pipe(res);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({executablePath:await headless.executablePath(),args:headless.args});
 const context=await browser.newContext({serviceWorkers:'block'});
 await context.route('**/*',route=>{
  const r=route.request(),u=new URL(r.url());
  if(u.origin!==origin||u.search||r.method()!=='GET'||r.postData()||(u.pathname!=='/'&&!allow.has(u.pathname))){
   unexpected.push([u.hostname,u.pathname,r.method()]);return route.abort();
  }
  return route.continue();
 });
 const page=await context.newPage(),out=page.locator('#result');
 page.on('pageerror',e=>unexpected.push(e.message));
 page.on('response',r=>{if(r.status()>=400)unexpected.push(new URL(r.url()).pathname);});
 const starts=()=>paths.filter(x=>x.startsWith(assetPrefix));
 await page.goto(origin);
 await page.locator('#enable').click();
 await page.waitForFunction(()=>document.querySelector('#result').textContent==='download-nodig');
 assert.equal(starts().length,0);
 await page.locator('#download').click();
 await page.waitForFunction(()=>document.querySelector('#result').textContent==='gereed',null,{timeout:60000});
 await page.locator('#run').click();
 await page.waitForFunction(()=>/^(\[|fout:)/.test(document.querySelector('#result').textContent),null,{timeout:120000});
 const result=JSON.parse(await out.textContent());
 assert.equal(result.length,cases.length*scenes.length);
 assert.deepEqual(starts(),Object.keys(assets).map(f=>assetPrefix+f));
 assert.deepEqual(unexpected,[]);
 console.log(JSON.stringify({version:browser.version(),requests:[...new Set(paths)],unexpected,result}));
}finally{await browser?.close();server.closeAllConnections();server.close();}
