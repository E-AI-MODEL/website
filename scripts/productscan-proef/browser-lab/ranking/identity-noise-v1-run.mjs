import http from 'node:http';
import {evaluate,tune,fuzzy} from './identity-score.mjs';
import fs from 'node:fs';
import {resolve,extname} from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import headless from '@sparticuz/chromium';
const root=fileURLToPath(new URL('.',import.meta.url));
const freeze = "49bcb05484d9ae4edf3e730e8d2dce4c8f04610ad23b1c1660bee241cdedee25";
const bytes=fs.readFileSync(resolve(root,'identity-noise-v1.json'));
if(createHash('sha256').update(bytes).digest('hex')!==freeze) throw Error('Vaste proefset is gewijzigd');
const panel=JSON.parse(bytes);
const split=process.argv[2];
if(!['calibration','holdout'].includes(split))throw Error('Gebruik calibration of holdout');
const samples=panel[split].flatMap(([id,family,label,expected])=>{
  const order=Object.keys(panel.groups[family]);
  return [order,order.slice().reverse()].map((order,layout)=>({id,layout,label,expected,order,
    questions:order.map(id=>panel.groups[family][id])}));
});
const options=new Map(samples.map(s=>[s.id+':'+s.layout,s]));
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
  const control=samples.map(({id,layout,label,questions})=>({id,layout,scores:questions.map(q=>fuzzy(label,q))}));
  const threshold=split==='calibration'
   ?{model:tune(result.raw,options).threshold,control:tune(control,options).threshold}
   :JSON.parse(fs.readFileSync(resolve(root,'identity-noise-v1-calibration.json'))).threshold;
  if(split==='holdout'){
    const c=JSON.parse(fs.readFileSync(resolve(root,'identity-noise-v1-calibration.json')));
    if(c.freeze!==freeze||c.split!=='calibration')throw Error('Kalibratie wijkt af');
  }
  const metrics={model:evaluate(result.raw,threshold.model,options),control:evaluate(control,threshold.control,options)};
  const artifact={freeze,split,browser:browser.version(),loadMs:result.loadMs,threshold,metrics,raw:result.raw,control,blocks,missing};
  fs.writeFileSync(resolve(root,'identity-noise-v1-'+split+'.json'),JSON.stringify(artifact,null,2)+'\n',{flag:'wx'});
  const summarize=({scored,...r})=>r;
  console.log(JSON.stringify({freeze,split,threshold,loadMs:artifact.loadMs,model:summarize(metrics.model),control:summarize(metrics.control),
    warmMedian:result.raw.map(r=>r.inferMs).sort((a,b)=>a-b)[Math.floor(result.raw.length/2)]}));

} finally {
  if(blocks.length||missing.length) console.error(JSON.stringify({blocks,missing}));
  await browser?.close();server.closeAllConnections();server.close();
}
