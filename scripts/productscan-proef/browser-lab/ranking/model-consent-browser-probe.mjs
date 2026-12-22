import http from 'node:http';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import headless from '@sparticuz/chromium';

const code=await fs.readFile(new URL('./model-consent.mjs',import.meta.url));
let downloads=0;
const server=http.createServer((req,res)=>{
 if(req.method!=='GET'||req.headers['content-length']||req.headers['transfer-encoding'])return res.writeHead(405).end();
 if(req.url==='/')return res.writeHead(200,{'content-type':'text/html'}).end('<!doctype html><meta charset=utf-8><title>Lokale modelproef</title>');
 if(req.url==='/model-consent.mjs')return res.writeHead(200,{'content-type':'text/javascript'}).end(code);
 if(req.url==='/voorbeeld-model.bin'){downloads++;return res.writeHead(200,{'cache-control':'no-store'}).end('SYNTHETISCH');}
 return res.writeHead(404).end();
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
let browser;const unexpected=[];
try{
 browser=await chromium.launch({executablePath:await headless.executablePath(),args:headless.args});
 const context=await browser.newContext({serviceWorkers:'block'});
 await context.route('**/*',route=>{
   const req=route.request(),u=new URL(req.url());
   if(u.origin!==origin||!['/','/model-consent.mjs','/voorbeeld-model.bin'].includes(u.pathname)||u.search||req.method()!=='GET'||req.postData()){
     unexpected.push([u.pathname,req.method()]);return route.abort();
   }
   return route.continue();
 });
 const page=await context.newPage();
 async function testPage(download,remove=false) {
   await page.goto(origin);
   return page.evaluate(async ({download,remove})=>{
     const {createLocalModelSession}=await import('/model-consent.mjs');
     const cacheName='productscan-modelproef-v1', asset='/voorbeeld-model.bin';
     if(remove)await caches.delete(cacheName);
     const cache=await caches.open(cacheName);
     const session=createLocalModelSession({
       prepareCached:async()=>await cache.match(asset)?{rank:async ids=>ids.reverse()}:null,
       downloadAndPrepare:async ({signal})=>{
         const res=await fetch(asset,{signal,credentials:'omit',cache:'no-store',redirect:'error'});
         if(!res.ok||await res.clone().text()!=='SYNTHETISCH')throw Error('Proefbestand');
         await cache.put(asset,res);
         return {rank:async ids=>ids.reverse()};
       }
     });
     const before=await session.rank(['k','w']);
     const enabled=await session.enableFromClick();
     if(download)await session.downloadFromClick();
     return [before,enabled,session.status(),await session.rank(['k','w'])];
   },{download,remove});
 }
 assert.deepEqual(await testPage(false),[null,'download-nodig','download-nodig',null]);
 assert.equal(downloads,0);
 assert.deepEqual(await testPage(true),[null,'download-nodig','gereed',['w','k']]);
 assert.equal(downloads,1);
 assert.deepEqual(await testPage(false),[null,'gereed','gereed',['w','k']]);
 assert.equal(downloads,1);
 assert.deepEqual(await testPage(false,true),[null,'download-nodig','download-nodig',null]);
 assert.equal(downloads,1);
 assert.deepEqual(unexpected,[]);
 console.log(JSON.stringify({browser:browser.version(),fixtureDownloads:downloads,unexpected}));
}finally{await browser?.close();server.closeAllConnections();server.close();}
