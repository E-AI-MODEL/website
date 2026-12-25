// Real-browser demo and fake-camera lifecycle checks: no physical camera or images used.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
const root=resolve(process.argv[2]||'site-build');
const kind=process.argv[3]||'chromium';
const base='http://127.0.0.1:8796';
const path='/tools/anatomie/labs/anatomiespiegel/';
const server=spawn('python3',['-m','http.server','8796','--bind','127.0.0.1','--directory',root],{stdio:'ignore'});
let browser;
try {
  let ready=false;
  for(let i=0;i<100;i++){try{ready=(await fetch(base+path)).ok;}catch{} if(ready)break;await new Promise(r=>setTimeout(r,100));}
  assert(ready,'Lab is not in the build');
  browser=kind==='webkit'? await webkit.launch({headless:true}):await chromium.launch({headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
  mkdirSync('test-results',{recursive:true});
  for(const [width,height] of [[320,568],[1280,800]]){
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,hasTouch:width<600});
    const errors=[],remote=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(!r.url().startsWith(base+'/')&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:')) remote.push(r.url());});
    await page.addInitScript(()=>{
      window.cameraRequests=0;window.cameraTracks=[];
      if(!navigator.mediaDevices?.getUserMedia)return;
      const original=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia=async constraints=>{window.cameraRequests++;window.cameraConstraints=constraints;if(window.denyTestCamera)throw new DOMException('Denied test','NotAllowedError');const stream=await original(constraints);window.cameraTracks.push(...stream.getTracks());return stream;};
    });
    await page.goto(base+path);
    assert.equal(await page.evaluate(()=>window.cameraRequests),0);
    assert(await page.locator('#start').isVisible());
    assert(await page.locator('#demo').isVisible());
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Horizontal overflow');
    await page.locator('#demo').click();
    await page.waitForFunction(()=>document.querySelector('#modebadge').textContent.includes('Demo')&&!document.querySelector('#freeze').disabled,null,{timeout:35000});
    assert.equal(await page.evaluate(()=>window.cameraRequests),0);
    assert(await page.locator('#stage-stop').isVisible());
    await page.screenshot({path:`test-results/anatomiespiegel-${kind}-${width}.png`});
    await page.locator('#freeze').click();
    await page.waitForFunction(()=>document.querySelector('#modebadge').textContent.includes('Modelpose'));
    assert.equal(await page.evaluate(()=>!!document.querySelector('video').srcObject),false);
    await page.locator('#stage-stop').click();
    assert(await page.locator('#start').isVisible());
    if(kind==='chromium'&&width===1280){
      await page.evaluate(()=>window.denyTestCamera=true);
      await page.locator('#start').click();
      await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Geen cameratoegang'));
      assert.equal(await page.evaluate(()=>!!document.querySelector('video').srcObject),false);
      await page.evaluate(()=>window.denyTestCamera=false);
      await page.locator('#start').click();
      await page.waitForFunction(()=>document.querySelector('#modebadge').textContent.includes('Camera actief'),null,{timeout:50000});
      assert(await page.evaluate(()=>window.cameraTracks.some(t=>t.kind==='video'&&t.readyState==='live')));
      assert.equal(await page.evaluate(()=>window.cameraConstraints.audio),false);
      await page.locator('#stage-stop').click();
      assert(await page.evaluate(()=>window.cameraTracks.every(t=>t.readyState==='ended')&&!document.querySelector('video').srcObject));
    }
    if(kind==='chromium'&&width===320){
      await page.locator('#atlas').click();
      await page.waitForURL(base+'/tools/anatomie/?structure=mandible');
      await page.waitForFunction(()=>window.__EAI_ANATOMY_UI_READY===true,null,{timeout:60000});
      await page.waitForFunction(()=>document.querySelector('.callout-layer.is-visible .callout')?.textContent.toLowerCase().includes('onderkaak'),null,{timeout:20000});
      assert(await page.locator('.header .eai-lab-link[href="/tools/anatomie/labs/anatomiespiegel/"]').isVisible());
      assert(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth<=3));
    }
    assert.deepEqual(errors,[],'Browser page errors');
    assert.deepEqual(remote,[],'Remote camera/demo requests');
    await page.close();
  }
  console.log(`Anatomiespiegel ${kind}: demo, mobile, freeze, stop and local requests passed${kind==='chromium'?'; fake camera and denied permission passed':''}`);
}finally{await browser?.close();server.kill();}
