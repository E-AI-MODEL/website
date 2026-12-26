import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {resolve} from 'node:path';
import {mkdirSync,readFileSync} from 'node:fs';
const base='http://127.0.0.1:8795',root=resolve(process.argv[2]||'site-build'),kind=process.argv[3]||'chromium',url=base+'/tools/anatomie/labs/anatomiespiegel/?body=arm';
const server=spawn('python3',['-m','http.server','8795','--bind','127.0.0.1','--directory',root],{stdio:'ignore'});let browser;
const layers=['skeletal','muscular','cardiovascular','nervous'];
// Check actual compositor pixels, not just DOM counters. This is a coarse
// render sanity check (not image-based anatomical fidelity or physical pose).
async function compareStagePixels(page,before,after){
  return page.evaluate(async ({a,b})=>{
    const image=async data=>{const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const ctx=c.getContext('2d');ctx.drawImage(img,0,0);return {w:c.width,h:c.height,p:ctx.getImageData(0,0,c.width,c.height).data};};
    const x=await image(a),y=await image(b);if(x.w!==y.w||x.h!==y.h)throw Error('Stage screenshot size changed');
    let total=0,changed=0,noise=0;
    for(let j=48;j<Math.floor(y.h*.58);j++)for(let i=56;i<y.w-56;i++){
      const p=4*(j*y.w+i),right=p+4,down=p+4*y.w;total++;
      if(Math.max(...[0,1,2].map(k=>Math.abs(x.p[p+k]-y.p[p+k])))>38)changed++;
      if([right,down].every(q=>Math.max(...[0,1,2].map(k=>Math.abs(y.p[p+k]-y.p[q+k])))>85))noise++;
    }
    return {total,changed,ratio:changed/total,noiseRatio:noise/total};
  },{a:before.toString('base64'),b:after.toString('base64')});
}
try{
 let ready=false;for(let i=0;i<100;i++){try{ready=(await fetch(url)).ok;}catch{}if(ready)break;await new Promise(r=>setTimeout(r,100));}assert(ready);
 browser=kind==='webkit'?await webkit.launch({headless:true}):await chromium.launch({headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
 const page=await browser.newPage({viewport:{width:390,height:780},deviceScaleFactor:1,hasTouch:true});const errors=[],remote=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith(base+'/')&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))remote.push(r.url());});
 await page.addInitScript(()=>{window.cameraRequests=0;window.cameraTracks=[];if(!navigator.mediaDevices?.getUserMedia)return;const original=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);navigator.mediaDevices.getUserMedia=async c=>{window.cameraRequests++;window.cameraConstraints=c;const media=await original(c);window.cameraTracks.push(...media.getTracks());return media;};});
 const legacyRequests=[];
 await page.route(/\/labs\/anatomiespiegel\/(mirror-ui\.css|(?:mirror-ui|arm|arm-registration|head-registration|hand-registration|arm-deformation|atlas-guide)\.mjs)$/,request=>{legacyRequests.push(request.request().url());return request.abort();});
 // Verify the actual legacy bookmark navigation first, not just its HTML text.
 await page.goto(base+'/tools/anatomie/labs/anatomiespiegel/arm.html');
 await page.waitForURL(url,{timeout:15000});
 await page.waitForSelector(".glass-rail #arm-intro");assert(new URL(page.url()).searchParams.get("body")==="arm");assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight+1));assert.equal(await page.evaluate(()=>window.cameraRequests),0);
 mkdirSync('test-results',{recursive:true});
 // Record the real stage before and during the demo. Capture individual layers
 // with the stage visible so the artifact does not merely contain controls.
 await page.waitForFunction(()=>document.querySelector('#structure').options.length===4);assert((await page.locator('#atlas-guide').textContent()).includes('handpalm'));
 const stage=page.locator('#stage');
 const openPane=async(id)=>{const b=page.locator(id);if(await page.locator('#menu-peek').isVisible())await page.locator('#menu-peek').click();if(await b.getAttribute('aria-pressed')!=='true')await b.click();};
 const key=k=>page.locator('.glass-wheel [data-wheel-key="'+k+'"]');
 const chooseSelect=async(id,value)=>{if(id==='side'){await openPane('#glass-body');await key('side:'+value).click();await page.keyboard.press('Escape');return;}await openPane(id==='structure'?'[aria-controls="pane-layers"]':'[aria-controls="pane-settings"]');await key(id).click();await key(id+':'+value).click();};
 const checkLayer=async(id,want)=>{await openPane('[aria-controls="pane-layers"]');if((await page.locator('#'+id).isChecked())!==want)await key(id).click();};
 const inBounds=()=>page.evaluate(()=>[...document.querySelectorAll('.glass-wheel button:not([hidden]),.glass-wheel a:not([hidden])')].filter(e=>e.getClientRects().length).every(e=>{const b=e.getBoundingClientRect();return b.left>=-1&&b.right<=innerWidth+1&&b.top>=-1&&b.bottom<=innerHeight+1;}));
 const railInBounds=()=>page.evaluate(()=>[...document.querySelectorAll(".tool-rail button,.tool-rail a,.tool-rail summary")].filter(e=>e.getClientRects().length).every(e=>{const b=e.getBoundingClientRect();return b.left>=-1&&b.right<=innerWidth+1&&b.top>=-1&&b.bottom<=innerHeight+1;}));
 const initial=await stage.boundingBox();console.log('Arm fixed viewport',JSON.stringify(initial));assert(initial&&Math.abs(initial.width-390)<=1&&Math.abs(initial.height-780)<=1,'Arm camera must occupy the whole fixed screen');
 assert.equal(await page.locator('.tool-rail').count(),1);await openPane('#glass-body');assert(await key('body-1').isVisible());assert(await key('side:l').isVisible());assert(await key('side:r').isVisible());assert.equal(await key('side:r').getAttribute('aria-pressed'),'true');assert(await inBounds());await page.keyboard.press('Escape');
    assert(await page.evaluate(()=>[...document.querySelectorAll('button,select,input')].filter(e=>e.getClientRects().length).every(e=>e.closest('.tool-rail'))),'All visible controls must be inside one rail');
    assert(await page.locator('.rail-root').isVisible());assert(!(await page.locator('.rail-subhead').isVisible()));
    assert(await page.locator('.lab-nav').isHidden());assert(await page.locator('.rail-content').isHidden());
    assert(await page.locator('#side').isHidden());assert(await page.locator('.glass-primary').first().evaluate(e=>getComputedStyle(e).borderRadius==='50%'));
    assert(await page.evaluate(()=>[...document.styleSheets].some(s=>s.href?.match(/anatomiespiegel-mirror-ui\.[0-9a-f]{16}\.css$/))));
    await page.screenshot({path:`test-results/anatomiespiegel-arm-${kind}-idle-rail.png`});
    assert(await page.locator('#stage-stop').evaluate(e=>!!e.closest('.tool-rail')));
 assert(await page.locator('#structure').evaluate(e=>!!e.closest('.tool-rail')));

 await page.locator('#arm-intro').evaluate(el=>el.hidden=true);
 const empty=await stage.screenshot({path:`test-results/anatomiespiegel-arm-${kind}-empty.png`});
 await page.locator('#arm-intro').evaluate(el=>el.hidden=false);
 await page.locator('#demo').click();await page.waitForFunction(()=>Number(document.querySelector('#stage').dataset.visibleMeshes)>0,null,{timeout:45000});assert.equal(await stage.getAttribute('data-depth-mode'),'estimated-depth');await page.waitForFunction(()=>document.querySelector('#stage').dataset.handMode==='joined',null,{timeout:10000});await page.screenshot({path:`test-results/anatomiespiegel-arm-root-${kind}.png`});
 await page.locator('#freeze').click();assert.equal(await stage.getAttribute('data-hand-mode'),'joined');assert(await page.locator('#lesson-body').isVisible());
 await page.setViewportSize({width:568,height:320});await page.waitForFunction(()=>document.querySelector('#overlay').height===320);assert.equal(await stage.getAttribute('data-hand-mode'),'joined');assert(await railInBounds());
 await page.keyboard.press('Escape');await openPane('#glass-body');assert(await inBounds());assert(await key('body-0').isVisible());await page.keyboard.press('Escape');await openPane('#learn-tab');assert(await railInBounds());
 await page.screenshot({path:`test-results/anatomiespiegel-arm-hand-frozen-${kind}.png`});
 await page.setViewportSize({width:390,height:780});await page.waitForFunction(()=>document.querySelector('#overlay').height===780);
 await page.locator('#stage-stop').click();await page.locator('#demo').click();await page.waitForFunction(()=>document.querySelector('#stage').dataset.handMode==='joined',null,{timeout:45000});
 
 assert(await page.locator('#learn-tab').isHidden());
 assert(await page.locator('#menu-dial').isDisabled());await openPane('[aria-controls="pane-settings"]');await key('opacity').click();const slider=page.getByRole('slider',{name:'Doorzichtigheid'});await slider.focus();await page.keyboard.press('ArrowLeft');await page.keyboard.press('ArrowRight');assert(await slider.evaluate(e=>document.activeElement===e));assert(await page.locator('#pane-learn').isHidden());
 const before=(await stage.boundingBox()).height;await page.locator('#panel-toggle').click();const after=(await stage.boundingBox()).height;assert(Math.abs(after-before)<=1,'Rail open/close must not resize camera');const rail=await page.locator('.tool-rail').boundingBox();assert(rail&&rail.y>=0&&rail.y+rail.height<=780+1,'Single rail must stay in viewport while hidden');await page.waitForFunction(()=>document.querySelector('.lab-layout').dataset.menuHidden==='true');assert(await page.locator('#menu-peek').isVisible());assert(await page.locator('#menu-peek img[src="/assets/eai-logo.svg"]').isVisible());assert(await page.locator('#stage-stop').isHidden());await page.locator('#menu-peek').click();assert(await page.locator('#stage-stop').isVisible());await openPane('[aria-controls="pane-layers"]');await chooseSelect('structure','all');assert(await page.evaluate(()=>scrollY===0&&document.documentElement.scrollHeight<=innerHeight+1));
 for(const layer of layers)await checkLayer(layer,layer==='cardiovascular');
 await page.waitForFunction(()=>document.querySelector('#stage').dataset.visibleLayers==='cardiovascular');
 await page.locator('#freeze').click();assert(await page.locator('#lesson-body').isVisible());assert((await page.locator('#lesson-body').textContent()).includes('Bloedvaten'));
 assert.equal(await stage.getAttribute('data-visible-layers'),'cardiovascular');assert.equal(await page.locator('#structure').inputValue(),'all');
 await page.keyboard.press('Escape');await openPane('#learn-tab');assert.equal(await stage.getAttribute('data-visible-layers'),'cardiovascular');
 await page.screenshot({path:`test-results/anatomiespiegel-arm-${kind}-freeze.png`});
 await page.setViewportSize({width:780,height:390});await page.waitForFunction(()=>document.querySelector('#overlay').height===390&&document.querySelector('#stage').dataset.visibleLayers==='cardiovascular');
 assert.equal(await page.locator('#structure').inputValue(),'all');assert((await page.locator('#lesson-body').textContent()).includes('Bloedvaten'));
 await page.screenshot({path:`test-results/anatomiespiegel-arm-${kind}-freeze-landscape.png`});await page.setViewportSize({width:390,height:780});await page.waitForFunction(()=>document.querySelector('#overlay').height===780);
 await page.locator('#stage-stop').click();assert(await page.locator('#learn-tab').isHidden());
 await page.locator('#demo').click();await page.waitForFunction(()=>Number(document.querySelector('#stage').dataset.visibleMeshes)>0,null,{timeout:45000});await openPane('[aria-controls="pane-layers"]');
 for(const layer of layers){
   for(const other of layers)await checkLayer(other,layer===other);
   await page.waitForFunction(layer=>document.querySelector('#stage').dataset.visibleLayers===layer,layer);
   const stageBox=await stage.boundingBox();assert(stageBox&&stageBox.y>=-1&&stageBox.y+stageBox.height<=780+1,'Camera stage must remain visible while controls scroll');
   const img=await stage.screenshot({path:`test-results/anatomiespiegel-arm-${kind}-${layer}.png`});
   const pixels=await compareStagePixels(page,empty,img);console.log(`Stage pixel check ${kind} ${layer}`,JSON.stringify(pixels));
   assert(pixels.changed>=45,`Layer ${layer} must visibly alter rendered pixels`);
   assert(pixels.ratio<.65&&pixels.noiseRatio<.20,`Layer ${layer} rendering looks unexpectedly noisy`);
 }
 await chooseSelect('structure','Radius');await page.waitForFunction(()=>Number(document.querySelector('#stage').dataset.visibleMeshes)>0&&document.querySelector('#stage').dataset.visibleLayers==='skeletal');assert((await page.locator('#atlas-structure').getAttribute('href')).endsWith('radius-r'));
 await chooseSelect('side','l');assert((await page.locator('#atlas-structure').getAttribute('href')).endsWith('radius-l'));await chooseSelect('structure','all');await page.waitForFunction(()=>Number(document.querySelector('#stage').dataset.visibleMeshes)>0);
 for(const layer of layers)await checkLayer(layer,true);await page.waitForFunction(()=>document.querySelector('#stage').dataset.visibleLayers==='cardiovascular,muscular,nervous,skeletal');
 assert(await inBounds());assert(await page.locator('.rail-root').isVisible());await stage.screenshot({path:`test-results/anatomiespiegel-arm-${kind}-combined.png`});await page.screenshot({path:`test-results/anatomiespiegel-arm-${kind}.png`});
 assert.equal(await page.evaluate(()=>window.cameraRequests),0);await page.locator('#stage-stop').click();assert.equal(await stage.getAttribute('data-visible-meshes'),'0');
 if(kind==='chromium'){await openPane('[aria-controls="pane-settings"]');await chooseSelect('camera','user');await page.locator('#start').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Geen betrouwbare armregistratie')||/Arm gevolgd|Arm en hand gevolgd/.test(document.querySelector('#status').textContent),null,{timeout:50000});assert.equal(await page.evaluate(()=>window.cameraConstraints.audio),false);assert(await page.evaluate(()=>window.cameraTracks.some(t=>t.readyState==='live'&&t.kind==='video')));await page.locator('#stage-stop').click();assert(await page.evaluate(()=>window.cameraTracks.every(t=>t.readyState==='ended')&&!document.querySelector('video').srcObject));}
 // Feed identical licensed prerecorded pixels through the real VIDEO model path.
 // This is a camera-stream simulation, not direct hardware or anatomical validation.
 const photo=readFileSync(new URL('./anatomiespiegel_arm/fixtures/warrior.jpg',import.meta.url)).toString('base64');
 await page.evaluate(async data=>{
   const image=new Image();image.src='data:image/jpeg;base64,'+data;await image.decode();
   navigator.mediaDevices.getUserMedia=async constraints=>{
     window.cameraConstraints=constraints;window.cameraRequests++;
     const c=document.createElement('canvas');c.width=image.naturalWidth;c.height=image.naturalHeight;
     const ctx=c.getContext('2d');ctx.drawImage(image,0,0);
     const stream=c.captureStream(12),track=stream.getVideoTracks()[0];window.cameraTracks.push(track);
     const timer=setInterval(()=>{if(track.readyState==='ended'){clearInterval(timer);return;}ctx.drawImage(image,0,0);},80);
     return stream;
   };
 },photo);
 await openPane('[aria-controls="pane-settings"]');await chooseSelect('camera','environment');await chooseSelect('side','r');await page.locator('#start').click();
 await page.waitForFunction(()=>/Arm gevolgd|Arm en hand gevolgd/.test(document.querySelector('#status').textContent)&&Number(document.querySelector('#stage').dataset.visibleMeshes)>0,null,{timeout:55000});
 assert.equal(await page.evaluate(()=>window.cameraConstraints.audio),false);
 await stage.screenshot({path:`test-results/anatomiespiegel-arm-${kind}-prerecorded-positive.png`});
 await openPane('[aria-controls="pane-layers"]');await chooseSelect('structure','Ulna');
 try{await page.waitForFunction(()=>document.querySelector('#stage').dataset.visibleLayers==='skeletal'&&!document.querySelector('#freeze').disabled);}catch(error){console.log('Arm selection diagnostic',await page.evaluate(()=>({status:document.querySelector('#status').textContent,handMode:document.querySelector('#stage').dataset.handMode,visible:document.querySelector('#stage').dataset.visibleLayers,ready:document.querySelector('video').readyState,paused:document.querySelector('video').paused,freeze:document.querySelector('#freeze').disabled})));await page.screenshot({path:`test-results/anatomiespiegel-arm-selection-failure-${kind}.png`});throw error;}
 assert(await page.locator('#learn-tab').isHidden());await page.locator('#freeze').click();
 assert(await page.evaluate(()=>window.cameraTracks.every(t=>t.readyState==='ended')&&!document.querySelector('video').srcObject));
 assert.equal(await page.locator('#structure').inputValue(),'Ulna');assert((await page.locator('#lesson-body').textContent()).includes('Ellepijp'));assert((await page.locator('#lesson-atlas').getAttribute('href')).endsWith('ulna-r'));
 await page.keyboard.press('Escape');await openPane('#learn-tab');assert.equal(await page.locator('#structure').inputValue(),'Ulna');assert(await page.locator('#lesson-body').isVisible());assert(await page.locator('#pane-learn').evaluate(e=>getComputedStyle(e).backgroundColor==='rgba(0, 0, 0, 0)'));
 await page.locator('#stage-stop').click();assert(await page.locator('#learn-tab').isHidden());assert.equal(await stage.getAttribute('data-visible-meshes'),'0');
 console.log('Preregistered public still through real VIDEO mode: positive overlay; released tracks.');
 // Independently exercise hand recognition on licensed real stills through
 // the actual camera-stream path, not through the synthetic landmarks/demo.
 async function useHandFixture(file,facing,expectedMode,width,height){
   const data=readFileSync(new URL('./anatomiespiegel_arm/fixtures/'+file,import.meta.url)).toString('base64');
   await page.setViewportSize({width,height});
   await page.evaluate(async data=>{
     const image=new Image();image.src='data:image/jpeg;base64,'+data;await image.decode();
     navigator.mediaDevices.getUserMedia=async constraints=>{
       window.cameraConstraints=constraints;window.cameraRequests++;
       const c=document.createElement('canvas');c.width=image.naturalWidth;c.height=image.naturalHeight;
       const ctx=c.getContext('2d');ctx.drawImage(image,0,0);
       const stream=c.captureStream(12),track=stream.getVideoTracks()[0];window.cameraTracks.push(track);
       const timer=setInterval(()=>{if(track.readyState==='ended'){clearInterval(timer);return;}ctx.drawImage(image,0,0);},80);
       return stream;
     };
   },data);
   await openPane('[aria-controls="pane-layers"]');await chooseSelect('structure','all');for(const layer of layers)await checkLayer(layer,layer==='skeletal');
   await openPane('[aria-controls="pane-settings"]');await chooseSelect('camera',facing);await chooseSelect('side','r');await page.locator('#start').click();
   try{
     await page.waitForFunction(mode=>document.querySelector('#stage').dataset.handMode===mode&&document.querySelector('#stage').dataset.handSide==='r'&&!document.querySelector('#freeze').disabled,expectedMode,{timeout:55000});
     await stage.screenshot({path:`test-results/anatomiespiegel-arm-real-${expectedMode}-${facing}-${kind}.png`});
     await page.locator('#freeze').click();assert.equal(await stage.getAttribute('data-hand-mode'),expectedMode);
     assert(await page.evaluate(()=>window.cameraTracks.every(t=>t.readyState==='ended')&&!document.querySelector('video').srcObject));
     await page.locator('#stage-stop').click();
   }catch(error){console.log('Real hand fixture diagnostic',file,facing,await page.evaluate(()=>({status:document.querySelector('#status').textContent,handMode:document.querySelector('#stage').dataset.handMode,side:document.querySelector('#stage').dataset.handSide,visible:document.querySelector('#stage').dataset.visibleLayers})));await page.screenshot({path:`test-results/anatomiespiegel-arm-real-${expectedMode}-failure-${facing}-${kind}.png`});throw error;}
 }
 await useHandFixture('wave-hand.jpg','environment','hand-only',451,650);
 await useHandFixture('wave-hand.jpg','user','hand-only',451,650);
 await useHandFixture('wave-upper.jpg','environment','joined',650,578);
 console.log('Hand-only rear/front and combined rear prerecorded positive model inference; no physical webcam measurement.');

 assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);assert.deepEqual(legacyRequests,[]);console.log('Arm demo: actual atlas render pixel sanity, four layers, both sides, visible mobile stage and local requests. Actual prerecorded pixel pose inference and fake-camera lifecycle; no physical camera or tissue fidelity validated.');
}finally{await browser?.close();server.kill();}


