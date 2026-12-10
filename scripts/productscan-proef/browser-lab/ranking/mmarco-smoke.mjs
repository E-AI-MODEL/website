import http from 'node:http';
import fs from 'node:fs';
import {resolve,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import headless from '@sparticuz/chromium';
const root=fileURLToPath(new URL('.',import.meta.url));
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm'};
const server=http.createServer((req,res)=>{
  const path=resolve(root,'.'+new URL(req.url,'http://127.0.0.1').pathname);
  if(!path.startsWith(root)||!fs.existsSync(path)||!fs.statSync(path).isFile()) return res.writeHead(404).end();
  res.writeHead(200,{'content-type':types[extname(path)]??'application/octet-stream',
    'content-length':fs.statSync(path).size,'cross-origin-opener-policy':'same-origin','cross-origin-embedder-policy':'require-corp'});
  if(req.method==='HEAD') return res.end();
  const stream=fs.createReadStream(path);
  res.on('close',()=>stream.destroy());stream.pipe(res);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const blocks=[],missing=[];
let browser;
try {
  browser=await chromium.launch({executablePath:await headless.executablePath(),args:[...headless.args,'--disable-dev-shm-usage']});
  const context=await browser.newContext();
  await context.route('**/*',route=>{
    const req=route.request(),url=req.url();
    if(!url.startsWith(origin+'/')||!['GET','HEAD'].includes(req.method())||req.postData()) {
      blocks.push({method:req.method(),type:req.resourceType(),host:new URL(url).hostname});return route.abort();
    }
    return route.continue();
  });
  const page=await context.newPage();
  page.on('response', r=>{if(r.status()>=400) missing.push(new URL(r.url()).pathname);});
  await page.goto(origin+'/local-page.html');
  const result=await page.evaluate(async ()=>{
    const loadStart=performance.now();
    const {AutoTokenizer,AutoModelForSequenceClassification,env}=await import('/node_modules/@huggingface/transformers/dist/transformers.min.js');
    env.allowRemoteModels=false;
    env.allowLocalModels=true;
    env.localModelPath='/models/';
    env.useBrowserCache=false;
    env.backends.onnx.wasm.numThreads=1;
    env.backends.onnx.wasm.wasmPaths=location.origin+'/node_modules/onnxruntime-web/dist/';
    const [tok,model]=await Promise.all([
      AutoTokenizer.from_pretrained('mmarco',{local_files_only:true}),
      AutoModelForSequenceClassification.from_pretrained('mmarco',{local_files_only:true,dtype:'int8',device:'wasm'}),
    ]);
    const load=performance.now()-loadStart;
    const label='De houder is gemaakt van roestvrij staal. Laat na afloop volledig afkoelen.';
    const qs=['Van welk materiaal is de houder?','Hoe lang is de stroomkabel?'];
    const start=performance.now();
    const inputs=tok(qs,{text_pair:[label,label],padding:true,truncation:true,max_length:128});
    const {logits}=await model(inputs);
    return {logits:logits.tolist(),loadMs:Math.round(load),inferMs:Math.round(performance.now()-start)};
  });
  console.log(JSON.stringify({browser:browser.version(),result,blocks,missing}));
} finally {
  if(blocks.length||missing.length) console.error(JSON.stringify({blocks,missing}));
  await browser?.close();server.closeAllConnections();server.close();
}
