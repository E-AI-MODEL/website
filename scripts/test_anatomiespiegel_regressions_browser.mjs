import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import {spawn} from 'node:child_process';
import {resolve} from 'node:path';
import {mkdirSync,readFileSync} from 'node:fs';
const root=resolve(process.argv[2]||'site-build'),kind=process.argv[3]||'chromium',base='http://127.0.0.1:8793',path='/tools/anatomie/labs/anatomiespiegel/';
const server=spawn('python3',['-m','http.server','8793','--bind','127.0.0.1','--directory',root],{stdio:'ignore'});let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(base+path)).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
 browser=await(kind==='webkit'?webkit:chromium).launch({headless:true,...kind==='chromium'?{args:['--enable-webgl','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']}:{} });
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true}),errors=[];
 page.setDefaultTimeout(60000);page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+path);await page.locator('#demo').click();
 await page.waitForFunction(()=>document.querySelector('#stage').dataset.torso==='true');
 // Compile the actual head/hand and body shaders, then draw with their different
 // cameras. A later scene must not overwrite anatomy that is closer to the camera.
 const depth=await page.evaluate(async()=>{
  const THREE=await import('three'),body=await(await fetch('./body.mjs')).text();
  const head=[...document.scripts].find(s=>s.type==='module'&&s.textContent.includes('const VERT =')).textContent;
  const shader=(source,key)=>source.match(new RegExp('const '+key+'\\s*=\\s*`([^`]+)`'))[1];
  const canvas=document.createElement('canvas'),renderer=new THREE.WebGLRenderer({canvas,alpha:true});renderer.setSize(16,16);renderer.autoClear=false;
  const matrix=new THREE.Matrix4(),value=x=>({value:x});
  const bodyMat=new THREE.ShaderMaterial({vertexShader:shader(body,'VERT'),fragmentShader:shader(body,'FRAG'),extensions:{fragDepth:true},side:THREE.DoubleSide,uniforms:{upper:value(matrix),lower:value(matrix),uColor:value(new THREE.Color('red')),uSolid:value(new THREE.Color('red')),uMode:value(1),uGain:value(1),uFeather:value(0),uOpacity:value(1)}});
  const uniforms={uToHead:value(matrix),uOrtho:value(0),uChin:value(0),uTop:value(0),uWide:value(0),uDepthOrigin:value(-50),uDepthScale:value(20),uDepthAnchor:value(0),uColor:value(new THREE.Color('blue')),uSolidColor:value(new THREE.Color('blue')),uOpacity:value(1),uGain:value(1),uMode:value(1),uClipOn:value(0),uFade:value(0),uFeather:value(0),uCutSoft:value(0),uClip:value(new THREE.Vector4())};
  const headMat=new THREE.ShaderMaterial({vertexShader:shader(head,'VERT'),fragmentShader:shader(head,'FRAG'),extensions:{fragDepth:true},side:THREE.DoubleSide,uniforms});
  const a=new THREE.Scene(),b=new THREE.Scene(),bodyGeo=new THREE.PlaneGeometry(1,1),headGeo=new THREE.PlaneGeometry(1,1);
  bodyGeo.setAttribute('armMix',new THREE.BufferAttribute(new Float32Array(bodyGeo.attributes.position.count),1));
  const red=new THREE.Mesh(bodyGeo,bodyMat),blue=new THREE.Mesh(headGeo,headMat);a.add(red);b.add(blue);blue.position.z=-50;
  const ca=new THREE.OrthographicCamera(-1,1,1,-1,.1,100000);ca.position.z=20000;
  const cb=new THREE.OrthographicCamera(-1,1,1,-1,-5000,5000),gl=renderer.getContext();
  const draw=z=>{matrix.makeTranslation(0,0,z);renderer.clear();renderer.render(a,ca);renderer.render(b,cb);const p=new Uint8Array(4);gl.readPixels(8,8,1,1,gl.RGBA,gl.UNSIGNED_BYTE,p);return [...p];};
  const result={front:draw(2),behind:draw(-2)};
  uniforms.uOrtho.value=1;blue.position.z=0;result.hand=draw(2);
  bodyGeo.dispose();headGeo.dispose();bodyMat.dispose();headMat.dispose();renderer.dispose();return result;
 });
 assert(depth.front[0]>depth.front[2]&&depth.behind[2]>depth.behind[0]&&depth.hand[0]>depth.hand[2],`Shared shader depth failed: ${JSON.stringify(depth)}`);
 const waitReveal=async reveal=>{
  // waitForFunction polls a synchronous predicate. Import first; an async
  // predicate itself is a truthy Promise before the mask has actually changed.
  const expected=await page.evaluate(async reveal=>{
   if(reveal==='lens')return {reveal};
   const {revealMask}=await import('./mirror-view.mjs'),style=document.createElement('i').style,hud=document.querySelector('#hud');
   const settings={reveal,cut:Number(document.querySelector('#cut').value),feather:Number(document.querySelector('#feather').value)};
   style.maskImage=revealMask(settings,hud.width,hud.height,document.querySelector('#stage').classList.contains('mirrored'));
   const raw=style.maskImage;style.maskImage=revealMask(settings,hud.width,hud.height,false);return {reveal,raw,screen:style.maskImage};
  },reveal);
  await page.waitForFunction(({reveal,raw,screen})=>{
   const masks=['gl','shade','hud'].map(id=>document.getElementById(id).style.maskImage);
   return reveal==='lens'?masks.every(mask=>mask.includes('radial-gradient')):masks[0]===raw&&masks[1]===raw&&masks[2]===screen;
  },expected);
 };
 await page.locator('#tab-view').click();
 for(const reveal of ['left','right','top','bottom','lens','whole']){
  await page.locator(`#reveal + .seg [data-value=${reveal}]`).click();
  await waitReveal(reveal);
  const masks=await page.evaluate(()=>['gl','shade','hud'].map(id=>document.getElementById(id).style.maskImage));assert.equal(masks[0],masks[1]);
  if(reveal!=='whole')assert(masks[2].includes('gradient'),`Names use the same reveal boundary (${reveal}): ${JSON.stringify(masks)}`);
 }
 await page.locator('#reveal + .seg [data-value=left]').click();await waitReveal('left');await page.locator('#tab-view').click();
 mkdirSync('test-results',{recursive:true});await page.screenshot({path:`test-results/anatomiespiegel-half-body-${kind}.png`});
 await page.locator('#tab-view').click();await page.locator('#reveal + .seg [data-value=whole]').click();await waitReveal('whole');await page.locator('#tab-view').click();
 await page.locator('[data-preset=organs]').click();await page.locator('#tab-layers').click();
 assert.equal(await page.locator('#organ-focus').inputValue(),'heart');
 for(const focus of ['lungs','digestive','urinary','all','heart']){
  await page.locator(`#organ-focus + .seg [data-value=${focus}]`).click();assert.equal(await page.locator('#organ-focus').inputValue(),focus);
  assert.equal(await page.locator('#lung-row').isVisible(),focus==='all');
 }
 await page.locator('#organ-focus + .seg [data-value=all]').click();await page.locator('#lungOpacity').focus();await page.keyboard.press('Home');assert.equal(await page.locator('#lungOpacity').inputValue(),'0');
 await page.screenshot({path:`test-results/anatomiespiegel-organ-controls-${kind}.png`});
 await page.locator('#stage-stop').click();
 // A coloured, moving source checks actual pixels at every canvas edge.
 // It goes through getUserMedia/video/drawImage, without a physical camera.
 await page.evaluate(()=>{
  window.testTracks=[];window.testDevices=navigator.mediaDevices;
  window.testDevices.getUserMedia=async()=>{
   const c=document.createElement('canvas');c.width=1280;c.height=720;const g=c.getContext('2d');let n=0;
   const paint=()=>{g.fillStyle='rgb(30,140,210)';g.fillRect(0,0,c.width,c.height);g.fillStyle='rgb(220,130,30)';g.fillRect((n++*5)%1000,0,20,20);};paint();
   const stream=c.captureStream(12),track=stream.getVideoTracks()[0];window.testTracks.push(track);
   const timer=setInterval(()=>{if(track.readyState==='ended')clearInterval(timer);else paint();},80);return stream;
  };
 });
 await page.locator('#start').click();await page.waitForFunction(()=>document.querySelector('#stage').dataset.cameraPainted==='true');
 for(const [width,height] of [[390,844],[844,390],[320,568]]){
  await page.setViewportSize({width,height});
  await page.waitForFunction(({width,height})=>{const c=document.querySelector('#camera');return c.width===width&&c.height===height&&c.getContext('2d').getImageData(width-2,height-2,1,1).data[2]>100;},{width,height});
  const box=await page.locator('#camera').boundingBox();assert(Math.abs(box.width-width)<1&&Math.abs(box.height-height)<1);
  const corners=await page.locator('#camera').evaluate(c=>[[1,1],[c.width-2,1],[1,c.height-2],[c.width-2,c.height-2]].map(([x,y])=>[...c.getContext('2d').getImageData(x,y,1,1).data]));
  assert(corners.every(p=>p[3]===255&&p[1]>80&&(p[2]>100||p[0]>150)),`Camera pixels must fill all four corners: ${JSON.stringify(corners)}`);
 }
 await page.locator('#tab-view').click();await page.locator('#real').focus();await page.keyboard.press('Home');
 await page.waitForFunction(()=>document.querySelector('#camera').style.opacity==='0');
 await page.keyboard.press('End');await page.waitForFunction(()=>document.querySelector('#camera').style.opacity==='1');
 await page.locator('#tab-view').click();await page.locator('#flip-camera').click();
 await page.waitForFunction(()=>!document.querySelector('#stage').classList.contains('mirrored')&&document.querySelector('#stage').dataset.cameraPainted==='true');
 await page.locator('#stage-stop').click();
 assert(await page.evaluate(()=>window.testTracks.every(t=>t.readyState==='ended')));
 assert.equal(await page.locator('#camera').evaluate(c=>c.getContext('2d').getImageData(10,10,1,1).data[3]),0,'Stop erases camera pixels');
 // Real image inference on licensed fixtures: a head and a torso crop must not
 // acquire hand anatomy. This is a limited negative set, not a universal proof.
 const fixtures=['head-pose-fixture.jpg','warrior.jpg'].map(file=>readFileSync(new URL('./anatomiespiegel_arm/fixtures/'+file,import.meta.url)).toString('base64'));
 const negatives=await page.evaluate(async images=>{
  const vision=await import('./vendor/vision_bundle.mjs'),checks=await import('./hand-validation.mjs');
  const files=await vision.FilesetResolver.forVisionTasks(new URL('./vendor/wasm',location.href).href);
  const tracker=await vision.HandLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:new URL('./vendor/models/hand_landmarker.task',location.href).href,delegate:'CPU'},canvas:document.createElement('canvas'),runningMode:'IMAGE',numHands:2,minHandDetectionConfidence:.7,minHandPresenceConfidence:.7,minTrackingConfidence:.65});
  const counts=[];
  try{for(let i=0;i<images.length;i++){
   const image=new Image();image.src='data:image/jpeg;base64,'+images[i];await image.decode();const c=document.createElement('canvas');c.width=400;c.height=400;
   // The original portrait also contains real crossed hands below the chest.
   // Use only its head region as the negative example.
   c.getContext('2d').drawImage(image,image.width*(i?.32:.22),image.height*(i?.22:0),image.width*(i?.36:.48),image.height*(i?.43:.38),0,0,400,400);
   const filter=checks.createHandFilter();let accepted=0;
   for(let j=0;j<3;j++){const result=tracker.detect(c),sides=result.landmarks.map((h,k)=>result.handedness[k]?.[0]?.categoryName==='Right');accepted=filter.inspect(result.landmarks,sides,400,400,j*100).hands.length;}
   counts.push(accepted);c.width=c.height=0;
  }}finally{tracker.close();}return counts;
 },fixtures);
 assert.deepEqual(negatives,[0,0]);assert.deepEqual(errors,[]);
 console.log(`PASS ${kind}: whole-body reveal, organ controls, camera corner pixels at three sizes, global camera opacity, rear camera, pixel cleanup and real head/torso negative hand fixtures`);
}finally{await browser?.close();server.kill();}
