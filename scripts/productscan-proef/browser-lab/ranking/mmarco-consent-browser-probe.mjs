import http from 'node:http';
import fs from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import headless from '@sparticuz/chromium';
import {assets,assetPrefix,cacheName} from './mmarco-consent-adapter.mjs';

const root=fileURLToPath(new URL('.',import.meta.url));
const modelRoot=resolve(process.argv[2]??resolve(root,'models/mmarco'));
const downloads=[],unexpected=[],missing=[];
const scanMode=process.env.PRODUCTSCAN_FRONT==='1';
let corrupt=false;
const runtime='/node_modules/onnxruntime-web/dist/';
const allowed=new Map([
 ['/front-question-probe.mjs',['front-question-probe.mjs','text/javascript']],
 ['/model-consent.mjs',['model-consent.mjs','text/javascript']],
 ['/mmarco-consent-adapter.mjs',['mmarco-consent-adapter.mjs','text/javascript']],
 ['/node_modules/@huggingface/transformers/dist/transformers.min.js',['node_modules/@huggingface/transformers/dist/transformers.min.js','text/javascript']],
 ...['ort.wasm.min.mjs','ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm'].map(f=>[runtime+f,[runtime.slice(1)+f,f.endsWith('.wasm')?'application/wasm':'text/javascript']]),
 ...Object.keys(assets).map(f=>[assetPrefix+f,[resolve(modelRoot,f),'application/octet-stream']])
]);
const markup=`<!doctype html><meta charset=utf-8><title>Lokale modelproef</title>
<button id="enable">Gebruik model</button><button id="download">Download model</button>
<button id="ask">Kies de vraag</button><output id="result">uit</output>
<script type="module">
import {createFixtureModel} from '/mmarco-consent-adapter.mjs';
import {createPinnedQuestionModel} from '/mmarco-consent-adapter.mjs';
import {cases,drinkQuestionInput,clueOrder} from '/front-question-probe.mjs';
let input=null;
const probe=createPinnedQuestionModel(()=>input);
const m=${scanMode} ? probe : createFixtureModel(),out=document.querySelector('#result');
document.querySelector('#enable').onclick=async()=>out.textContent=await m.enableFromClick();
document.querySelector('#download').onclick=async()=>out.textContent=await m.downloadFromClick();
document.querySelector('#ask').onclick=async()=>{
 if(!${scanMode}){out.textContent=JSON.stringify(await m.rank(['kabel','materiaal']));return;}
 const result=[];
 for(const [text,confidence,expected] of cases){
   input=drinkQuestionInput(text,confidence);
   const ids=input?Object.keys(input.questions):[];
   const a=ids.length?await m.rank(ids):null,b=ids.length?await m.rank([...ids].reverse()):null;
   result.push([expected,ids[0]??null,a?.[0]??null,b?.[0]??null,input?clueOrder(text,ids):null]);
 }
 out.textContent=JSON.stringify(result);
};
</script>`;
const server=http.createServer((req,res)=>{
 if(req.method!=='GET'||req.headers['content-length']||req.headers['transfer-encoding'])return res.writeHead(405).end();
 if(req.url==='/')return res.writeHead(200,{'content-type':'text/html'}).end(markup);
 const asset=allowed.get(req.url);
 if(!asset)return res.writeHead(404).end();
 const [file,type]=asset, path=resolve(root,file);
 if(!fs.existsSync(path)){missing.push(req.url);return res.writeHead(404).end();}
 if(req.url.startsWith(assetPrefix)){
   downloads.push(req.url.slice(assetPrefix.length));
 }
 res.writeHead(200,{'content-type':type,'cache-control':'no-store','content-length':fs.statSync(path).size});
 const bad=corrupt&&req.url===assetPrefix+'onnx/model_int8.onnx';
 if(bad){
   const fd=fs.openSync(path,'r'), first=Buffer.alloc(1);
   try{fs.readSync(fd,first,0,1,0);}finally{fs.closeSync(fd);}
   first[0]^=1;res.write(first);
 }
 const stream=fs.createReadStream(path,{start:bad?1:0});
 res.on('close',()=>stream.destroy());stream.pipe(res);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({executablePath:await headless.executablePath(),args:headless.args});
 const context=await browser.newContext({serviceWorkers:'block'});
 await context.route('**/*',route=>{
   const req=route.request(),u=new URL(req.url());
   if(u.origin!==origin||!(u.pathname==='/'||allowed.has(u.pathname))||u.search||req.method()!=='GET'||req.postData()){
     unexpected.push([u.pathname,req.method()]);return route.abort();
   }
   return route.continue();
 });
 const page=await context.newPage(),out=page.locator('#result');
 async function click(id,expected){
   const start=performance.now();
   await page.locator('#'+id).click();
   await page.waitForFunction(t=>document.querySelector('#result').textContent===t,expected,{timeout:60000});
   return Math.round(performance.now()-start);
 }
 await page.goto(origin);
 if(scanMode){
   await click('enable','download-nodig');
   assert.equal(downloads.length,0);
   const coldMs=await click('download','gereed');
   const start=performance.now();
   await page.locator('#ask').click();
   await page.waitForFunction(()=>document.querySelector('#result').textContent.startsWith('[['),{},{timeout:60000});
   const result=JSON.parse(await out.textContent());
   assert.equal(result.length,14);
   assert.ok(result.slice(0,8).every(row=>row[2]&&row[3]));
   assert.ok(result.slice(8).every(row=>row.every(x=>x===null)));
   assert.deepEqual(downloads,Object.keys(assets));
   assert.deepEqual(unexpected,[]);
   assert.deepEqual(missing,[]);
   console.log(JSON.stringify({browser:browser.version(),coldMs,evalMs:Math.round(performance.now()-start),
     fixed:result.filter(([e,f])=>e===f).length, forward:result.filter(([e,,a])=>e===a).length,
     reversed:result.filter(([e,,,b])=>e===b).length, clue:result.filter(([e,,,,c])=>e===c).length, result,downloads,unexpected}));
 } else {
 await click('ask','null');
 await click('enable','download-nodig');
 assert.equal(downloads.length,0);
 const coldMs=await click('download','gereed');
 const coldRankMs=await click('ask','["materiaal","kabel"]');
 assert.deepEqual(downloads,Object.keys(assets));
 await page.reload();
 const warmMs=await click('enable','gereed');
 await click('ask','["materiaal","kabel"]');
 assert.deepEqual(downloads,Object.keys(assets));
 const modelPath=assetPrefix+'onnx/model_int8.onnx';
 await page.evaluate(async({cacheName,modelPath})=>{await (await caches.open(cacheName)).delete(modelPath);},{cacheName,modelPath});
 await page.reload();
 await click('enable','download-nodig');
 assert.equal(downloads.length,3);
 corrupt=true;
 await click('download','mislukt');
 assert.equal(downloads.length,4);
 assert.equal(await page.evaluate(async({cacheName,modelPath})=>!!await (await caches.open(cacheName)).match(modelPath),{cacheName,modelPath}),false);
 await click('ask','null');
 corrupt=false;
 await click('download','gereed');
 await click('ask','["materiaal","kabel"]');
 assert.deepEqual(downloads,[...Object.keys(assets),'onnx/model_int8.onnx','onnx/model_int8.onnx']);
 // Exercise real CacheStorage plus one injected storage exception. Do not
 // overwrite older versions or trigger an unsolicited repeat download.
 await page.evaluate(async({cacheName,modelPath})=>{
   const cache=await caches.open(cacheName);
   await cache.delete(modelPath);
   const other=await caches.open('other-site-tool');
   await other.put('/other-site-value',new Response('keep'));
 },{cacheName,modelPath});
 await page.reload();
 await page.evaluate(path=>{
   const original=Cache.prototype.put;
   window.undoSimulatedQuota=()=>{Cache.prototype.put=original;};
   Cache.prototype.put=function(key,response){
     if(key===path)throw new DOMException('Synthetic quota signal','QuotaExceededError');
     return original.call(this,key,response);
   };
 },modelPath);
 await click('enable','download-nodig');
 assert.equal(downloads.length,5);
 await click('download','opslag-vol');
 assert.equal(downloads.length,6);
 await click('ask','null');
 await click('enable','opslag-vol');
 assert.equal(downloads.length,6);
 assert.equal(await page.evaluate(async({cacheName,modelPath})=>{
   const cache=await caches.open(cacheName), other=await caches.open('other-site-tool');
   return !await cache.match(modelPath)&&!!await cache.match('/productscan-modelproef/1427fd652930e4ba29e8149678df786c240d8825/tokenizer.json')&&
     await (await other.match('/other-site-value')).text()==='keep';
 },{cacheName,modelPath}),true);
 await page.evaluate(()=>window.undoSimulatedQuota());
 await click('download','gereed');
 await click('ask','["materiaal","kabel"]');
 assert.equal(downloads.length,7);
 assert.deepEqual(unexpected,[]);
 assert.deepEqual(missing,[]);
 console.log(JSON.stringify({browser:browser.version(),coldMs,coldRankMs,warmMs,downloads,unexpected,missing,quotaRecovered:true}));
 }
}finally{await browser?.close();server.closeAllConnections();server.close();}
