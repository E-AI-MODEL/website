import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const root = resolve(process.argv[2] || 'site-build');
const server = spawn('python3',['-m','http.server','0','--bind','127.0.0.1','--directory',root],{env:{...process.env,PYTHONUNBUFFERED:'1'},stdio:['ignore','pipe','pipe']});
const [chunk] = await once(server.stdout,'data');
const port = chunk.toString().match(/port (\d+)/)?.[1];
assert(port,chunk.toString());
const site = 'http://127.0.0.1:' + port;
let browser;
try {
  browser = await chromium.launch({executablePath:process.env.CHROMIUM || undefined});
  for (const width of [1280, 390]) {
    const page = await browser.newPage({viewport:{width,height:900},acceptDownloads:true});
    const errors = [], external = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request=>{if (!request.url().startsWith(site) && !request.url().startsWith('blob:')) external.push(request.url());});
    await page.addInitScript(()=>Object.defineProperty(navigator,'gpu',{configurable:true,value:undefined}));
    await page.goto(site + '/tools/lescheck/');
    assert.equal(await page.title(), 'EAI Lescheck · Wie zet de leerstap?');
    assert(await page.getByRole('button',{name:'Maak lokaal een voorstel'}).isDisabled());
    assert.match(await page.locator('#model-status').innerText(),/niet beschikbaar/);
    await page.getByRole('button',{name:'Zelf invullen'}).click();
    assert.equal(await page.evaluate(()=>document.activeElement.id),'core');
    await page.locator('#lesson').fill('Een werkstuk over de Eerste Wereldoorlog.');
    await page.locator('#ai').fill('AI helpt');
    await page.getByRole('button',{name:'Controleer de structuur'}).click();
    assert.match(await page.locator('#check-status').innerText(),/het leerdoel, de fase, een concrete AI-handeling/);
    assert(await page.locator('#download').isDisabled());
    await page.getByRole('button',{name:'Taal: formele toon'}).click();
    assert(await page.locator('#suggest').isDisabled());
    assert.match(await page.locator('#model-status').innerText(),/niet beschikbaar/);
    assert.equal(await page.locator('#boundary').inputValue(),'support');
    await page.getByRole('button',{name:'Taal: grammatica'}).click();
    assert.equal(await page.locator('#boundary').inputValue(),'overlap');
    await page.locator('#reviewed').check();
    await page.getByRole('button',{name:'Controleer de structuur'}).click();
    await page.getByRole('button',{name:'Download EAI-casus (.json)'}).waitFor();
    await page.waitForFunction(()=>!document.querySelector('#download').disabled);
    assert.match(await page.locator('#check-status').innerText(),/geen didactisch oordeel/);
    const [download] = await Promise.all([page.waitForEvent('download'),page.locator('#download').click()]);
    const result = JSON.parse(await readFile(await download.path(),'utf8'));
    assert.equal(result.claim_type,'none');
    assert.equal(result.evidence_items,undefined);
    assert.equal(result.extensions[0].data.editor_reviewed_draft,true);
    const [textExport] = await Promise.all([page.waitForEvent('download'),page.locator('#download-text').click()]);
    const printable = await readFile(await textExport.path(),'utf8');
    assert.match(printable,/Geplande demonstratie zonder dezelfde AI-hulp/);
    assert.match(printable,/geen waargenomen bewijs/);
    assert.match(printable,/Mogelijke overname/);
    await page.locator('#goal').fill('Ander leerdoel.');
    assert(await page.locator('#download-text').isDisabled());
    assert(await page.locator('#download').isDisabled());
    assert.equal(await page.locator('#core').inputValue(),'');
    assert.equal(await page.locator('#reviewed').isChecked(),false);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth));
    assert.deepEqual(errors,[]);
    assert.deepEqual(external,[]);
    await page.close();
  }
  // A GPU API can exist when there is no usable adapter. This test substitutes
  // only the worker's no-adapter response; it does not exercise model inference.
  const unadapted = await browser.newPage();
  const unavailableRequests = [];
  unadapted.on('request', request=>{if (!request.url().startsWith(site)) unavailableRequests.push(request.url());});
  await unadapted.addInitScript(()=>Object.defineProperty(navigator,'gpu',{configurable:true,value:{}}));
  await unadapted.route('**/assets/lescheck/model-worker.mjs', route => route.fulfill({
    contentType:'text/javascript', body:"self.onmessage = () => self.postMessage({type:'no-gpu'});"
  }));
  await unadapted.goto(site + '/tools/lescheck/');
  await unadapted.getByRole('button',{name:'Bronnen vergelijken'}).click();
  assert(await unadapted.locator('#suggest').isEnabled());
  await unadapted.locator('#suggest').click();
  await unadapted.waitForFunction(()=>document.querySelector('#model-status').textContent.includes('Geen geschikte WebGPU'));
  assert(await unadapted.locator('#suggest').isDisabled());
  await unadapted.locator('#goal').fill('Nu met een aangepast leerdoel.');
  await unadapted.getByRole('button',{name:'Taal: formele toon'}).click();
  assert.match(await unadapted.locator('#model-status').innerText(),/Geen geschikte WebGPU/);
  assert(await unadapted.locator('#suggest').isDisabled());
  await unadapted.locator('#manual').click();
  assert.equal(await unadapted.evaluate(()=>document.activeElement.id),'core');
  assert.deepEqual(unavailableRequests, []);
  await unadapted.close();
  // UI fixture only: emulate the storage error produced by a cold WebLLM load.
  // This is not a GPU or inference test.
  const limited = await browser.newPage();
  const externalRequests = [];
  limited.on('request', request=>{if (!request.url().startsWith(site)) externalRequests.push(request.url());});
  await limited.addInitScript(()=>Object.defineProperty(navigator,'gpu',{configurable:true,value:{}}));
  await limited.route('**/assets/lescheck/model-worker.mjs', route => route.fulfill({
    contentType:'text/javascript', body:"self.onmessage = () => self.postMessage({type:'storage'});"
  }));
  await limited.goto(site + '/tools/lescheck/');
  await limited.getByRole('button',{name:'Bronnen vergelijken'}).click();
  await limited.locator('#suggest').click();
  await limited.waitForFunction(()=>document.querySelector('#model-status').textContent.includes('te weinig opslagruimte'));
  assert(await limited.locator('#suggest').isEnabled());
  await limited.locator('#manual').click();
  assert.equal(await limited.evaluate(()=>document.activeElement.id),'core');
  assert.deepEqual(externalRequests, []);
  await limited.close();
  console.log('EAI Lescheck: desktop en mobiel, handmatige route, model-fallback, opslagmelding, grenzen tussen leerdoelen en exports geslaagd.');
} finally {
  await browser?.close();
  server.kill();
}
