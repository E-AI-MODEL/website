// Real-browser demo and fake-camera lifecycle checks: no physical camera or images used.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { mkdirSync,readFileSync } from 'node:fs';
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
  for(const [width,height] of [[320,568],[390,844],[568,320],[1280,800]]){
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
    const legacyRequests=[];
    await page.route(/\/labs\/anatomiespiegel\/(mirror-ui\.css|(?:mirror-ui|arm|arm-registration|head-registration|hand-registration|arm-deformation|atlas-guide)\.mjs)$/,request=>{legacyRequests.push(request.request().url());return request.abort();});
    await page.goto(base+path);
    const openPane=async(id)=>{const b=page.locator(id);if(await page.locator('#menu-peek').isVisible())await page.locator('#menu-peek').click();if(await b.getAttribute('aria-pressed')!=='true')await b.click();};
    const choose=async(key)=>page.locator('.glass-wheel').getByRole('button',{name:key,exact:true}).click();
    const inBounds=()=>page.evaluate(()=>[...document.querySelectorAll('.glass-wheel button:not([hidden]),.glass-wheel a:not([hidden])')].filter(e=>e.getClientRects().length).every(e=>{const b=e.getBoundingClientRect();return b.left>=-1&&b.right<=innerWidth+1&&b.top>=-1&&b.bottom<=innerHeight+1;}));
    const railInBounds=()=>page.evaluate(()=>[...document.querySelectorAll('.tool-rail button,.tool-rail a,.tool-rail summary')].filter(e=>e.getClientRects().length).every(e=>{const b=e.getBoundingClientRect();return b.left>=-1&&b.right<=innerWidth+1&&b.top>=-1&&b.bottom<=innerHeight+1;}));
    const initial=await page.locator('#stage').boundingBox();console.log('Fixed viewport',width,height,JSON.stringify(initial));assert(initial&&Math.abs(initial.width-width)<=1&&Math.abs(initial.height-height)<=1&&initial.x<=1&&initial.y<=1,'Camera must occupy the entire fixed screen');
    assert(await page.locator('#start').evaluate(e=>!!e.closest('.tool-rail')));
    assert.equal(await page.locator('.tool-rail').count(),1);
    assert(await page.evaluate(()=>[...document.querySelectorAll('button,select,input')].filter(e=>e.getClientRects().length).every(e=>e.closest('.tool-rail'))),'All visible controls must be inside one rail');
    assert(await page.locator('.rail-root').isVisible());assert(!(await page.locator('.rail-subhead').isVisible()));
    assert(await page.locator('#stage-stop').evaluate(e=>!!e.closest('.tool-rail')));
    assert(await page.locator('#lesson-body').evaluate(e=>!!e.closest('.tool-rail')));

    assert.equal(await page.evaluate(()=>window.cameraRequests),0);
    assert(await page.locator('#start').isVisible());
    assert(await page.locator('#demo').isVisible());assert(await railInBounds());
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight+1),'Document overflow');
    await page.locator('#demo').click();
    await page.waitForFunction(()=>document.querySelector('#modebadge').textContent.includes('Demo')&&!document.querySelector('#freeze').disabled,null,{timeout:35000});
    assert.equal(await page.evaluate(()=>window.cameraRequests),0);
    assert(await page.locator('#stage-stop').isVisible());assert(await railInBounds());
    // No learning submenu during the camera/demo phase, including via the dial.
    assert(await page.locator('#learn-tab').isHidden());
    await page.locator('#menu-dial').click();assert.equal(await page.locator('#menu-dial').getAttribute('aria-pressed'),'true');assert(await inBounds());await choose('Schaal');assert(await page.locator('.glass-precision').isVisible());assert.equal(await page.locator('.glass-precision').evaluate(e=>getComputedStyle(e).backgroundColor),'rgba(0, 0, 0, 0)');const previous=Number(await page.locator('#fs').inputValue());const slider=page.getByRole('slider',{name:'Schaal'});await slider.focus();await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowRight');assert(await slider.evaluate(e=>document.activeElement===e));assert(Number(await page.locator('#fs').inputValue())>previous);await page.getByRole('button',{name:'Schaal verhogen'}).click();await page.locator('.glass-reset').click();assert.equal(Number(await page.locator('#fs').inputValue()),1);
    assert(await page.locator('#pane-learn').isHidden());
    assert.equal(await page.locator('#real').inputValue(),'1');
    await openPane('[aria-controls="pane-settings"]');await choose('Doorzichtigheid');const opacity=page.getByRole('slider',{name:'Doorzichtigheid'});await opacity.focus();await page.keyboard.press('End');
    await page.waitForFunction(()=>Number(document.querySelector('#gl').style.opacity)===1);
    await page.locator('.glass-reset').click();await page.waitForFunction(()=>Number(document.querySelector('#gl').style.opacity)===0.7);await page.keyboard.press('Escape');assert.equal(await page.locator('#bright').inputValue(),'0.85');
    if(width<600){const before=(await page.locator('#stage').boundingBox()).height;await page.locator('#panel-toggle').click();await page.waitForFunction(()=>document.querySelector('.lab-layout').dataset.collapsed==='true');const after=(await page.locator('#stage').boundingBox()).height;assert(Math.abs(after-before)<=1);assert(await page.locator('#menu-peek').isVisible());assert(await page.locator('#menu-peek img[src="/assets/eai-logo.svg"]').isVisible());assert(await page.locator('#stage-stop').isHidden());await page.locator('#menu-peek').click();assert(await page.locator('#stage-stop').isVisible());}
    await openPane('[aria-controls="pane-layers"]');await choose('Schedel');await choose('Hersenen');assert(await inBounds());
    assert(await page.locator('#L_brain').isChecked());assert(!(await page.locator('#L_skull').isChecked()));
    await page.locator('#freeze').click();
    await page.waitForFunction(()=>document.querySelector('#modebadge').textContent.includes('Modelpose'));
    assert.equal(await page.evaluate(()=>!!document.querySelector('video').srcObject),false);
    assert(await page.locator('#lesson-body').isVisible());assert((await page.locator('#lesson-body').textContent()).includes('Hersenen'));
    assert(await page.locator('#L_brain').isChecked());assert(!(await page.locator('#L_skull').isChecked()));
    assert(await page.locator('#pane-learn').evaluate(e=>e.closest('.tool-rail')&&getComputedStyle(e).backgroundColor==='rgba(0, 0, 0, 0)'));assert(await inBounds());assert(await railInBounds());
    await page.keyboard.press('Escape');assert(await page.locator('#learn-tab').isVisible());await page.screenshot({path:`test-results/anatomiespiegel-root-${kind}-${width}.png`});await openPane('#learn-tab');assert(await page.locator('#L_brain').isChecked());
    await page.screenshot({path:`test-results/anatomiespiegel-${kind}-${width}.png`});
    if(height===320){assert(await railInBounds());await page.keyboard.press('Escape');await openPane('#glass-body');assert(await inBounds());assert(await page.locator('.glass-wheel [data-wheel-key="body-1"]').isVisible());await page.keyboard.press('Escape');assert(await railInBounds());}
    await page.locator('#stage-stop').click();
    assert(await page.locator('#start').isVisible());assert(await page.locator('#learn-tab').isHidden());
    if(kind==='chromium'&&width===1280){
      await page.evaluate(()=>window.denyTestCamera=true);
      await page.locator('#start').click();
      await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Geen cameratoegang'));
      assert.equal(await page.evaluate(()=>!!document.querySelector('video').srcObject),false);
      await page.evaluate(()=>window.denyTestCamera=false);
      await page.locator('#start').click();
      await page.waitForFunction(()=>document.querySelector('#modebadge').textContent.includes('Camera actief'),null,{timeout:50000});
      assert(await page.evaluate(()=>window.cameraTracks.some(t=>t.kind==='video'&&t.readyState==='live')));
      assert.equal(await page.evaluate(()=>window.cameraConstraints.audio),false);assert(await page.locator('#learn-tab').isHidden());
      await page.locator('#stage-stop').click();
      assert(await page.evaluate(()=>window.cameraTracks.every(t=>t.readyState==='ended')&&!document.querySelector('video').srcObject));
    }
    if(width===1280){
      // Held-out public-domain still with unobscured ears, fed through the real
      // VIDEO pipeline. No private camera material or identity recognition.
      const photo=readFileSync(new URL('./anatomiespiegel_arm/fixtures/head-pose-fixture.jpg',import.meta.url)).toString('base64');
      await page.setViewportSize({width:640,height:800});
      await page.evaluate(async data=>{
        const image=new Image();image.src='data:image/jpeg;base64,'+data;await image.decode();
        navigator.mediaDevices.getUserMedia=async constraints=>{
          window.cameraRequests++;window.cameraConstraints=constraints;
          const c=document.createElement('canvas');c.width=image.naturalWidth;c.height=image.naturalHeight;
          const ctx=c.getContext('2d');ctx.drawImage(image,0,0);
          const stream=c.captureStream(12),track=stream.getVideoTracks()[0];window.cameraTracks.push(track);
          const timer=setInterval(()=>{if(track.readyState==='ended'){clearInterval(timer);return;}ctx.drawImage(image,0,0);},80);
          return stream;
        };
      },photo);
      await openPane('[aria-controls="pane-settings"]');await choose('Meer');await choose('Gegevens');
      await page.locator('#start').click();
      try{
        await page.waitForFunction(()=>document.querySelector('#stage').dataset.poseAssist==='associated'&&document.querySelector('#stage').dataset.earObservations==='2'&&!document.querySelector('#freeze').disabled,null,{timeout:55000});
        console.log('Face and Pose same-frame association: two estimated ear landmarks, no scalp or skull measurement.');
        await page.screenshot({path:`test-results/anatomiespiegel-head-pose-${kind}.png`});
        await page.locator('#freeze').click();
        assert(await page.evaluate(()=>window.cameraTracks.every(t=>t.readyState==='ended')&&!document.querySelector('video').srcObject));
        assert.equal(await page.locator('#stage').getAttribute('data-ear-observations'),'0');
        await page.locator('#stage-stop').click();
      }catch(error){console.log('Head-Pose diagnostic',await page.evaluate(()=>({status:document.querySelector('#status').textContent,pose:document.querySelector('#stage').dataset.poseAssist,ears:document.querySelector('#stage').dataset.earObservations,tracking:document.querySelector('#data').textContent})));throw error;}
    }
    if(kind==='chromium'&&width===320){
      await page.locator('#demo').click();await page.waitForFunction(()=>!document.querySelector('#freeze').disabled,null,{timeout:35000});await openPane('[aria-controls="pane-layers"]');if(await page.locator('#L_brain').isChecked())await choose('Hersenen');if(!await page.locator('#L_skull').isChecked())await choose('Schedel');await page.locator('#freeze').click();await page.locator('#lesson-atlas').click();
      await page.waitForURL(base+'/tools/anatomie/?structure=mandible');
      await page.waitForFunction(()=>window.__EAI_ANATOMY_UI_READY===true,null,{timeout:60000});
      await page.waitForFunction(()=>document.querySelector('.callout-layer.is-visible .callout')?.textContent.toLowerCase().includes('onderkaak'),null,{timeout:20000});
      assert(await page.locator('.header .eai-lab-link[href="/tools/anatomie/labs/anatomiespiegel/"]').isVisible());
      assert(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth<=3));
    }
    assert.deepEqual(errors,[],'Browser page errors');assert.deepEqual(legacyRequests,[],'No cached legacy UI files requested');
    assert.deepEqual(remote,[],'Remote camera/demo requests');
    await page.close();
  }
  console.log(`Anatomiespiegel ${kind}: demo, mobile, freeze, stop and local requests passed${kind==='chromium'?'; fake camera and denied permission passed':''}`);
}finally{await browser?.close();server.kill();}

