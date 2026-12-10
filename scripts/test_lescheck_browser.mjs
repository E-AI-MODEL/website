import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { access, readFile } from 'node:fs/promises';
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
  const pageSource = await readFile(resolve(root, 'tools/lescheck/index.html'), 'utf8');
  assert.match(pageSource, /<meta name="robots" content="noindex">/);
  assert.match(pageSource, /href="\/nl\/tools\/"/);
  assert.doesNotMatch(pageSource, /<script\b|<form\b|<textarea\b/i);
  await assert.rejects(access(resolve(root, 'assets/lescheck/app.mjs')), {code:'ENOENT'});
  const sitemap = await readFile(resolve(root, 'sitemap.xml'), 'utf8');
  assert.doesNotMatch(sitemap, /\/tools\/lescheck\//);
  for (const language of ['nl','en']) {
    const tools = await readFile(resolve(root, language, 'tools/index.html'), 'utf8');
    assert.doesNotMatch(tools, /\/tools\/lescheck\//);
  }

  browser = await chromium.launch({executablePath:process.env.CHROMIUM || undefined});
  const page = await browser.newPage({viewport:{width:390,height:900}});
  const oldAppRequests = [];
  await page.route('**/*', route => route.request().url().startsWith(site) ? route.continue() : route.abort());
  page.on('request', request => {
    if (new URL(request.url()).pathname.startsWith('/assets/lescheck/')) oldAppRequests.push(request.url());
  });
  const redirected = page.waitForURL(site + '/nl/tools/');
  await page.goto(site + '/tools/lescheck/');
  await redirected;
  assert.equal(await page.locator('a[href="/tools/lescheck/"]').count(), 0);
  assert.deepEqual(oldAppRequests, []);
  console.log('Lescheck is uit de hulpmiddelen en sitemap; de oude link gaat naar de hulpmiddelen.');
} finally {
  await browser?.close();
  server.kill();
}
