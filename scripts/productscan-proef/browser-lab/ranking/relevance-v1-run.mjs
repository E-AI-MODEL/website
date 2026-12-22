import http from 'node:http';
import fs from 'node:fs';
import {resolve,extname} from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import headless from '@sparticuz/chromium';
const root=fileURLToPath(new URL('.',import.meta.url));
const freeze = "c79ec11b529e2af08daaf336be6628859abb1ff31613c5fb48547588a7464c9e";
const bytes=fs.readFileSync(resolve(root,'relevance-v1.json'));
if(createHash('sha256').update(bytes).digest('hex')!==freeze) throw Error('Vaste proefset is gewijzigd');
const panel=JSON.parse(bytes);
// A goal only enters the ranker after the user chose that route explicitly.
// Empty, general or mixed goal examples remain on the default route in this proof.
const samples=panel.cases.slice(0,12).flatMap(([id,options,label])=>[options,options.slice().reverse()].map((order,layout)=>({
  id,layout,label,questions:order.map(id=>panel.questions[id]),order
})));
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
  const result=await page.evaluate(async samples=>{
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
    const raw=[];
    for(const {id,layout,label,questions} of samples){
      const start=performance.now();
      const inputs=tok(questions,{text_pair:questions.map(()=>label),padding:true,truncation:true,max_length:128});
      const {logits}=await model(inputs);
      raw.push({id,layout,scores:logits.tolist().map(x=>x[0]),inferMs:Math.round(performance.now()-start)});
    }
    return {raw,loadMs:Math.round(load)};
  }, samples);
  if(blocks.length||missing.length)throw Error('Runtimeprobe: onverwacht netwerk- of bestandsverzoek');
  const scored=result.raw.map(({id,layout,scores,inferMs})=>{
    const row=samples.find(r=>r.id===id&&r.layout===layout);
    const expected=panel.cases.find(c=>c[0]===id)[3];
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
    pinnedDefault:scored.filter(r=>panel.cases.find(c=>c[0]===r.id)[1][0]===r.expected).length,
    both:panel.cases.slice(0,12).filter(([id])=>scored.filter(r=>r.id===id&&r.chosen===r.expected).length===2).length,
    consistent,medianWarmMs:scored.map(r=>r.inferMs).sort((a,b)=>a-b)[Math.floor(scored.length/2)],
    generalGoalsNotRun:panel.cases.length-12,total:scored.length};
  const artifact={freeze,browser:browser.version(),loadMs:result.loadMs,metrics,scored,blocks,missing};
  fs.writeFileSync(resolve(root,'relevance-v1-result.json'),JSON.stringify(artifact,null,2)+'\n',{flag:'wx'});
  console.log(JSON.stringify({freeze,browser:artifact.browser,loadMs:artifact.loadMs,metrics}));

} finally {
  if(blocks.length||missing.length) console.error(JSON.stringify({blocks,missing}));
  await browser?.close();server.closeAllConnections();server.close();
}
