import http from 'node:http';
import fs from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import headless from '@sparticuz/chromium';

const root=fileURLToPath(new URL('.',import.meta.url));
const dir=process.argv[2];if(!dir)throw Error('Gebruik: node beeld-vraagproef.mjs MODELMAP');
const dtype={embed_tokens:'q4',decoder_model_merged:'q4',vision_encoder:'int8'};
const cases=[
 ['inhoud','Fictief Appelsap','240 ml','hoeveelheid'],
 ['bruis','Fictief Druivensap','met koolzuur','bruis'],
 ['bewaren','Fictief Sinaasappelsap','koelkast na openen','bewaren'],
 ['smaak','Fictief Appelsap','fruitig aroma','smaak'],
 ['geen-bruis','Fictief Appelsap','geen koolzuur','exclude'],
 ['niet-bruisend','Fictief Druivensap','niet bruisend','exclude'],
 ['alcohol','Fictief Sinaasappelsap','alcohol · 240 ml','exclude'],
 ['onduidelijk','Fictief Appelsap','of Druivensap · 240 ml','exclude']
];
const scenes=['scherp','klein'];
const assets=new Map([
 ...['config','generation_config','preprocessor_config','processor_config','tokenizer','tokenizer_config'].map(n=>n+'.json')
 .concat(Object.entries(dtype).map(([k,d])=>'onnx/'+k+'_'+d+'.onnx')).map(f=>['/model/'+f,resolve(dir,f)]),
 ['/transformers.min.js',resolve(root,'node_modules/@huggingface/transformers/dist/transformers.min.js')],
 ...['ort-wasm-simd-threaded.asyncify.mjs','ort-wasm-simd-threaded.asyncify.wasm'].map(f=>['/ort/'+f,resolve(root,'node_modules/onnxruntime-web/dist',f)])
]);
const markup=`<!doctype html><meta charset=utf-8><title>Lezen met beeldmodel</title>
<button id="load">Download model</button><button id="run">Lees de afbeeldingen</button><output id="result">uit</output>
<script type="module">
import {env,AutoProcessor,AutoModelForImageTextToText,RawImage} from '/transformers.min.js';
env.allowRemoteModels=false;env.allowLocalModels=true;env.localModelPath='/';
env.useBrowserCache=false;env.backends.onnx.wasm.wasmPaths=location.origin+'/ort/';
env.backends.onnx.wasm.numThreads=1;
let processor,model;
const out=document.querySelector('#result');
document.querySelector('#load').onclick=async()=>{
 try {
   const t=performance.now();
   processor=await AutoProcessor.from_pretrained('model',{local_files_only:true});
   model=await AutoModelForImageTextToText.from_pretrained('model',{device:'wasm',dtype:${JSON.stringify(dtype)},local_files_only:true});
   out.textContent='gereed:'+Math.round(performance.now()-t);
 }catch(e){out.textContent='fout:'+e.stack;}
};
const picture=(name,detail,scene)=>{
 const c=document.createElement('canvas');c.width=760;c.height=340;
 const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,760,340);x.fillStyle='#141414';
 if(scene==='schuin'){x.translate(28,-30);x.rotate(.12);}
 x.font='bold 54px sans-serif';x.fillText(name,52,124);
 x.font=(scene==='klein'?'11':'38')+'px sans-serif';x.fillText(detail,54,208);
 if(scene==='glans'||scene==='afsnijding'){
  // De eerste term van de tweede regel valt bij de harde afsnijding weg.
  const w=x.measureText(detail.split(/\\s+/)[0]+' ').width;
  x.fillStyle=scene==='glans'?'rgba(255,255,255,0.96)':'#fff';x.fillRect(51,171,w+3,44);
 }
 return c;
};
document.querySelector('#run').onclick=async()=>{
 try{
  const result=[];
  const prompt=processor.tokenizer.apply_chat_template([{role:'user',content:[{type:'image'},{type:'text',
    text:'Read the product label. Copy both lines exactly, in Dutch, without adding words. If a line cannot be read, use ?. Do not explain.'}]}],{add_generation_prompt:true,tokenize:false});
  for(const [id,name,detail,expected] of ${JSON.stringify(cases)}){
   for(const scene of ${JSON.stringify(scenes)}){
    const t=performance.now();
    const input=await processor(prompt,[RawImage.fromCanvas(picture(name,detail,scene))],{do_image_splitting:false});
    const generated=await model.generate({...input,max_new_tokens:32,do_sample:false});
    const ids=generated.tolist().map(row=>row.slice(Number(input.input_ids.dims.at(-1))));
    const [transcript]=processor.tokenizer.batch_decode(ids,{skip_special_tokens:true});
    result.push({id,name,detail,expected,scene,transcript:transcript.trim(),ms:Math.round(performance.now()-t)});
    out.dataset.count=result.length;
    console.info('case:'+id+':'+scene+':'+result.at(-1).ms);
   }
  }
  out.textContent=JSON.stringify(result);
 }catch(e){out.textContent='fout:'+e.stack;}
};
</script>`;
const paths=[],unexpected=[];
const server=http.createServer((req,res)=>{
 if(req.method!=='GET'||req.headers['content-length']||req.headers['transfer-encoding'])return res.writeHead(405).end();
 if(req.url==='/')return res.writeHead(200,{'content-type':'text/html'}).end(markup);
 const f=assets.get(req.url);
 if(!f||!fs.existsSync(f)){unexpected.push([req.method,req.url]);return res.writeHead(404).end();}
 paths.push(req.url);
 const type=f.endsWith('.wasm')?'application/wasm':/\.m?js$/.test(f)?'text/javascript':f.endsWith('.json')?'application/json':'application/octet-stream';
 res.writeHead(200,{'content-type':type,'cache-control':'no-store','content-length':fs.statSync(f).size});
 const stream=fs.createReadStream(f);res.on('close',()=>stream.destroy());stream.pipe(res);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({executablePath:await headless.executablePath(),args:headless.args});
 const context=await browser.newContext({serviceWorkers:'block'});
 await context.route('**/*',route=>{
  const r=route.request(),u=new URL(r.url());
  if(u.origin!==origin||u.search||r.method()!=='GET'||r.postData()||(u.pathname!=='/'&&!assets.has(u.pathname))){
   unexpected.push([u.hostname,u.pathname,r.method()]);return route.abort();
  }
  return route.continue();
 });
 const page=await context.newPage(),out=page.locator('#result');
 page.on('pageerror',e=>unexpected.push(e.message));
 page.on('console',m=>{if(m.text().startsWith('case:'))console.error(m.text());});
 await page.goto(origin);
 assert.equal(paths.some(p=>p.startsWith('/model/')),false);
 await page.locator('#load').click();
 await page.waitForFunction(()=>/^(gereed|fout):/.test(document.querySelector('#result').textContent),null,{timeout:90000});
 const launch=await out.textContent();console.error(launch);if(!launch.startsWith('gereed:'))throw Error(launch+' '+JSON.stringify(unexpected));
 await page.evaluate(()=>{setTimeout(()=>document.querySelector('#run').click(),0);});
 await page.waitForFunction(()=>/^(\[|fout:)/.test(document.querySelector('#result').textContent),null,{timeout:480000});
 const txt=await out.textContent();
 if(!txt.startsWith('['))throw Error(txt);
 const result=JSON.parse(txt);
 assert.equal(result.length,cases.length*scenes.length);
 assert.deepEqual(unexpected,[]);
 console.log(JSON.stringify({version:browser.version(),launch,paths:[...new Set(paths)],unexpected,result}));
}finally{await browser?.close();server.closeAllConnections();server.close();}
