import http from 'node:http';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import headless from '@sparticuz/chromium';
import {layouts,prompt,score,grammarFor} from './ranking.mjs';
const model=process.argv[2];
const mode=process.argv[3]??'free';
if(!['free','bounded'].includes(mode)) throw new Error('Gebruik free of bounded');
if(!['minicpm5','granite-NL'].includes(model)) throw new Error('Gebruik minicpm5 of granite-NL');
const root=fileURLToPath(new URL('.',import.meta.url));
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm'};
const server=http.createServer((req,res)=>{
  const path=resolve(root,'.'+new URL(req.url,'http://127.0.0.1').pathname);
  if(!path.startsWith(root)||!fs.existsSync(path)||!fs.statSync(path).isFile()) return res.writeHead(404).end();
  const length=fs.statSync(path).size;
  let start=0,end=length-1,status=200;
  const range=req.headers.range;
  if(range){
    const m=/^bytes=(\d+)-(\d*)$/.exec(range);
    if(!m) return res.writeHead(416,{'content-range':'bytes */'+length}).end();
    start=Number(m[1]); end=m[2]?Math.min(Number(m[2]),length-1):length-1;
    if(start>end) return res.writeHead(416,{'content-range':'bytes */'+length}).end();
    status=206;res.setHeader('content-range','bytes '+start+'-'+end+'/'+length);
  }
  res.writeHead(status,{'content-type':types[extname(path)]??'application/octet-stream','accept-ranges':'bytes','content-length':end-start+1,
    'cross-origin-opener-policy':'same-origin','cross-origin-embedder-policy':'require-corp'});
  if(req.method==='HEAD') return res.end();
  const stream=fs.createReadStream(path,{start,end});
  res.on('close',()=>stream.destroy());stream.pipe(res);
});
const external=[], mutating=[];
const panelText=fs.readFileSync(resolve(root,'panel.json'));
const panel=JSON.parse(panelText);
const digest=createHash('sha256');
for(const filename of ['panel.json','ranking.mjs','local-worker.mjs','local-run.mjs','package-lock.json'])
  digest.update(createHash('sha256').update(fs.readFileSync(resolve(root,filename))).digest());
digest.update(model+' '+mode);
for await (const chunk of fs.createReadStream(resolve(root,'models',model+'.gguf'))) digest.update(chunk);
let checkpoint={fingerprint:digest.digest('hex'), records:[], segments:0, externalRequestsBlocked:0, bodyOrMutatingRequestsBlocked:0};
const checkpointPath=resolve(root,'checkpoint-'+mode+'-'+model+'.json');
const expected=panel.cases.flatMap(c=>layouts(c.options).map((options,layout)=>({c,options,layout})));
if(process.argv[4]==='--resume'){
  if (fs.existsSync(checkpointPath)) {
    const saved=JSON.parse(fs.readFileSync(checkpointPath));
    if(saved.fingerprint!==checkpoint.fingerprint || !Array.isArray(saved.records) ||
       saved.records.length>expected.length || saved.records.some((r,i)=>r.id!==expected[i].c.id || r.layout!==expected[i].layout))
      throw new Error('Controlepunt hoort niet bij deze proef');
    checkpoint=saved;
  }
}
function persist() {
  const temp=checkpointPath+'.tmp';
  fs.writeFileSync(temp, JSON.stringify(checkpoint));
  fs.renameSync(temp,checkpointPath);
}
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
let context;
try {
  context=await chromium.launchPersistentContext(resolve(root,'profile-'+(mode==='bounded'?'constrained-':'')+model),{executablePath:await headless.executablePath(),args:[...headless.args,'--disable-dev-shm-usage']});
  await context.route('**/*',r=>{
    const req=r.request(),url=req.url();
    if(!url.startsWith(origin+'/')) {external.push({type:req.resourceType()});checkpoint.externalRequestsBlocked++;persist();return r.abort();}
    if(req.postData()||!['GET','HEAD'].includes(req.method())){mutating.push(req.method());checkpoint.bodyOrMutatingRequestsBlocked++;persist();return r.abort();}
    return r.continue();
  });
  const page=context.pages()[0]??await context.newPage();
  await page.goto(origin+'/local-page.html');
  await page.evaluate(()=>window.rankingWorker=new Worker('/local-worker.mjs',{type:'module'}));
  const records=checkpoint.records;
  if(records.length<expected.length) {
    checkpoint.segments++;
    persist();
    for(const {c,layout,options} of expected.slice(records.length)) {
      const out=await page.evaluate(input=>new Promise((resolve,reject)=>{
        const timeout=setTimeout(()=>reject(Error('Modeltimeout')),150000);
        rankingWorker.onmessage=e=>{clearTimeout(timeout);resolve(e.data);};
        rankingWorker.onerror=e=>{clearTimeout(timeout);reject(Error(e.message));};
        rankingWorker.postMessage(input);
      }),{route:model,...prompt(c.label,options,panel.questions),...(mode==='bounded'?{grammar:grammarFor(options)}:{})});
      if(out.error) throw Error(out.error);
      records.push({id:c.id,layout,...out,segment:checkpoint.segments});
      persist();
      console.log(c.id,layout,JSON.stringify(out));
    }
  }
  const browser=context.browser().version();
  const s={model,browser,mode,segments:checkpoint.segments,runtime:'wllama 4.0.0 CPU/WASM',records,score:score(panel,records),externalRequestsBlocked:checkpoint.externalRequestsBlocked,bodyOrMutatingRequestsBlocked:checkpoint.bodyOrMutatingRequestsBlocked};
  fs.writeFileSync(resolve(root,'result-'+(mode==='bounded'?'constrained-':'')+model+'.json'),JSON.stringify(s,null,2)+'\n');
  console.log(JSON.stringify(s.score));
} finally {
  await context?.close();server.closeAllConnections();server.close();
}
