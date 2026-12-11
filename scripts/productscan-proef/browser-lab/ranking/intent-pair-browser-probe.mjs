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
const runtime='/node_modules/onnxruntime-web/dist/';
const allowed=new Map([
 ['/intent-pair-cases.mjs',['intent-pair-cases.mjs','text/javascript']],
 ['/model-consent.mjs',['model-consent.mjs','text/javascript']],
 ['/mmarco-consent-adapter.mjs',['mmarco-consent-adapter.mjs','text/javascript']],
 ['/node_modules/@huggingface/transformers/dist/transformers.min.js',['node_modules/@huggingface/transformers/dist/transformers.min.js','text/javascript']],
 ...['ort.wasm.min.mjs','ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm'].map(f=>[runtime+f,[runtime.slice(1)+f,f.endsWith('.wasm')?'application/wasm':'text/javascript']]),
 ...Object.keys(assets).map(f=>[assetPrefix+f,[resolve(modelRoot,f),'application/octet-stream']])
]);
const markup=`<!doctype html><meta charset=utf-8><title>Vraagmenu</title>
<button id="enable">Gebruik model</button><button id="download">Download model</button>
<button id="ask">Meet vraagmenu</button><output id="result">uit</output>
<script type="module">
import {createPinnedQuestionModel} from '/mmarco-consent-adapter.mjs';
import {families,baseline} from '/intent-pair-cases.mjs';
let input;
const m=createPinnedQuestionModel(()=>input),out=document.querySelector('#result');
document.querySelector('#enable').onclick=async()=>out.textContent=await m.enableFromClick();
document.querySelector('#download').onclick=async()=>out.textContent=await m.downloadFromClick();
document.querySelector('#ask').onclick=async()=>{
 const result=[];
 for(const f of families)for(const [goal,expected] of f.cases){
   input={label:f.label+(goal?' Vraag van de gebruiker: '+goal:''),questions:f.questions};
   const model=(await m.rank(f.base))?.[0]??null;
   const reverse=(await m.rank([...f.base].reverse()))?.[0]??null;
   const rules=baseline(f,goal),fixed=null;
   // Production-like fallback: implicit/no-intent does not use a model score as evidence.
   const photoOnly=goal?null:['veiligheid',...f.base];
   result.push({id:f.id,goal,expected,fixed,rules,model,reverse,photoOnly});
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
 const stream=fs.createReadStream(path);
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
 await click('enable','download-nodig');
 assert.equal(downloads.length,0);
 const coldMs=await click('download','gereed');
 const start=performance.now();
 await page.locator('#ask').click();
 await page.waitForFunction(()=>document.querySelector('#result').textContent.startsWith('[{'),{}, {timeout:60000});
 const result=JSON.parse(await out.textContent());
 assert.equal(result.length,15);
 const by=(f,k)=>result.filter(f).filter(r=>r[k]===r.expected).length;
 const scores=Object.fromEntries(['fixed','rules','model','reverse'].map(k=>[k,{
   explicit:by(r=>r.expected!==null,k),neutral:by(r=>r.expected===null,k),photoOnly:by(r=>!r.goal,k)
 }]));
 assert.equal(result.filter(r=>r.photoOnly?.[0]==='veiligheid').length,3);
 assert.deepEqual(downloads,Object.keys(assets));
 assert.deepEqual(unexpected,[]);
 assert.deepEqual(missing,[]);
 console.log(JSON.stringify({browser:browser.version(),coldMs,evalMs:Math.round(performance.now()-start),
   orderChanges:result.filter(r=>r.model[0]!==r.reverse[0]).length,scores,result}));
}finally{await browser?.close();server.closeAllConnections();server.close();}
