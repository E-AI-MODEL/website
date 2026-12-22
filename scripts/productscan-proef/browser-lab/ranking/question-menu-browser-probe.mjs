import http from 'node:http';
import fs from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import headless from '@sparticuz/chromium';
const variant=process.argv[3]??'mmarco';
if(!['mmarco','questions','examples'].includes(variant))throw Error('Kies mmarco, questions of examples');
const {assets,assetPrefix}=await import(variant==='mmarco'?'./mmarco-consent-adapter.mjs':'./e5-question-adapter.mjs');

const root=fileURLToPath(new URL('.',import.meta.url));
const modelRoot=resolve(process.argv[2]??resolve(root,'models/mmarco'));
const downloads=[],unexpected=[],missing=[];
const runtime='/node_modules/onnxruntime-web/dist/';
const allowed=new Map([
 ['/e5-question-adapter.mjs',['e5-question-adapter.mjs','text/javascript']],
 ['/front-question-probe.mjs',['front-question-probe.mjs','text/javascript']],
 ...['question-menu','question-menu-cases'].map(n=>['/'+n+'.mjs',[n+'.mjs','text/javascript']]),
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
import {menu,planMenu,questionMenu} from '/question-menu.mjs';
import {cases} from '/question-menu-cases.mjs';
let input;
const variant=${JSON.stringify(variant)};
const m=variant==='mmarco'?createPinnedQuestionModel(()=>input):
   (await import('/e5-question-adapter.mjs')).createE5QuestionModel(()=>input,variant),out=document.querySelector('#result');
document.querySelector('#enable').onclick=async()=>out.textContent=await m.enableFromClick();
document.querySelector('#download').onclick=async()=>out.textContent=await m.downloadFromClick();
document.querySelector('#ask').onclick=async()=>{
 const result=[];
 for(const [id,label,confidence,expected] of cases){
   const plan=planMenu(label,confidence);input=plan?.input;
   const ranking=plan?await m.rank(menu):[];
   const reverse=plan?await m.rank([...menu].reverse()):[];
   result.push({id,expected,fixed:questionMenu(plan,'fixed'),rules:questionMenu(plan,'rules'),
     model:ranking,reverse,hybrid:questionMenu(plan,'hybrid',ranking),fallback:questionMenu(plan,'hybrid',null)});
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
 assert.equal(result.length,16);
 const keys=['fixed','rules','model','reverse','hybrid','fallback'];
 for(const row of result)for(const k of keys){
   const out=row[k];
   assert.ok(Array.isArray(out));
   assert.equal(out.length,row.expected==='exclude'?0:4);
   assert.equal(new Set(out).size,out.length);
   assert.ok(out.every(id=>['smaak','hoeveelheid','bruis','bewaren'].includes(id)));
 }
 const score=(r,k)=>{
   const a=r[k],e=r.expected;
   if(e==='exclude')return a.length===0;
   if(e==='neutral')return a.join(',')==='smaak,hoeveelheid,bruis,bewaren';
   return a.slice(0,e.length).every(x=>e.includes(x));
 };
 const byGroup=(k,f)=>result.filter(f).filter(r=>score(r,k)).length;
 const scores=Object.fromEntries(keys.map(k=>[k,{
   single:byGroup(k,r=>r.expected.length===1),ties:byGroup(k,r=>r.expected.length===2),
   neutral:byGroup(k,r=>r.expected==='neutral'),excluded:byGroup(k,r=>r.expected==='exclude')
 }]));
 assert.deepEqual(downloads,Object.keys(assets));
 assert.deepEqual(unexpected,[]);
 assert.deepEqual(missing,[]);
 console.log(JSON.stringify({variant,browser:browser.version(),coldMs,evalMs:Math.round(performance.now()-start),
   orderChanges:result.filter(r=>r.model[0]!==r.reverse[0]).length,scores,result}));
}finally{await browser?.close();server.closeAllConnections();server.close();}
