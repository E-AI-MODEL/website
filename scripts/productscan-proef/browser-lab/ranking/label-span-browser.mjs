import http from 'node:http';
import fs from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import headless from '@sparticuz/chromium';
import {panels,segments} from './label-span-cases.mjs';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('.',import.meta.url));
const dir=resolve(process.argv[2]??'model');
const allow=new Map([
 ...['config.json','tokenizer.json','tokenizer_config.json','special_tokens_map.json','onnx/model_quantized.onnx'].map(p=>['/model/'+p,resolve(dir,p)]),
 ['/transformers.min.js',resolve(root,'node_modules/@huggingface/transformers/dist/transformers.min.js')],
 ...['ort-wasm-simd-threaded.asyncify.mjs','ort-wasm-simd-threaded.asyncify.wasm'].map(f=>['/ort/'+f,resolve(root,'node_modules/onnxruntime-web/dist',f)])
]);
const texts=[...new Set(Object.values(panels).flatMap(gs=>gs.flatMap(g=>[...g.topics.map(x=>x[1]),...g.labels.flatMap(([label,,eligible])=>segments(label,eligible))])))];
const html=`<!doctype html><meta charset="utf-8"><button>Start proef</button><output></output><script type="module">
import {env,pipeline} from '/transformers.min.js';
env.allowRemoteModels=false;env.allowLocalModels=true;env.localModelPath='/';env.useBrowserCache=false;
env.backends.onnx.wasm.wasmPaths=location.origin+'/ort/';env.backends.onnx.wasm.numThreads=1;
document.querySelector('button').onclick=async()=>{
 const out=document.querySelector('output');
 try{
  const t=performance.now(),fn=await pipeline('feature-extraction','model',{device:'wasm',dtype:'q8',local_files_only:true});
  const loadMs=Math.round(performance.now()-t),start=performance.now(),vectors=[];
  for(const s of ${JSON.stringify(texts)})vectors.push((await fn(s,{pooling:'mean',normalize:true})).tolist()[0]);
  out.textContent=JSON.stringify({loadMs,inferenceMs:Math.round(performance.now()-start),vectors});
 }catch(e){out.textContent='fout:'+e.stack;}
};
</script>`;
const paths=[],unexpected=[];
const server=http.createServer((req,res)=>{
 if(req.method!=='GET'||req.headers['content-length']||req.headers['transfer-encoding'])return res.writeHead(405).end();
 if(req.url==='/')return res.writeHead(200,{'content-type':'text/html'}).end(html);
 const f=allow.get(req.url);
 if(!f||!fs.existsSync(f)){unexpected.push([req.method,req.url]);return res.writeHead(404).end();}
 paths.push(req.url);const type=f.endsWith('.wasm')?'application/wasm':/\.m?js$/.test(f)?'text/javascript':f.endsWith('.json')?'application/json':'application/octet-stream';
 res.writeHead(200,{'content-type':type,'cache-control':'no-store','content-length':fs.statSync(f).size});
 const stream=fs.createReadStream(f);res.on('close',()=>stream.destroy());stream.pipe(res);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({executablePath:await headless.executablePath(),args:headless.args});
 const page=await browser.newPage({serviceWorkers:'block'});
 await page.route('**/*',route=>{
  const r=route.request(),u=new URL(r.url());
  if(u.origin!==origin||u.search||r.method()!=='GET'||r.postData()||(u.pathname!=='/'&&!allow.has(u.pathname))){
   unexpected.push([u.hostname,u.pathname,r.method()]);return route.abort();
  }
  return route.continue();
 });
 await page.goto(origin);assert.equal(paths.filter(p=>p.startsWith('/model/')).length,0);
 await page.locator('button').click();
 await page.waitForFunction(()=>/^(\{|fout:)/.test(document.querySelector('output').textContent),null,{timeout:85000});
 const out=await page.locator('output').textContent();if(out.startsWith('fout:'))throw Error(out);
 const {vectors,loadMs,inferenceMs}=JSON.parse(out);
 assert.ok(vectors.length===texts.length&&vectors.every(v=>v.length===384&&v.every(Number.isFinite)));
 assert.deepEqual(unexpected,[]);
 const map=new Map(texts.map((s,i)=>[s,vectors[i]]));
 const dot=(x,y)=>map.get(x).reduce((a,r,i)=>a+r*map.get(y)[i],0);
 const rows=Object.fromEntries(Object.entries(panels).map(([k,groups])=>[k,groups.flatMap(g=>g.labels.map(([label,expected,eligible=true])=>{
   const spans=segments(label,eligible);
   return {family:g.family,label,expected,spans:spans.map(s=>({s,
     rules:g.topics.filter(t=>t[2].test(s)).map(t=>t[0]),
     similarity:g.topics.map(t=>[t[0],dot(s,t[1])]).sort((a,b)=>b[1]-a[1])
   }))};
 }))]));
 const rules=row=>[...new Set(row.spans.flatMap(span=>span.rules.length===1?span.rules:[]))].sort();
 const model=(row,min,gap)=>[...new Set(row.spans.flatMap(({similarity:[a,b]})=>
  a[1]>=min && a[1]-b[1]>=gap?[a[0]]:[]))].sort();
 const count=(arr,p)=>arr.reduce((s,r)=>{
   const actual=p(r);const desired=[...r.expected].sort();
   s.correctNonempty+=Number(desired.length>0&&JSON.stringify(actual)===JSON.stringify(desired));
   s.wrongEmissions+=actual.filter(a=>!desired.includes(a)).length;
   s.totalNonempty+=Number(desired.length>0);
   s.totalEmpty+=Number(desired.length===0);
   s.multiExact+=Number(desired.length>1&&JSON.stringify(actual)===JSON.stringify(desired));
   return s;
 },{correctNonempty:0,wrongEmissions:0,totalNonempty:0,totalEmpty:0,multiExact:0});
 const grid=[0.35,0.45,0.55,0.65,0.75].flatMap(min=>[0.04,0.08,0.12,0.18].map(gap=>{
   return {min,gap,...count(rows.calibration,r=>model(r,min,gap))};
 }));
 const fixed=grid.filter(x=>x.wrongEmissions===0)
  .sort((a,b)=>b.correctNonempty-a.correctNonempty||b.min-a.min||b.gap-a.gap)[0];
 console.log(JSON.stringify({version:browser.version(),loadMs,inferenceMs,texts:texts.length,requests:[...new Set(paths)],unexpected,
   calibration:fixed??null,holdout:{rules:count(rows.holdout,r=>rules(r)),
     model:fixed?count(rows.holdout,r=>model(r,fixed.min,fixed.gap)):null},rows}));

}finally{await browser?.close();server.closeAllConnections();server.close();}
