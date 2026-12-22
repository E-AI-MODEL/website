import http from 'node:http';
import fs from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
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
// Keep this fixture in the loopback server only; never export it into the preview bundle.
const fixtureRun=process.env.PRODUCTSCAN_SYNTHETIC_ANSWER==='1';
const fixtureCode='2012345678903',fixtureLabel='Testmerk Kleur 22';
const fixtureURL='https://example.test/testmerk-kleur-22';
const fixtureAnswer='Fictieve proeftekst, geen productadvies.';
let fixtureManifest,fixtureState='active';
const fixtureReads=[];
const cataloguePath='/camera-preview/catalogue.mjs',approvalPath='/camera-preview/approved.json';
if(fixtureRun){
  const {sourceBundleDigest}=await import(pathToFileURL(resolve(root,'capture-session.mjs')).href);
  const now=Date.now();
  const product={gtin:fixtureCode,label:fixtureLabel,category:'wasmiddel',source:{
    url:fixtureURL,state:'approved',expiresAt:now+3600000,
    sections:{veiligheid:'Fictieve veiligheidssectie.',kleurwas:fixtureAnswer}
  }};
  product.source.sha256=await sourceBundleDigest(product);
  fixtureManifest={version:1,issuedAt:now-60000,expiresAt:now+3600000,
    active:[{gtin:fixtureCode,sha256:product.source.sha256}]};
  assert.ok(assets.has(cataloguePath)&&assets.has(approvalPath));
  assets.set(cataloguePath,Buffer.from(
    'export const catalogue='+JSON.stringify([product])+';'+
    'export const hosts=["example.test"];'+
    'export const labelRegion={x:.15,y:.49,w:.7,h:.23};'+
    'export const barcodeRegion={x:.17,y:.30,w:.68,h:.22};'
  ));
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
 if(fixtureRun&&url.pathname===approvalPath){
   fixtureReads.push({state:fixtureState,cookie:req.headers.cookie??null,referer:req.headers.referer??null});
   if(fixtureState==='offline')return res.writeHead(503,headers).end();
   const body=fixtureState==='withdrawn'?{...fixtureManifest,active:[]}:fixtureManifest;
   return res.writeHead(200,{...headers,'content-type':'application/json'}).end(JSON.stringify(body));
 }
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
 page.on('response',r=>{if(r.status()>=400&&!(fixtureRun&&fixtureState==='offline'&&r.status()===503&&new URL(r.url()).pathname===approvalPath))unexpected.push(new URL(r.url()).pathname);});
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
 const makeEAN=label=>page.evaluate(({label,code})=>{
   const left=['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
   const flip=s=>[...s].map(x=>x==='0'?'1':'0').join('');
   const mirror=s=>[...flip(s)].reverse().join('');
   const parity='LLGGLG';
   const bars='101'+[...code.slice(1,7)].map((d,i)=>parity[i]==='L'?left[d]:mirror(left[d])).join('')
      +'01010'+[...code.slice(7)].map(d=>flip(left[d])).join('')+'101';
   const c=document.createElement('canvas');c.width=1200;c.height=1000;
   const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#000';
   for(let i=0;i<bars.length;i++) if(bars[i]==='1')ctx.fillRect(315+6*i,350,6,140);
   ctx.font='48px sans-serif';ctx.textAlign='center';ctx.fillText(label,600,608);
   return c.toDataURL('image/png').split(',')[1];
 },{label,code:fixtureCode});
 if(fixtureRun){
   // A real ZXing read and Tesseract read drive the same UI and fetch path as the preview.
   await page.getByRole('button',{name:'Direct naar de barcode'}).click();
   await context.addCookies([{name:'proef',value:'niet-meesturen',url:origin}]);
   await choose('synthetische-variant-anders',await makeEAN('Testmerk Kleur 24'));
   await page.getByText('De barcode en variantnaam komen niet overeen met de gegevens die ik heb.',{exact:true}).waitFor();
   assert.equal(await page.locator('#questions button').count(),0);
   const img=await makeEAN(fixtureLabel);
   await choose('synthetische-variant',img);
   await page.locator('#status').getByText('Wat wil je weten?',{exact:true}).waitFor();
   assert.equal(await page.locator('#questions button').count(),2);
   assert.equal(await page.locator('#questions button').first().textContent(),'Waar moet ik op letten?');
   const question=page.getByRole('button',{name:'Voor welke was is dit?'});
   await question.click();
   await page.getByText(fixtureAnswer,{exact:true}).waitFor();
   assert.equal(await page.getByRole('link',{name:'Bekijk de bron'}).getAttribute('href'),fixtureURL);
   fixtureState='withdrawn';
   await question.click();
   await page.getByText('De bron is niet meer beschikbaar. Maak een nieuwe scan.',{exact:true}).waitFor();
   assert.equal(await page.locator('#questions button, #answer a, #answer p').count(),0);
   await choose('synthetische-ingetrokken-variant',img);
   await page.getByText('De gecontroleerde bron is nu niet beschikbaar. Probeer het later opnieuw.',{exact:true}).waitFor();
   assert.equal(await page.locator('#questions button').count(),0);
   fixtureState='offline';
   await choose('synthetische-variant-zonder-bronverbinding',img);
   await page.getByText('De gecontroleerde bron is nu niet beschikbaar. Probeer het later opnieuw.',{exact:true}).waitFor();
   assert.equal(await page.locator('#questions button, #answer a, #answer p').count(),0);
   assert.deepEqual(fixtureReads.map(r=>r.state),['active','active','active','withdrawn','withdrawn','offline']);
   assert.ok(fixtureReads.every(r=>r.cookie===null&&r.referer===null));
   assert.deepEqual(unexpected,[]);
   console.log(JSON.stringify({engine,browser:browser.version(),fixtureRun,sourceReads:fixtureReads.length,
     fetched:[...new Set(received)],localBlobs,unexpected}));
 }else{
   const ean=await makeEAN('Proefmerk Appelsap');
   await choose('synthetische-barcode',ean);
   await page.getByText('Op het etiket gelezen: appelsap. Product niet bevestigd. Geen antwoord beschikbaar.',{exact:true}).waitFor({timeout:12000});
   assert.equal(await page.getByText('Proefmerk Appelsap',{exact:false}).count(),0);
   assert.equal(await page.locator('#questions button, #answer a, #answer p').count(),0);
   await choose('synthetisch-onleesbaar',await photoFor(''));
   await page.getByText('Naam niet zeker gelezen.',{exact:false}).waitFor({timeout:12000});
   assert.equal(await page.getByText('Op het etiket gelezen:',{exact:false}).count(),0);
   assert.equal(await page.locator('#questions button, #answer a, #answer p').count(),0);
   await page.getByRole('button',{name:'Direct naar de barcode'}).click();
   await choose('synthetische-barcode-exact',ean);
   await page.getByText('Barcode gelezen, product niet in de lijst.',{exact:true}).waitFor({timeout:12000});
   assert.equal(await page.locator('#questions button').count(),0);
   assert.deepEqual(unexpected,[]);
   assert.equal((await fetch(origin+'/browser-lab/asset-manifest.json')).status,404);
   assert.equal((await fetch(origin+'/'+manifest.entry+'?probe=fixture')).status,404);
   console.log(JSON.stringify({engine,browser:browser.version(),assets:assets.size,fetched:[...new Set(received)],localBlobs,unexpected}));
 }
 await context.close();
}finally{
 await browser?.close();server.closeAllConnections();server.close();
}
