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
    const errors=[],remote=[];page.setDefaultTimeout(90000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(!r.url().startsWith(base+'/')&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:')) remote.push(r.url());});
    await page.addInitScript(()=>{
      window.cameraRequests=0;window.cameraTracks=[];
      if(!navigator.mediaDevices?.getUserMedia)return;
      const original=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia=async constraints=>{window.cameraRequests++;window.cameraConstraints=constraints;if(window.denyTestCamera)throw new DOMException('Denied test','NotAllowedError');const stream=await original(constraints);window.cameraTracks.push(...stream.getTracks());return stream;};
    });
    const legacyRequests=[];
    await page.route(/\/labs\/anatomiespiegel\/(mirror-ui\.css|(?:mirror-ui|body|arm-registration|head-registration|arm-deformation)\.mjs)$/,request=>{legacyRequests.push(request.request().url());return request.abort();});
    // The whole trunk on two sizes; on the others its files are missing, which must
    // never stop the head, arms, hands or menu.
    const whole=width===390||width===1280;if(!whole)await page.route(/\/arm\/(torso|legs)-[a-z]+\.glb$/,r=>r.abort());
    await page.goto(base+path);
    await page.waitForSelector('.menu-ready');
    const tab=async name=>{const b=page.locator('#tab-'+name);if(await b.getAttribute('aria-expanded')!=='true')await b.click();assert(await page.locator('#tray').isVisible());};
    const chip=id=>page.locator('label.chip:has(#'+id+')').click();
    const val=id=>page.locator('#'+id).evaluate(e=>Number(e.value));
    // A real hit test: visible in the DOM is not enough, a finger must reach it.
    const reachable=selector=>page.evaluate(q=>[...document.querySelectorAll(q)].filter(e=>e.getClientRects().length&&!e.disabled&&getComputedStyle(e).visibility==='visible').map(e=>{const b=e.getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2;return {id:e.id||e.textContent.trim(),ok:b.left>=-1&&b.top>=-1&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1&&!!document.elementFromPoint(x,y)?.closest(q)};}).filter(r=>!r.ok).map(r=>r.id),selector);
    const initial=await page.locator('#stage').boundingBox();assert(initial&&Math.abs(initial.width-width)<=1&&Math.abs(initial.height-height)<=1,'Camera must occupy the entire fixed screen');

    // Start screen: only the choices that matter now, all within reach.
    assert.equal(await page.evaluate(()=>window.cameraRequests),0);
    assert(await page.locator('#start-screen').isVisible());assert(await page.locator('.tool-rail').isHidden());
    assert.deepEqual(await reachable('.start-screen button,.start-screen a'),[]);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight+1),'Document overflow');
    await page.waitForFunction(()=>document.querySelector('#gl').width>300||document.querySelector('#gl').style.opacity==='1',null,{timeout:35000});
    await page.screenshot({path:`test-results/anatomiespiegel-start-${kind}-${width}.png`});
    await page.locator('#demo').click();
    await page.waitForFunction(()=>document.querySelector('#modebadge').textContent.includes('Demo')&&!document.querySelector('#freeze').disabled,null,{timeout:35000});
    assert.equal(await page.evaluate(()=>window.cameraRequests),0);
    assert(await page.locator('#start-screen').isHidden());assert.deepEqual(await reachable('.dock button,.quick button'),[]);
    assert(await page.locator('#tab-learn').isHidden(),'No lesson during camera or demo');

    // Regression 26 December: hiding the menu lost the logo and left no way back.
    const logo=await page.locator('#panel-toggle').boundingBox();
    for(let i=0;i<3;i++){
      await page.mouse.click(logo.x+logo.width/2,logo.y+logo.height/2);
      await page.waitForFunction(()=>document.querySelector('.lab-layout').dataset.menuHidden==='true'&&getComputedStyle(document.querySelector('#dock-bar')).visibility==='hidden');
      assert.deepEqual(await page.locator('#panel-toggle').boundingBox(),logo,'The logo must stay where it was tapped');
      assert.deepEqual(await reachable('#panel-toggle'),[]);
      assert(await page.locator('#panel-toggle img[src="/assets/eai-logo.svg"]').evaluate(e=>e.complete&&e.naturalWidth>0));
      await page.mouse.click(logo.x+logo.width/2,logo.y+logo.height/2);
      await page.waitForFunction(()=>getComputedStyle(document.querySelector('#dock-bar')).visibility==='visible');
      assert.deepEqual(await reachable('.dock button'),[]);
    }
    // Tapping the picture is the second way out and back.
    await page.mouse.click(20,60);assert.equal(await page.locator('.lab-layout').getAttribute('data-menu-hidden'),'true');
    await page.mouse.click(20,60);assert.equal(await page.locator('.lab-layout').getAttribute('data-menu-hidden'),'false');

    // One tap, one layer; everything together switches to a readable style and back.
    const preset=k=>page.locator('.quick [data-preset='+k+']').click(),on=()=>page.evaluate(()=>['skull','muscles','organs','brain','vessels','nerves','eyes'].filter(k=>document.querySelector('#L_'+k).checked).join());
    await preset('muscles');assert.equal(await on(),'muscles');await preset('all');assert.equal(await on(),'skull,muscles,organs,brain,vessels,nerves,eyes');assert.equal(await page.locator('[data-style=xray]').getAttribute('aria-pressed'),'true');
    await preset('skull');assert.equal(await on(),'skull');assert.equal(await page.locator('[data-style=solid]').getAttribute('aria-pressed'),'true');assert.equal(await page.locator('.quick [data-preset=skull]').getAttribute('aria-pressed'),'true');

    // One app: head, torso, both arms and both hands share one picture and one layer choice.
    assert.equal(await page.locator('.start-screen nav,[href*="body="]').count(),0,'No separate modes');
    await page.waitForFunction(()=>{const d=document.querySelector('#stage').dataset;return d.head==='true'&&d.arms.length===3&&d.hands.length===3;},null,{timeout:60000});
    if(whole)await page.waitForFunction(()=>document.querySelector('#stage').dataset.torso==='true',null,{timeout:60000});
    if(whole){await preset('organs');await page.waitForFunction(()=>{const d=document.querySelector('#stage').dataset;return d.torso==='true'&&d.head==='false'&&d.arms===''&&d.hands==='';},null,{timeout:45000});await page.screenshot({path:`test-results/anatomiespiegel-organs-${kind}-${width}.png`});}
    await preset('vessels');await page.waitForFunction(()=>{const d=document.querySelector('#stage').dataset;return d.head==='false'&&d.arms.length===3&&d.hands==='';},null,{timeout:45000});
    await preset('nerves');assert.equal(await on(),'brain,nerves','Brain and nerves are one system');await page.waitForFunction(()=>{const d=document.querySelector('#stage').dataset;return d.head==='true'&&d.arms.length===3&&d.hands==='';},null,{timeout:45000});await preset('skull');
    await page.waitForFunction(()=>document.querySelector('#stage').dataset.arms.length===3);
    await page.screenshot({path:`test-results/anatomiespiegel-body-${kind}-${width}.png`});

    // Direct manipulation, handles, reset and the way out.
    await tab('fit');assert(await page.locator('.dock').isHidden());assert.deepEqual(await reachable('#fit-done,#fitreset,#fit-more'),[]);
    await page.waitForFunction(()=>!document.querySelector('#fit-handles').hidden);
    // An empty spot moves the chosen part; touching the trunk would move the body.
    const at=[30,34];await page.locator('#fit-target + .seg [data-value=head]').click();await page.mouse.move(...at);await page.mouse.down();await page.mouse.move(at[0]+24,at[1]+12,{steps:4});await page.mouse.up();
    assert(await val('fx')>0&&await val('fy')<0,'The model follows the finger');
    await page.locator('#fitreset').click();if(width===390){await page.mouse.move(195,400);await page.mouse.down();await page.mouse.move(215,400,{steps:3});await page.mouse.up();assert(await val('ax')>0,'Touching the trunk moves the body');assert.equal(await val('fx'),0);await page.locator('#fitreset').click();await page.locator('#fit-target + .seg [data-value=head]').click();}
    await page.mouse.move(...at);await page.mouse.down();await page.mouse.move(at[0]+24,at[1]+12,{steps:4});await page.mouse.up();
    const before=await val('fs');
    await page.locator('#stage').evaluate((el,[x,y])=>{const f=(t,id,X,Y)=>el.dispatchEvent(new PointerEvent(t,{pointerId:id,clientX:X,clientY:Y,bubbles:true,cancelable:true,pointerType:'touch'}));f('pointerdown',71,x,y);f('pointerdown',72,x+60,y);f('pointermove',72,x+75,y);f('pointerup',71,x,y);f('pointerup',72,x+75,y);},at);
    assert(await val('fs')>before*1.1,'Pinching resizes the model');
    const crown=page.locator('[data-handle="top"]');await crown.focus();await page.keyboard.press('ArrowUp');assert(await val('ft')>0,'The crown handle also works from the keyboard');
    await page.screenshot({path:`test-results/anatomiespiegel-align-${kind}-${width}.png`});
    await page.locator('#fit-more').click();assert(await page.locator('#fc').isVisible());assert.deepEqual(await reachable('#fit-done'),[],'Done stays in view');
    await page.locator('#fitreset').click();assert.deepEqual([await val('fs'),await val('fx'),await val('fy'),await val('ft')],[1,0,0,0]);
    await page.locator('#fit-done').click();assert(await page.locator('.dock').isVisible());assert(await page.locator('#fit-handles').isHidden());

    await tab('view');const opacity=page.getByRole('slider',{name:'Model zichtbaar'});await opacity.focus();await page.keyboard.press('End');
    await page.waitForFunction(()=>Number(document.querySelector('#gl').style.opacity)===1);assert(await opacity.evaluate(e=>document.activeElement===e));
    await page.keyboard.press('Escape');assert(await page.locator('#tray').isHidden());
    await tab('layers');await chip('L_brain');assert((await page.locator('#layer-info').textContent()).includes('achter de botten'),'Explain why nothing seems to change');await chip('L_skull');
    assert(await page.locator('#L_brain').isChecked());assert(!(await page.locator('#L_skull').isChecked()));
    await page.screenshot({path:`test-results/anatomiespiegel-layers-${kind}-${width}.png`});
    await page.locator('#freeze').click();
    await page.waitForFunction(()=>document.querySelector('#modebadge').textContent.includes('Modelpose'));
    assert.equal(await page.evaluate(()=>!!document.querySelector('video').srcObject),false);
    assert(await page.locator('#lesson-body').isVisible());assert((await page.locator('#lesson-body').textContent()).includes('Hersenen'));
    assert(await page.locator('#tab-fit').isHidden());assert(await page.locator('#resume').isVisible());assert.deepEqual(await reachable('.dock button'),[]);
    await page.screenshot({path:`test-results/anatomiespiegel-${kind}-${width}.png`});
    await page.locator('#stage-stop').click();
    assert(await page.locator('#start').isVisible());assert(await page.locator('.tool-rail').isHidden());
    if(kind==='chromium'&&width===1280){
      await page.evaluate(()=>window.denyTestCamera=true);
      await page.locator('#start').click();
      await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Geen cameratoegang'));
      assert(await page.locator('#start-status').isVisible(),'The refusal is shown where the person is looking');
      assert.equal(await page.evaluate(()=>!!document.querySelector('video').srcObject),false);
      await page.evaluate(()=>window.denyTestCamera=false);
      await page.locator('#start').click();
      await page.waitForFunction(()=>document.querySelector('#modebadge').textContent.includes('Camera actief'),null,{timeout:50000});
      assert(await page.evaluate(()=>window.cameraTracks.some(t=>t.kind==='video'&&t.readyState==='live')));
      assert.equal(await page.evaluate(()=>window.cameraConstraints.audio),false);
      // Same live anatomy while the separate product engine reports camera-space positions.
      await page.route('**/fruitscan/?mirror=2',route=>route.fulfill({contentType:'text/html',body:`<video id="v" autoplay playsinline muted></video><script>
       const bridge=parent.eaiProductSession;const clone=bridge.borrow(window);parent.productHandBridge=typeof bridge.handFrame==='function';
       parent.productBorrowed=clone;document.querySelector('#v').srcObject=clone;
       bridge.present(window,[],'loading');
       setTimeout(()=>setInterval(()=>bridge.present(window,[{id:'fruit',name:'Banaan',anchor:[.25,.4],properties:[{name:'Kalium',detail:'ref.'}],condition:{label:'Geel',parts:[0,1],colours:['#73d3ad','#f4d276']}}],'ready'),100),300);
      </script>`}));
      const requests=await page.evaluate(()=>cameraRequests);
      await page.locator('#products-mode').click();
      await page.locator('#product-labels .product-caption').waitFor();
      assert.equal(await page.locator('#product-labels .product-caption strong').textContent(),'Banaan?');
      assert.equal(await page.locator('#product-labels .product-caption strong').getAttribute('aria-label'),'Mogelijk Banaan');
      assert(await page.evaluate(()=>productBorrowed.active&&cameraTracks.some(t=>t.readyState==='live')&&document.querySelector('#video').srcObject.active));
      assert(await page.evaluate(()=>productHandBridge&&eaiProductSession.handFrame(window)===null),'hand snapshots require the same current product iframe');
      assert(await page.locator('.tool-rail').isVisible());
      assert.equal(await page.locator('#products-mode').getAttribute('aria-pressed'),'true');
      assert.equal(await page.locator('#products-mode').getAttribute('data-state'),'ready');
      assert.equal(await page.locator('.lab-layout').getAttribute('data-camera-mode'),'live');
      assert.equal(await page.locator('#stage').getAttribute('data-camera-painted'),'true');
      assert.equal(await page.evaluate(()=>cameraRequests),requests);
      const mark=await page.locator('.product-mark').evaluate(e=>({x:parseFloat(e.style.left),y:parseFloat(e.style.top),w:document.querySelector('#stage').clientWidth,vw:document.querySelector('#video').videoWidth,vh:document.querySelector('#video').videoHeight,h:document.querySelector('#stage').clientHeight,flip:document.querySelector('#stage').classList.contains('mirrored')}));
      const scale=Math.max(mark.w/mark.vw,mark.h/mark.vh),raw=(mark.w-mark.vw*scale)/2+.25*mark.vw*scale;
      assert(Math.abs(mark.x-(mark.flip?mark.w-raw:raw))<1);
      await page.locator('#products-mode').click();await page.locator('#product-frame').waitFor({state:'detached'});
      assert(await page.evaluate(()=>!productBorrowed.active&&cameraTracks.some(t=>t.readyState==='live')));
      assert.equal(await page.locator('#product-labels .product-mark').count(),0);
      assert.equal(await page.evaluate(()=>cameraRequests),requests);
      await page.locator('#products-mode').click();await page.locator('#product-labels .product-caption').waitFor();
      assert.equal(await page.locator('#product-labels .product-caption strong').textContent(),'Banaan?');
      assert.equal(await page.locator('#product-labels .product-caption strong').getAttribute('aria-label'),'Mogelijk Banaan');
      await page.locator('#stage-stop').click();await page.waitForFunction(()=>document.querySelector('.lab-layout').dataset.cameraMode==='idle');
      assert(await page.evaluate(()=>!productBorrowed.active&&cameraTracks.every(t=>t.readyState==='ended')));
      assert.equal(await page.evaluate(()=>cameraRequests),requests);
      console.log('PASS concurrent anatomy and product overlay, selfie crop, one physical camera, toggle and stop release clone');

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
      await page.locator('#start').click();await page.waitForFunction(()=>document.querySelector('#modebadge').textContent.includes('Camera actief'),null,{timeout:55000});
      await tab('layers');if(!await page.locator('#L_skull').isChecked())await chip('L_skull');await page.keyboard.press('Escape');
      // Nobody opens Uitlijnen: the app calibrates itself on an ordinary frame.
      try{await page.waitForFunction(()=>document.querySelector('#stage').dataset.measured?.includes('oren'),null,{timeout:60000});}catch(error){try{console.log('Calibration diagnostic',JSON.stringify(await page.evaluate(()=>({...document.querySelector('#stage').dataset,status:document.querySelector('#status').textContent}))));}catch(diagnostic){console.log('Calibration page unavailable',diagnostic.message);}throw error;}
      console.log(`${process.env.GITHUB_ACTIONS?'::notice::':''}Anatomiespiegel ${kind} automatic calibration: ${await page.locator('#stage').getAttribute('data-measured')}`);
      assert.equal(await page.locator('#stage').getAttribute('data-pose-allocations'),'1','One Pose instance for body and automatic calibration');
      if(kind==='webkit'){
        // Exercise the product bridge on the same simulated camera as the real
        // face-and-body pipeline; no second physical camera or model is started.
        await page.route('**/fruitscan/?mirror=2',route=>route.fulfill({contentType:'text/html',body:`<video autoplay playsinline muted></video><script>
          const bridge=parent.eaiProductSession, clone=bridge.borrow(window);
          parent.webkitProductClone=clone;
          if(clone){document.querySelector('video').srcObject=clone;bridge.present(window,[{id:'fruit',name:'Banaan',anchor:[.25,.4],properties:[],condition:{label:'',parts:[],colours:[]}}],'ready');}
        </script>`}));
        const requests=await page.evaluate(()=>cameraRequests);
        await page.locator('#products-mode').click();
        await page.locator('#product-labels .product-caption').waitFor();
        assert(await page.evaluate(()=>webkitProductClone.active&&cameraTracks.some(t=>t.readyState==='live')));
        assert.equal(await page.locator('#stage').getAttribute('data-pose-allocations'),'1');
        await page.locator('#products-mode').click();
        await page.locator('#product-frame').waitFor({state:'detached'});
        assert(await page.evaluate(()=>!webkitProductClone.active&&cameraTracks.some(t=>t.readyState==='live')));
        assert.equal(await page.evaluate(()=>cameraRequests),requests);
        console.log('PASS WebKit camera clone, product toggle and unchanged Pose instance');
      }
      await tab('layers');if(!await page.locator('#L_skull').isChecked())await chip('L_skull');if(await page.locator('#L_brain').isChecked())await chip('L_brain');
      await tab('view');await page.locator('#pane-view summary').click();await chip('showdata');
      try{
        await page.waitForFunction(()=>document.querySelector('#stage').dataset.poseAssist==='associated'&&document.querySelector('#stage').dataset.earObservations==='2'&&!document.querySelector('#freeze').disabled,null,{timeout:55000});
        console.log('Face and Pose same-frame association: two estimated ear landmarks, no scalp or skull measurement.');
        await page.screenshot({path:`test-results/anatomiespiegel-head-pose-${kind}.png`});
        // Align on a real photograph: still picture, measured crown/ears, then resume.
        await chip('showdata');await tab('fit');
        await page.waitForFunction(()=>document.querySelector('#stage').dataset.measured,null,{timeout:55000});
        const measured=await page.locator('#stage').getAttribute('data-measured');
        console.log(`${process.env.GITHUB_ACTIONS?'::notice::':''}Anatomiespiegel ${kind} photo measurement: ${measured}`);
        assert(measured.includes('kin')&&measured.includes('oren'),'Face and ear points must drive the alignment');
        assert.equal(await page.locator('#stage').getAttribute('data-pose-allocations'),'1','Manual calibration reuses the same Pose instance');
        assert(!measured.includes('kruin'),'Hair must not be taken for a bare crown');
        assert(await page.evaluate(()=>document.querySelector('video').paused&&window.cameraTracks.some(t=>t.readyState==='live')));
        await page.screenshot({path:`test-results/anatomiespiegel-aligned-${kind}.png`});
        await page.locator('#fit-done').click();await page.waitForFunction(()=>!document.querySelector('video').paused);
        await page.waitForFunction(()=>!document.querySelector('#freeze').disabled);
        await page.locator('#freeze').click();
        assert(await page.evaluate(()=>window.cameraTracks.every(t=>t.readyState==='ended')&&!document.querySelector('video').srcObject));
        assert.equal(await page.locator('#stage').getAttribute('data-ear-observations'),'0');
        await page.locator('#stage-stop').click();
      }catch(error){console.log('Head-Pose diagnostic',await page.evaluate(()=>({status:document.querySelector('#status').textContent,pose:document.querySelector('#stage').dataset.poseAssist,ears:document.querySelector('#stage').dataset.earObservations,tracking:document.querySelector('#data').textContent})));throw error;}
    }
    if(kind==='chromium'&&width===320){
      await page.locator('#demo').click();await page.waitForFunction(()=>!document.querySelector('#freeze').disabled,null,{timeout:35000});await tab('layers');if(await page.locator('#L_brain').isChecked())await chip('L_brain');if(!await page.locator('#L_skull').isChecked())await chip('L_skull');await page.locator('#freeze').click();await page.locator('#lesson-atlas').click();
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

