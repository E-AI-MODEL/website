import http from 'node:http';
import fs from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import headless from '@sparticuz/chromium';
import {groups} from './span-qa-cases.mjs';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('.',import.meta.url));
const dir=resolve(process.argv[2]??'model');
const allow=new Map([
 ...['config.json','tokenizer.json','tokenizer_config.json','special_tokens_map.json','onnx/model_quantized.onnx'].map(p=>['/model/'+p,resolve(dir,p)]),
 ['/transformers.min.js',resolve(root,'node_modules/@huggingface/transformers/dist/transformers.min.js')],
 ...['ort-wasm-simd-threaded.asyncify.mjs','ort-wasm-simd-threaded.asyncify.wasm'].map(f=>['/ort/'+f,resolve(root,'node_modules/onnxruntime-web/dist',f)])
]);
const cases=Object.values(groups).flat().map(x=>[x[1],x[2]]);
const html=`<!doctype html><meta charset="utf-8"><button>Start proef</button><output></output><script type="module">
import {env,pipeline} from '/transformers.min.js';
env.allowRemoteModels=false;env.allowLocalModels=true;env.localModelPath='/';env.useBrowserCache=false;
env.backends.onnx.wasm.wasmPaths=location.origin+'/ort/';env.backends.onnx.wasm.numThreads=1;
document.querySelector('button').onclick=async()=>{
 const out=document.querySelector('output');
 try{
  const t=performance.now(),fn=await pipeline('question-answering','model',{device:'wasm',dtype:'q8',local_files_only:true});
  const loadMs=Math.round(performance.now()-t),start=performance.now(),results=[];
  for(const [question,context] of ${JSON.stringify(cases)}){
   const inputs=fn.tokenizer(question,{text_pair:context});
   const ids=inputs.input_ids.tolist()[0].map(Number),sep=fn.tokenizer.sep_token_id;
   const first=ids.indexOf(sep);
   if(first<0||ids[first+1]!==sep) throw Error('Onverwacht XLM-R-paarformaat');
   const end=ids.indexOf(sep,first+2);
   if(end!==ids.length-1) throw Error('Onverwacht einde van context');
   const {start_logits,end_logits}=await fn.model(inputs);
   const l=start_logits.tolist()[0],r=end_logits.tolist()[0];
   let best={score:-Infinity,answer:''};
   for(let i=first+2;i<end;i++) for(let j=i;j<end&&j<i+16;j++){
     const score=l[i]+r[j];
     if(score>best.score) best={score,answer:fn.tokenizer.decode(ids.slice(i,j+1),{skip_special_tokens:true})};
   }
   results.push({passage:best.answer,gap:best.score-l[0]-r[0]});
  }
  out.textContent=JSON.stringify({loadMs,inferenceMs:Math.round(performance.now()-start),results});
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
 const {results,loadMs,inferenceMs}=JSON.parse(out);
 assert.equal(results.length,cases.length);assert.deepEqual(unexpected,[]);
 const norm=s=>s.toLowerCase().replace(/\s+/g,' ').trim();
 let idx=0;
 const rows=Object.fromEntries(Object.entries(groups).map(([k,arr])=>[k,arr.map(([family,q,context,want,pattern])=>{
  const r=results[idx++];return {family,q,context,want,rule:context.match(pattern)?.[0]??null,...r,
   literal:!!r.passage&&norm(context).includes(norm(r.passage))&&Number.isFinite(r.gap)};
 })]));
 const choose=(r,threshold)=>r.literal&&r.gap>=threshold?r.passage:null;
 const score=(arr,get)=>arr.reduce((s,r)=>{
  const got=get(r);const pass=got!==null;
  if(r.want!==null){s.positive++;s.correct+=Number(pass&&norm(got)===norm(r.want));s.wrong+=Number(pass&&norm(got)!==norm(r.want));}
  else {s.negative++;s.false+=Number(pass);}
  return s;},{positive:0,negative:0,correct:0,wrong:0,false:0});
 const calibration=[0,1,2,4,6,8,10,12].map(threshold=>({threshold,...score(rows.calibration,r=>choose(r,threshold))}))
  .filter(x=>x.false===0&&x.wrong===0).sort((a,b)=>b.correct-a.correct||b.threshold-a.threshold)[0]??null;
 console.log(JSON.stringify({version:browser.version(),loadMs,inferenceMs,requests:[...new Set(paths)],unexpected,
   calibration,holdout:{rules:score(rows.holdout,r=>r.rule),model:calibration?score(rows.holdout,r=>choose(r,calibration.threshold)):null},rows}));

}finally{await browser?.close();server.closeAllConnections();server.close();}
