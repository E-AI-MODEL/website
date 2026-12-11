import http from 'node:http';
import fs from 'node:fs';
import {resolve,extname} from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import headless from '@sparticuz/chromium';
const root=fileURLToPath(new URL('.',import.meta.url));
const freeze = "0125b8a72701d64111cbd6eccdf4a75a06ede9754d30b426d80a0bf955c4bb1c";
const bytes=fs.readFileSync(resolve(root,'scan-priority-v1.json'));
if(createHash('sha256').update(bytes).digest('hex')!==freeze) throw Error('Vaste proefset is gewijzigd');
const panel=JSON.parse(bytes);
// Model sees pre-approved product facts, no user goal or free text.
const samples=panel.cases.slice(0,12).flatMap(([id,_family,options,label])=>[options,options.slice().reverse()].map((order,layout)=>({
  id,layout,label,questions:order.map(id=>panel.questions[id]),order
})));
const allowed=new Set(['/local-page.html', '/node_modules/@huggingface/transformers/dist/transformers.min.js', '/models/gte/config.json','/models/gte/tokenizer.json','/models/gte/tokenizer_config.json','/models/gte/special_tokens_map.json','/models/gte/onnx/model_int8.onnx']);
allowed.add('/node_modules/onnxruntime-web/dist/ort.wasm.min.mjs');
const runtime=/^\/node_modules\/onnxruntime-web\/dist\/ort-wasm[a-zA-Z0-9._-]+\.(?:mjs|wasm)$/;
const permitted=path=>allowed.has(path)||runtime.test(path);
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm'};
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1');
 if(url.search||!permitted(url.pathname)||!['GET','HEAD'].includes(req.method)||req.headers['content-length']||req.headers['transfer-encoding'])return res.writeHead(404).end();
 const path=resolve(root,'.'+url.pathname);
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
    if(!url.startsWith(origin+'/')||new URL(url).search||!permitted(new URL(url).pathname)||!['GET','HEAD'].includes(req.method())||req.postData()) {
      blocks.push({method:req.method(),type:req.resourceType(),host:new URL(url).hostname});return route.abort();
    }
    return route.continue();
  });
  const page=await context.newPage();
  page.on('response', r=>{if(r.status()>=400) missing.push(new URL(r.url()).pathname);});
  await page.goto(origin+'/local-page.html');
  const result=await page.evaluate(async samples=>{
    const loadStart=performance.now();
    const {AutoTokenizer,env}=await import('/node_modules/@huggingface/transformers/dist/transformers.min.js');
    env.allowRemoteModels=false;
    env.allowLocalModels=true;
    env.localModelPath='/models/';
    env.useBrowserCache=false;
    env.backends.onnx.wasm.numThreads=1;
    env.backends.onnx.wasm.wasmPaths=location.origin+'/node_modules/onnxruntime-web/dist/';
    const ort=await import('/node_modules/onnxruntime-web/dist/ort.wasm.min.mjs');
    ort.env.wasm.numThreads=1;
    ort.env.wasm.wasmPaths=location.origin+'/node_modules/onnxruntime-web/dist/';
    const [tok,model]=await Promise.all([
      AutoTokenizer.from_pretrained('gte',{local_files_only:true}),
      ort.InferenceSession.create('/models/gte/onnx/model_int8.onnx',{executionProviders:['wasm']}),
    ]);
    const load=performance.now()-loadStart;
    const raw=[];
    for(const {id,layout,label,questions} of samples){
      const start=performance.now();
      const inputs=tok(questions,{text_pair:questions.map(()=>label),return_token_type_ids:true,padding:true,truncation:true,max_length:128});
      const feed=Object.fromEntries(model.inputNames.map(name=>{
        const i=inputs[name];if(!i)throw Error('Geen input: '+name);
        return [name,new ort.Tensor(i.type,i.data,i.dims)];
      }));
      const out=await model.run(feed);
      const logits=out.logits??out[model.outputNames[0]];
      raw.push({id,layout,scores:Array.from(logits.data),inferMs:Math.round(performance.now()-start)});
    }
    return {raw,loadMs:Math.round(load)};
  }, samples);
  if(blocks.length||missing.length)throw Error('Runtimeprobe: onverwacht netwerk- of bestandsverzoek');
  const scored=result.raw.map(({id,layout,scores,inferMs})=>{
    const row=samples.find(r=>r.id===id&&r.layout===layout);
    const expected=panel.cases.find(c=>c[0]===id)[4];
    if(scores.length!==row.order.length||scores.some(x=>!Number.isFinite(x))) throw Error('Ongeldige scores');
    const chosen=row.order[scores.indexOf(Math.max(...scores))];
    return {id,layout,expected,chosen,fixed:row.order[0],inferMs,scores};
  });
  const consistent=panel.cases.slice(0,12).filter(([id])=>{
    const pair=scored.filter(x=>x.id===id);
    return pair.length===2&&pair[0].chosen===pair[1].chosen;
  }).length;
  const metrics={model:scored.filter(r=>r.chosen===r.expected).length,
    fixed:scored.filter(r=>r.fixed===r.expected).length,
    pinnedDefault:scored.filter(r=>panel.cases.find(c=>c[0]===r.id)[2][0]===r.expected).length,
    both:panel.cases.slice(0,12).filter(([id])=>scored.filter(r=>r.id===id&&r.chosen===r.expected).length===2).length,
    consistent,medianWarmMs:scored.map(r=>r.inferMs).sort((a,b)=>a-b)[Math.floor(scored.length/2)],
    total:scored.length};
  const artifact={freeze,browser:browser.version(),loadMs:result.loadMs,metrics,scored,blocks,missing};
  fs.writeFileSync(resolve(root,'gte-priority-v1-result.json'),JSON.stringify(artifact,null,2)+'\n',{flag:'wx'});
  console.log(JSON.stringify({freeze,browser:artifact.browser,loadMs:artifact.loadMs,metrics}));

} finally {
  if(blocks.length||missing.length) console.error(JSON.stringify({blocks,missing}));
  await browser?.close();server.closeAllConnections();server.close();
}
