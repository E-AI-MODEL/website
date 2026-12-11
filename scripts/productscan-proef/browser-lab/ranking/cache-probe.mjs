import http from 'node:http';
import fs from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import headless from '@sparticuz/chromium';
import assert from 'node:assert/strict';
const root = fileURLToPath(new URL('.', import.meta.url));
const allowed = new Map([
  ['/vendor.mjs','node_modules/@wllama/wllama/esm/index.js'],
  ['/cache-scope.mjs','cache-scope.mjs'],
]);
const server=http.createServer(async(req,res)=>{
  const path = new URL(req.url,'http://127.0.0.1').pathname;
  if (allowed.has(path)){
    const bytes=await fs.readFile(resolve(root,allowed.get(path)));
    return res.writeHead(200,{'content-type':'text/javascript'}).end(bytes);
  }
  if(['/tool-a/','/productscan/'].includes(path))
    return res.writeHead(200,{'content-type':'text/html'}).end('<!doctype html><meta charset="utf-8"><title>Cacheproef</title>');
  res.writeHead(404).end();
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin = 'http://127.0.0.1:'+server.address().port;
let browser;
try {
  browser=await chromium.launch({executablePath:await headless.executablePath(),args:[...headless.args,'--disable-dev-shm-usage']});
  const shared=await browser.newContext();
  const foreign=await shared.newPage();
  const scan=await shared.newPage();
  await foreign.goto(origin+'/tool-a/');
  await scan.goto(origin+'/productscan/');
  const values=await foreign.evaluate(async ()=>{
    const {CacheManager}=await import('/vendor.mjs');
    const storage=new CacheManager();
    const url=location.origin+'/tool-a/model.gguf';
    const meta={etag:'test',originalSize:1,originalURL:url};
    const name=await storage.getNameFromURL(url);
    await storage.write(name,new Blob(['A']).stream(),meta);
    localStorage.setItem('productscan-proef-andere-tool','blijft');
    return await (await storage.open(url))?.text();
  });
  assert.equal(values, 'A');
  const result=await scan.evaluate(async ()=>{
    const {CacheManager}=await import('/vendor.mjs');
    const {clearApprovedModel}=await import('/cache-scope.mjs');
    const storage=new CacheManager();
    const own=location.origin+'/productscan/model.gguf';
    const other=location.origin+'/tool-a/model.gguf';
    const revision=location.origin+'/productscan/oud-model.gguf';
    for (const url of [own,revision]) {
      const name=await storage.getNameFromURL(url);
      await storage.write(name,new Blob(['P']).stream(),{etag:'test',originalSize:1,originalURL:url});
    }
    const before=await (await storage.open(own))?.text();
    await clearApprovedModel(storage, {proef:{urls:[own]}},'proef');
    return {
      before,
      removed:(await storage.open(own))===null,
      previous:await (await storage.open(revision))?.text(),
      other:await (await storage.open(other))?.text(),
      marker:localStorage.getItem('productscan-proef-andere-tool'),
    };
  });
  assert.deepEqual(result,{before:'P',removed:true,previous:'P',other:'A',marker:'blijft'});
  console.log(JSON.stringify({browser:browser.version(),origin:'loopback',result}));
} finally {
  await browser?.close();
  server.closeAllConnections();
  server.close();
}
