import http from 'node:http';
import fs from 'node:fs';
import {resolve,dirname,join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import headless from '@sparticuz/chromium';

const root=dirname(fileURLToPath(import.meta.url));
const model=resolve(process.argv[2]??resolve(root,'model.gguf'));
const version='116f76234503685a98f572982177b11d44ec8ff1';
const digest='12bf0fff8815d5f73a3c9b586bd8fee8e7b248c935de70dec367679873d0f29d';
const hash=createHash('sha256');
for await(const chunk of fs.createReadStream(model))hash.update(chunk);
assert.equal(hash.digest('hex'),digest);
assert.equal(fs.statSync(model).size,806058496);
const modelPath='/model/'+version+'.gguf', wasm='/wllama.wasm';
const requests=[],unexpected=[];
const files=new Map([
 [modelPath,[model,'application/octet-stream']],
 ['/wllama.js',[resolve(root,'node_modules/@wllama/wllama/esm/index.js'),'text/javascript']],
 [wasm,[resolve(root,'node_modules/@wllama/wllama/esm/wasm/wllama.wasm'),'application/wasm']],
 ['/evidence-case.mjs',[resolve(root,'evidence-case.mjs'),'text/javascript']]
]);
const markup=`<!doctype html><meta charset=utf-8><title>Etiketbewijs</title>
<button id="load">Laad 806 MB proefmodel</button><button id="run">Meet bewijsselectie</button>
<output id="result">uit</output>
<script type="module">
import {Wllama} from '/wllama.js';
import {cases,systemPrompt,parseEvidence,fixedEvidence} from '/evidence-case.mjs';
const m=new Wllama({default:'${wasm}'}), out=document.querySelector('#result');
document.querySelector('#load').onclick=async()=>{
  try{
    await m.loadModelFromUrl(location.origin+'${modelPath}',{n_threads:1,n_ctx:512,n_batch:128,n_gpu_layers:0,seed:42});
    out.textContent='gereed';
  }catch(e){out.textContent='mislukt: '+String(e?.message).slice(0,200);}
};
document.querySelector('#run').onclick=async()=>{
  try{
    const rows=[];
    for(const {id,lines,kind,line} of cases) {
      const t=performance.now();
      const completion=await m.createChatCompletion({
        messages:[{role:'user',content:systemPrompt+'\\nETIKET:\\n'+lines.join('\\n')}],
        max_tokens:40,temperature:0,stream:false
      });
      const raw=completion.choices[0].message.content;
      rows.push({id,expected:{kind,line},fixed:fixedEvidence(lines),chosen:parseEvidence(raw,lines),raw,ms:Math.round(performance.now()-t)});
    }
    out.textContent=JSON.stringify(rows);
  }catch(e){out.textContent='mislukt: '+String(e?.message).slice(0,200);}
};
</script>`;
const server=http.createServer((req,res)=>{
 if(!['GET','HEAD'].includes(req.method)||req.headers['content-length']||req.headers['transfer-encoding'])return res.writeHead(405).end();
 const headers={'cache-control':'no-store','referrer-policy':'no-referrer'};
 if(req.url==='/')return res.writeHead(200,{...headers,'content-type':'text/html'}).end(markup);
 const asset=files.get(req.url);
 if(!asset)return res.writeHead(404).end();
 const [path,type]=asset, size=fs.statSync(path).size;
 requests.push({path:req.url,method:req.method});
 res.writeHead(200,{...headers,'content-type':type,'content-length':size});
 if(req.method==='HEAD')return res.end();
 const stream=fs.createReadStream(path);
 res.on('close',()=>stream.destroy());stream.pipe(res);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const profile=fs.mkdtempSync(join(process.argv[3]??tmpdir(),'productscan-evidence-'));
let context;
try{
 context=await chromium.launchPersistentContext(profile,{executablePath:await headless.executablePath(),args:headless.args,serviceWorkers:'block'});
 await context.route('**/*',route=>{
   const req=route.request(),u=new URL(req.url());
   if(u.protocol==='blob:'&&u.origin===origin&&req.method()==='GET'&&!req.postData())return route.continue();
   if(u.origin!==origin||!(u.pathname==='/'||files.has(u.pathname))||u.search||!['GET','HEAD'].includes(req.method())||req.postData()){
     unexpected.push([u.pathname,req.method()]);return route.abort();
   }
   return route.continue();
 });
 const page=await context.newPage(),out=page.locator('#result');
 page.on('pageerror',err=>unexpected.push(String(err)));
 const ggufGets=()=>requests.filter(r=>r.path===modelPath&&r.method==='GET').length;
 await page.goto(origin);
 await page.locator('#load').waitFor();
 assert.equal(ggufGets(),0);
 const start=performance.now();
 await page.locator('#load').click();
 await page.waitForFunction(()=>/^(gereed|mislukt)/.test(document.querySelector('#result').textContent),{}, {timeout:120000});
 assert.equal(await out.textContent(),'gereed');
 const ready=Math.round(performance.now()-start);
 assert.equal(ggufGets(),1);
 await page.locator('#run').click();
 await page.waitForFunction(()=>/^(\[|mislukt)/.test(document.querySelector('#result').textContent),{}, {timeout:240000});
 const rows=JSON.parse(await out.textContent());
 assert.equal(rows.length,12);
 const equal=(a,b)=>a?.kind===b.kind&&a?.line===b.line;
 const count=k=>rows.filter(r=>equal(r[k],r.expected)).length;
 const neutral=rows.filter(r=>r.expected.kind===null);
 assert.deepEqual(unexpected,[]);
 console.log(JSON.stringify({version,browser:await page.evaluate(()=>navigator.userAgent),ready,ggufGets:ggufGets(),fixed:count('fixed'),model:count('chosen'),
   neutral:neutral.filter(r=>equal(r.chosen,r.expected)).length,rows,requests,unexpected}));
}finally{await context?.close();server.closeAllConnections();server.close();fs.rmSync(profile,{recursive:true,force:true});}
