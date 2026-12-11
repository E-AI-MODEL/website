import http from 'node:http';
import fs from 'node:fs/promises';
import {resolve,dirname,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import headless from '@sparticuz/chromium';

// Browser interaction test. Adapters are fixture stubs, not real OCR / camera measurements.
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const gtin='2012345678903',label='proefmerk kleur 22';
const url='https://example.test/variant', expiresAt=Date.now()+3600000;
const sections={veiligheid:'Fictieve veiligheidsinformatie.',kleurwas:'Fictief antwoord over gekleurde was.'};
const sha256=createHash('sha256').update(JSON.stringify([1,gtin,label,'wasmiddel',url,expiresAt,Object.entries(sections).sort(([a],[b])=>a<b?-1:Number(a>b))])).digest('hex');
let active=[{gtin,sha256}];
const dimensions={x:0,y:0,w:1,h:1};
const fakeCatalogue='export const catalogue='+JSON.stringify([{gtin,label,category:'wasmiddel',source:{url,expiresAt,state:'approved',sha256,sections}}])+';'+
  'export const hosts=["example.test"]; export const labelRegion='+JSON.stringify(dimensions)+'; export const barcodeRegion=labelRegion;';
const fakeBarcode=`export async function scanSelectedBarcode(file){
  globalThis.fixturePhoto=file.name;
  return file.name.startsWith('front')?{status:'onleesbaar'}:
   {status:'gelezen',gtin:file.name.startsWith('other')?'2012345678910':'2012345678903'};
}`;
const fakeOCR=`globalThis.Tesseract={createWorker:async()=>({setParameters:async()=>{},recognize:async()=>({data:{
  text:globalThis.fixturePhoto.startsWith('front-unknown')?'Proefmerk appelsap':
    globalThis.fixturePhoto.startsWith('front-med')?'Paracetamol 500 mg':
    globalThis.fixturePhoto.startsWith('front')?'Robijn Color':
    globalThis.fixturePhoto.startsWith('wrong')?'proefmerk kleur 24':'proefmerk kleur 22',confidence:98}})})};`;
const server=http.createServer(async(req,res)=>{
  try{
    const p=new URL(req.url,'http://127.0.0.1').pathname;
    if(p==='/camera-preview/approved.json') {
      res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});
      return res.end(JSON.stringify({version:1,issuedAt:expiresAt-3600001,expiresAt,active}));
    }
    const fake={
      '/browser-lab/barcode-local.mjs':fakeBarcode,
      '/camera-preview/catalogue.mjs':fakeCatalogue,
      '/browser-lab/node_modules/tesseract.js/dist/tesseract.min.js':fakeOCR
    }[p];
    if(fake){res.writeHead(200,{'content-type':'text/javascript'});return res.end(fake);}
    const file=resolve(root,'.'+p);
    if(!file.startsWith(root+sep))return res.writeHead(404).end();
    const types={'.html':'text/html','.mjs':'text/javascript','.css':'text/css'};
    if(!types[extname(file)])return res.writeHead(404).end();
    const bytes=await fs.readFile(file);res.writeHead(200,{'content-type':types[extname(file)]});res.end(bytes);
  }catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const faults=[], results=[];
let browser;
try{
  browser=await chromium.launch({executablePath:await headless.executablePath(),args:[...headless.args,'--disable-dev-shm-usage']});
  for(const width of [390,1280]){
    const context=await browser.newContext({viewport:{width,height:844},serviceWorkers:'block'});
    await context.route('**/*',route=>{
      const r=route.request(),u=new URL(r.url());
      if(u.origin!==origin||u.search||!['GET','HEAD'].includes(r.method())||r.postData()){
        faults.push([u.hostname,u.pathname,r.method()]);return route.abort();
      }
      return route.continue();
    });
    const page=await context.newPage();
    page.on('pageerror',e=>faults.push(e.message));
    page.on('response',r=>{if(r.status()>=400)faults.push(new URL(r.url()).pathname);});
    await page.goto(origin+'/camera-preview/index.html');
    const encoded=await page.evaluate(()=>{
      const c=document.createElement('canvas');c.width=c.height=64;
      const ctx=c.getContext('2d');ctx.fillStyle='green';ctx.fillRect(0,0,64,64);return c.toDataURL('image/png').split(',')[1];
    });
    const choose=name=>page.locator('#photo').setInputFiles({name:name+'.png',mimeType:'image/png',buffer:Buffer.from(encoded,'base64')});
    const waiting=str=>page.getByRole('status').getByText(str,{exact:false}).waitFor();
    await choose('exact'); await waiting('Wat wil je weten?');
    await page.getByRole('button',{name:'Voor welke was is dit?'}).click();
    await page.getByText('Fictief antwoord over gekleurde was.').waitFor();
    assert.equal(await page.getByRole('link',{name:'Bekijk de bron'}).getAttribute('href'),url);
    active=[];
    await page.getByRole('button',{name:'Waar moet ik op letten?'}).click();
    await waiting('De bron is niet meer beschikbaar');
    assert.equal(await page.locator('#questions button, #answer a').count(),0);
    active=[{gtin,sha256}];
    await choose('front'); await waiting('Gelezen: Robijn Color');
    assert.equal(await page.locator('#questions button').count(),0);
    const picker=page.waitForEvent('filechooser');
    await page.getByRole('button',{name:'Maak een barcodefoto'}).click();
    await picker;
    await waiting('Zet de barcode en de variantnaam op één foto');
    await choose('exact'); await waiting('Wat wil je weten?');
    await choose('wrong'); await waiting('komen niet overeen');
    assert.equal(await page.locator('#questions button').count(),0);
    await choose('other'); await waiting('Barcode gelezen, product niet in de lijst');
    assert.equal(await page.locator('#questions button').count(),0);
    await page.getByRole('button',{name:'Terug naar vrije foto'}).click();
    await choose('other'); await waiting('Tekst gelezen, product niet bevestigd');
    await choose('front-unknown'); await waiting('Tekst gelezen, product niet bevestigd');
    await choose('front-med'); await waiting('geen informatie over geneesmiddelen');
    assert.equal(await page.locator('#questions button, #answer a').count(),0);
    results.push({width,scenarios:['one-scan-source','withdrawn','front-no-false-questions','explicit-barcode-follow-up','mismatched-label','unknown-code-exact','unknown-code-with-local-text','unknown-front-with-local-text','closed-medicine-route']});
    await context.close();
  }
  assert.deepEqual(faults,[]);
  console.log(JSON.stringify({browser:browser.version(),results,unexpectedRequestsOrBrowserErrors:faults}));
} finally{
  await browser?.close();server.closeAllConnections();server.close();
}
