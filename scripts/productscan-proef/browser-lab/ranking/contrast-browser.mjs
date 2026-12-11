import http from 'node:http';
import fs from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import headless from '@sparticuz/chromium';
import {topics,holdout,minMargin,minSimilarity} from './contrast-cases.mjs';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('.',import.meta.url));
const dir=resolve(process.argv[2]??'model');
const allow=new Map([
 ...['config.json','tokenizer.json','tokenizer_config.json','special_tokens_map.json','onnx/model_quantized.onnx'].map(p=>['/model/'+p,resolve(dir,p)]),
 ['/transformers.min.js',resolve(root,'node_modules/@huggingface/transformers/dist/transformers.min.js')],
 ...['ort-wasm-simd-threaded.asyncify.mjs','ort-wasm-simd-threaded.asyncify.wasm'].map(f=>['/ort/'+f,resolve(root,'node_modules/onnxruntime-web/dist',f)])
]);
const texts=[...new Set([...Object.values(topics).flatMap(t=>[...t.positive,...t.negative]),...holdout.map(r=>r[2])])];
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
 const results=holdout.map(([a,b,label,expected])=>{
  function choice(ids,contrast){
   const scores=ids.map(id=>{
    const t=topics[id];
    const yes=Math.max(...t.positive.map(s=>dot(label,s)));
    const no=Math.max(...t.negative.map(s=>dot(label,s)));
    return {id,yes,no,rank:contrast?yes-no:yes};
   }).sort((a,b)=>b.rank-a.rank);
   const [first,second]=scores;
   const answer=first.yes>=minSimilarity && first.rank-second.rank>=minMargin && (!contrast||first.rank>=minMargin)?first.id:null;
   return {answer,scores};
  }
  const keywords=[a,b].filter(id=>topics[id].rule.test(label));
  return {label,expected,rule:keywords.length===1?keywords[0]:null,
    unpaired:choice([a,b],false),unpairedReverse:choice([b,a],false),
    paired:choice([a,b],true),pairedReverse:choice([b,a],true)};
 });
 function count(p,r){return {positive:results.filter(x=>x.expected!==null&&p(x)===x.expected).length,
  falseSelection:results.filter(x=>x.expected===null&&p(x)!==null).length,
  wrongPositive:results.filter(x=>x.expected!==null&&p(x)!==null&&p(x)!==x.expected).length,
  orderChanges:results.filter(x=>p(x)!==r(x)).length};}
 console.log(JSON.stringify({version:browser.version(),loadMs,inferenceMs,texts:texts.length,requests:[...new Set(paths)],unexpected,
   scores:{rule:count(x=>x.rule,x=>x.rule),unpaired:count(x=>x.unpaired.answer,x=>x.unpairedReverse.answer),
     paired:count(x=>x.paired.answer,x=>x.pairedReverse.answer)},results}));
}finally{await browser?.close();server.closeAllConnections();server.close();}
