import http from 'node:http';
import fs from 'node:fs';
import {resolve,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import headless from '@sparticuz/chromium';
import {layouts,prompt,score} from './ranking.mjs';
const model=process.argv[2];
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
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const records=[], external=[], mutating=[];
let context;
try {
  context=await chromium.launchPersistentContext(resolve(root,'profile-'+model),{executablePath:await headless.executablePath(),args:[...headless.args,'--disable-dev-shm-usage']});
  await context.route('**/*',r=>{
    const req=r.request(),url=req.url();
    if(!url.startsWith(origin+'/')) {external.push({type:req.resourceType()});return r.abort();}
    if(req.postData()||!['GET','HEAD'].includes(req.method())){mutating.push(req.method());return r.abort();}
    return r.continue();
  });
  const page=context.pages()[0]??await context.newPage();
  await page.goto(origin+'/local-page.html');
  await page.evaluate(()=>window.rankingWorker=new Worker('/local-worker.mjs',{type:'module'}));
  const panel=JSON.parse(fs.readFileSync(resolve(root,'panel.json')));
  for(const c of panel.cases) {
    for(const [layout,options] of layouts(c.options).entries()) {
      const out=await page.evaluate(input=>new Promise((resolve,reject)=>{
        const timeout=setTimeout(()=>reject(Error('Modeltimeout')),150000);
        rankingWorker.onmessage=e=>{clearTimeout(timeout);resolve(e.data);};
        rankingWorker.onerror=e=>{clearTimeout(timeout);reject(Error(e.message));};
        rankingWorker.postMessage(input);
      }),{route:model,...prompt(c.label,options,panel.questions)});
      if(out.error) throw Error(out.error);
      records.push({id:c.id,layout,...out});
      console.log(c.id,layout,JSON.stringify(out));
    }
  }
  const browser=context.browser().version();
  const s={model,browser,runtime:'wllama 4.0.0 CPU/WASM',records,score:score(panel,records),externalRequestsBlocked:external.length,bodyOrMutatingRequestsBlocked:mutating.length};
  fs.writeFileSync(resolve(root,'result-'+model+'.json'),JSON.stringify(s,null,2)+'\n');
  console.log(JSON.stringify(s.score));
} finally {
  await context?.close();server.closeAllConnections();server.close();
}
