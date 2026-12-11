import http from 'node:http';
import fs from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import headless from '@sparticuz/chromium';

if(!process.argv[2])throw Error('Gebruik: node bundle-browser-probe.mjs PROEFBUNDELMAP');
const root=resolve(process.argv[2]);
const engine=process.argv[3]??'chromium';
if(!['chromium','webkit'].includes(engine))throw Error('Kies chromium of webkit');
const manifest=JSON.parse(await fs.readFile(resolve(root,'preview-files.json'),'utf8'));
const assets=new Map();
for(const entry of manifest.files){
  const p=resolve(root,entry.path);
  assert.ok(p.startsWith(root+'/'));
  const bytes=await fs.readFile(p);
  assert.equal(bytes.length,entry.bytes);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),entry.sha256);
  assets.set('/'+entry.path,bytes);
}
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css',
 '.json':'application/json','.wasm':'application/wasm','.txt':'text/plain'};
const received=[],unexpected=[];
let localBlobs=0;
const headers={
 'cache-control':'no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff',
 'x-robots-tag':'noindex, nofollow',
 'content-security-policy':"default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; img-src 'self' blob:; style-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'"
};
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1');
 const asset=assets.get(url.pathname);
 if(!asset||url.search||!['GET','HEAD'].includes(req.method)||req.headers['content-length']||req.headers['transfer-encoding'])
  return res.writeHead(404,headers).end();
 received.push(url.pathname);
 res.writeHead(200,{...headers,'content-type':types[extname(url.pathname)]??'application/octet-stream'});
 res.end(req.method==='HEAD'?undefined:asset);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=engine==='webkit'?await webkit.launch({executablePath:webkit.executablePath()}):await chromium.launch({executablePath:await headless.executablePath(),args:[...headless.args,'--disable-dev-shm-usage']});
 const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
 await context.route('**/*',route=>{
   const r=route.request(),u=new URL(r.url());
   if(u.protocol==='blob:'&&u.origin===origin&&r.method()==='GET'&&!r.postData()){
     localBlobs++;return route.continue();
   }
   if(u.origin!==origin||u.search||!assets.has(u.pathname)||!['GET','HEAD'].includes(r.method())||r.postData()){
     unexpected.push([u.hostname,u.pathname,r.method()]);return route.abort();
   }
   return route.continue();
 });
 const page=await context.newPage();
 page.on('pageerror',e=>unexpected.push(e.message));
 page.on('response',r=>{if(r.status()>=400)unexpected.push(new URL(r.url()).pathname);});
 const home=await page.goto(origin+'/'+manifest.entry);
 assert.equal(home.status(),200);
 assert.equal(home.headers()['content-security-policy'],headers['content-security-policy']);
 const photoFor=words=>page.evaluate(words=>{
   const c=document.createElement('canvas');c.width=1200;c.height=1000;
   const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
   ctx.font='48px sans-serif';ctx.fillStyle='#000';ctx.textAlign='center';ctx.fillText(words,600,608);
   return c.toDataURL('image/png').split(',')[1];
 },words);
 const front=await photoFor('Robijn Color');
 const choose=(name,data)=>page.locator('#photo').setInputFiles({name:name+'.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')});
 await choose('synthetisch-front',front);
 await page.getByText('Gelezen: Robijn Color',{exact:false}).waitFor();
 assert.equal(await page.locator('#questions button').count(),0);
 assert.ok(received.some(p=>p.endsWith('nld.traineddata.gz')));
 for(const [sample,result] of [['Neutral Colour Wash','Neutral Kleur'],['Neutral White Wash','Neutral Wit']]){
   await choose('synthetisch-neutral',await photoFor(sample));
   await page.getByText('Gelezen: '+result,{exact:false}).waitFor({timeout:12000});
   assert.equal(await page.locator('#questions button').count(),0);
 }
 await choose('synthetisch-tegenstrijdig',await photoFor('Neutral White Wash Colour'));
 await page.getByText('Tekst gelezen, product niet bevestigd.',{exact:false}).waitFor({timeout:12000});
 assert.equal(await page.locator('#questions button').count(),0);
 const ean=await page.evaluate(()=>{
   const code='2012345678903';
   const left=['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
   const flip=s=>[...s].map(x=>x==='0'?'1':'0').join('');
   const mirror=s=>[...flip(s)].reverse().join('');
   const parity='LLGGLG';
   const bars='101'+[...code.slice(1,7)].map((d,i)=>parity[i]==='L'?left[d]:mirror(left[d])).join('')
      +'01010'+[...code.slice(7)].map(d=>flip(left[d])).join('')+'101';
   const c=document.createElement('canvas');c.width=1200;c.height=1000;
   const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#000';
   for(let i=0;i<bars.length;i++) if(bars[i]==='1')ctx.fillRect(315+6*i,350,6,140);
   ctx.font='48px sans-serif';ctx.textAlign='center';ctx.fillText('Proefmerk Appelsap',600,608);
   return c.toDataURL('image/png').split(',')[1];
 });
 await choose('synthetische-barcode',ean);
 await page.getByText('Tekst gelezen, product niet bevestigd.',{exact:false}).waitFor({timeout:12000});
 assert.equal(await page.getByText('Proefmerk Appelsap',{exact:false}).count(),0);
 assert.equal(await page.locator('#answer a').count(),0);
 await page.getByRole('button',{name:'Direct naar de barcode'}).click();
 await choose('synthetische-barcode-exact',ean);
 await page.getByText('Barcode gelezen, product niet in de lijst.',{exact:true}).waitFor({timeout:12000});
 assert.equal(await page.locator('#questions button').count(),0);
 assert.deepEqual(unexpected,[]);
 assert.equal((await fetch(origin+'/browser-lab/asset-manifest.json')).status,404);
 assert.equal((await fetch(origin+'/'+manifest.entry+'?probe=fixture')).status,404);
 await context.close();
 console.log(JSON.stringify({engine,browser:browser.version(),assets:assets.size,fetched:[...new Set(received)],localBlobs,unexpected}));
}finally{
 await browser?.close();server.closeAllConnections();server.close();
}
