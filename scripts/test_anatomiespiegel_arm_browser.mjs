import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {resolve} from 'node:path';
import {mkdirSync,readFileSync} from 'node:fs';
const base='http://127.0.0.1:8795',root=resolve(process.argv[2]||'site-build'),kind=process.argv[3]||'chromium',url=base+'/tools/anatomie/labs/anatomiespiegel/';
const server=spawn('python3',['-m','http.server','8795','--bind','127.0.0.1','--directory',root],{stdio:'ignore'});let browser;
// Arms and hands inside the one app, on licensed prerecorded photographs that run
// through the real camera path. No physical camera and no anatomical validation.
const note=t=>console.log((process.env.GITHUB_ACTIONS?'::notice::':'')+`Anatomiespiegel ${kind}: ${t}`);
try{
 let ready=false;for(let i=0;i<100;i++){try{ready=(await fetch(url)).ok;}catch{}if(ready)break;await new Promise(r=>setTimeout(r,100));}assert(ready);
 browser=kind==='webkit'?await webkit.launch({headless:true}):await chromium.launch({headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
 mkdirSync('test-results',{recursive:true});
 const page=await browser.newPage({viewport:{width:600,height:600},deviceScaleFactor:1,hasTouch:true}),errors=[],remote=[];page.setDefaultTimeout(90000);
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.text().includes('Anatomiespiegel'))console.log('Page:',m.text().slice(0,300));});page.on('request',r=>{if(!r.url().startsWith(base+'/')&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))remote.push(r.url());});
 // Old bookmarks of the former arm page open the same app.
 await page.goto(url+'arm.html');await page.waitForURL(url,{timeout:15000});await page.waitForSelector('.menu-ready #start-screen');
 await page.goto(url+'?body=arm');await page.waitForSelector('.menu-ready #start-screen');assert.equal(await page.locator('#start-screen nav').count(),0);
 const state=()=>page.evaluate(()=>({...document.querySelector('#stage').dataset,status:document.querySelector('#status').textContent,mirrored:document.querySelector('#stage').classList.contains('mirrored')}));
 const until=async(what,test,timeout=60000)=>{try{await page.waitForFunction(test,null,{timeout});}catch(error){console.log('Diagnostic',what,JSON.stringify(await state()));await page.screenshot({path:`test-results/anatomiespiegel-arm-failure-${kind}.png`});throw error;}};
 const preset=k=>page.locator(`.quick [data-preset=${k}]`).click();
 async function film(file,facing,width,height){
  const data=readFileSync(new URL('./anatomiespiegel_arm/fixtures/'+file,import.meta.url)).toString('base64');
  await page.setViewportSize({width,height});
  await page.evaluate(async({data,facing})=>{
   const image=new Image();image.src='data:image/jpeg;base64,'+data;await image.decode();window.cameraTracks=window.cameraTracks||[];window.cameraWishes=[];
   // WebKit may recreate this object and drop the stand-in, unless it is kept.
   window.keptDevices=navigator.mediaDevices;
   window.keptDevices.getUserMedia=async constraints=>{
    window.cameraWishes.push(constraints);
    const c=document.createElement('canvas');c.width=image.naturalWidth;c.height=image.naturalHeight;const ctx=c.getContext('2d');ctx.drawImage(image,0,0);
    const stream=c.captureStream(12),track=stream.getVideoTracks()[0];window.cameraTracks.push(track);
    const timer=setInterval(()=>{if(track.readyState==='ended'){clearInterval(timer);return;}ctx.drawImage(image,0,0);},80);return stream;
   };
  },{data,facing});
  await page.locator('#start').click();await until('camera',()=>document.querySelector('.lab-layout').dataset.cameraMode==='live');
 }
 const stopped=()=>page.evaluate(()=>window.cameraTracks.every(t=>t.readyState==='ended')&&!document.querySelector('video').srcObject);

 // A whole arm, found by itself: nobody has to choose a body part or a side.
 await film('warrior.jpg','user',600,600);
 await until('arm',()=>document.querySelector('#stage').dataset.arms!=='');note('arm photo '+JSON.stringify(await state()));
 await page.screenshot({path:`test-results/anatomiespiegel-arm-${kind}.png`});
 for(const layer of ['muscles','vessels','nerves','skull']){await preset(layer);await until('layer '+layer,()=>document.querySelector('#stage').dataset.arms!=='');await page.screenshot({path:`test-results/anatomiespiegel-arm-${kind}-${layer}.png`});}
 // The trunk with its organs, on the same photograph and without choosing anything.
 await preset('organs');await until('torso',()=>{const d=document.querySelector('#stage').dataset;return d.layers==='organs'&&d.torso==='true';});await page.screenshot({path:`test-results/anatomiespiegel-torso-${kind}.png`});note('torso photo '+JSON.stringify(await state()));await preset('skull');await until('arm after organs',()=>{const d=document.querySelector('#stage').dataset;return d.layers==='skull'&&d.arms!=='';});
 // The arm can be corrected by hand on a still picture.
 await page.locator('#tab-fit').click();await until('still picture',()=>document.querySelector('video').paused);await until('arm offered',()=>{const b=document.querySelector('#fit-target + .seg [data-value=arm]');return b&&!b.hidden;});
 if(await page.locator('#fit-target + .seg').isVisible())await page.locator('#fit-target + .seg [data-value=arm]').click();
 await page.locator('#fit-more').click();const ax=page.locator('#ax');await ax.focus();await page.keyboard.press('ArrowRight');assert(Number(await ax.inputValue())>0);
 await page.locator('#fitreset').click();assert.equal(await ax.inputValue(),'0');await page.locator('#fit-done').click();await until('resumed',()=>!document.querySelector('video').paused);
 // Rear camera: another stream, same app, no mirror image.
 await until('arm again',()=>document.querySelector('#stage').dataset.arms!=='');const side=(await state()).arms;assert((await state()).mirrored);
 await page.locator('#flip-camera').click();await until('rear camera',()=>window.cameraWishes.at(-1).video.facingMode.ideal==='environment'&&!document.querySelector('#stage').classList.contains('mirrored')&&document.querySelector('#stage').dataset.arms!=='');
 assert.equal((await state()).arms,side,'Changing the camera must not swap left and right');
 assert.equal(await page.evaluate(()=>window.cameraTracks.filter(t=>t.readyState==='live').length),1,'One camera at a time');
 assert(await page.evaluate(()=>window.cameraWishes.every(c=>c.audio===false)));
 await page.locator('#flip-camera').click();await until('selfie again',()=>document.querySelector('#stage').classList.contains('mirrored')&&document.querySelector('#stage').dataset.arms!=='');
 // Pause keeps the drawn model and releases the camera.
 await until('pausable',()=>!document.querySelector('#freeze').disabled);await page.locator('#freeze').click();
 assert(await stopped());assert.notEqual((await state()).arms,'');assert((await page.locator('#lesson-body').textContent()).includes('Botten'));
 await page.locator('#tab-layers').click();await page.locator('label.chip:has(#L_nerves)').click();await page.locator('label.chip:has(#L_skull)').click();await until('paused layers',()=>{const d=document.querySelector('#stage').dataset;return d.layers==='nerves'&&d.hands===''&&d.arms!==''&&document.querySelector('#model-load').hidden;});
 await page.setViewportSize({width:568,height:320});await page.waitForTimeout(300);assert.notEqual((await state()).arms,'');
 await page.setViewportSize({width:600,height:600});await page.locator('#stage-stop').click();assert(await page.locator('#start').isVisible());

 // One failed start of the body tracker is tried again by itself.
 if(kind==='chromium'){
  await page.evaluate(()=>{const real=window.fetch;window.poseBlocked=0;window.fetch=(...a)=>String(a[0]?.url||a[0]).includes('pose_landmarker')&&!window.poseBlocked++?Promise.reject(new TypeError('test: niet bereikbaar')):real(...a);window.restoreFetch=()=>{window.fetch=real;};});
  await film('warrior.jpg','user',600,600);await until('arm after a failed start',()=>window.poseBlocked>1&&document.querySelector('#stage').dataset.arms!=='');
  await page.evaluate(()=>window.restoreFetch());await page.locator('#stage-stop').click();assert(await stopped());note('failed start of the body tracker recovered');
 }

 // A real right hand must be drawn as a right hand, alone and on its arm.
 await page.locator('#L_skull').evaluate(e=>{if(!e.checked)e.click();});
 await film('wave-hand.jpg','user',451,650);await until('hand',()=>document.querySelector('#stage').dataset.hands==='r');note('hand photo '+JSON.stringify(await state()));
 await page.screenshot({path:`test-results/anatomiespiegel-hand-${kind}.png`});await page.locator('#stage-stop').click();assert(await stopped());
 await film('wave-upper.jpg','user',650,578);await until('arm and hand',()=>document.querySelector('#stage').dataset.hands==='r'&&document.querySelector('#stage').dataset.arms.includes('r'));
 // This picture is 650 wide: a width that is no multiple of four once crashed the measurement and froze the page.
 await until('measured at an odd width',()=>document.querySelector('#stage').dataset.measured?.includes('ogen'));
 await page.screenshot({path:`test-results/anatomiespiegel-arm-hand-${kind}.png`});await page.locator('#stage-stop').click();assert(await stopped());
 assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
 note('one app: arm, hand, both cameras, still picture and pause passed');
}finally{await browser?.close();server.kill();}
