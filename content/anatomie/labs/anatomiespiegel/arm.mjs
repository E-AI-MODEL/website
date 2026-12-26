import * as THREE from 'three';
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';
import {DRACOLoader} from './vendor/loaders/DRACOLoader.js';
import {registerArm,createDemoPose,depthBoundsForSphere,fitFrozenPose,coverTransform,filterArmFrame,projectPoint} from './arm-registration.mjs';
import {registerHand,fitHandMatrices} from './hand-registration.mjs';
import {elbowWeights} from './arm-deformation.mjs';
import {anatomyGuide} from './atlas-guide.mjs';
import {bindTabs,showSelectionInfo} from './mirror-ui.mjs';
const $=id=>document.getElementById(id), stage=$('stage'), video=$('video');
const systems={skeletal:0xe6e5d8,muscular:0xb65066,cardiovascular:0xd85463,nervous:0xeec873};
// Arm uses the atlas joint origins; hand uses the existing 21-point X-Ray Mirror rig. Both meet at one verified wrist.
const names={skeletal:/^(Humerus|Radius|Ulna)\.[lr]$/, muscular:/^(Long head of biceps brachii|Short head of biceps brachii|Long head of triceps brachii|Medial head of triceps brachii|Lateral head of triceps brachii|Brachialis muscle|Brachioradialis muscle|Coracobrachialis muscle|Anconeus muscle|Extensor carpi radialis brevis|Extensor carpi radialis longus|Humeral head of extensor carpi ulnaris|Ulnar head of extensor carpi ulnaris|Flexor carpi radialis|Humeral head of flexor carpi ulnaris|Ulnar head of flexor carpi ulnaris|Humero-ulnar head of flexor digitorum superficialis|Radial head of flexor digitorum superficialis|Flexor digitorum profundus|Extensor digitorum|Supinator|Deep head of pronator teres|Superficial head of pronator teres|Pronator quadratus|Palmaris longus muscle)\.[lr]$/, cardiovascular:/^(Axillary artery|Axillary vein|Brachial artery|Brachial veins|Deep brachial artery|Radial artery|Radial veins|Ulnar artery|Ulnar veins|Cephalic vein|Basilic vein|Median antebrachial vein|Median cubital vein)\.[lr]$/, nervous:/^(Axillary nerve|Median nerve|Ulnar nerve|Radial nerve|Musculocutaneous nerve|Deep branch of radial nerve|Superficial branch of radial nerve|Deep branch of ulnar nerve|Superficial branch of ulnar nerve|Lateral antebrachial cutaneous nerve|Medial antebrachial cutaneous nerve)\.[lr]$/};
let renderer,scene,camera,reference,init,stream,tracker,handTracker,raf=0,generation=0,mode='idle',startupTimer=0,queue=Promise.resolve(),lastTime=-1,lastFrameAt=0,mirrorLive=false,lastRendered=null,frozenPose=null;
const meshes=[],handMeshes=[];let handDemo=null;const upper=new THREE.Matrix4(),lower=new THREE.Matrix4();
const status=t=>{$('status').textContent=t;$('label').textContent=t;const d=$('status-details');if(d){d.querySelector('summary').title=t;d.dataset.state=/Arm gevolgd|Arm en hand gevolgd|Hand gevolgd/.test(t)?'ok':/Kon |Geen cameratoegang|Trackingfout|camera gestopt/.test(t)?'bad':'';if(d.dataset.state==='bad')d.open=true;}};
const current=t=>t===generation&&!document.hidden;
const close=t=>{try{t?.close()}catch{}};
const release=s=>s?.getTracks().forEach(t=>t.stop());
function buttons(next){mode=next;document.querySelector('.lab-layout').dataset.cameraMode=next;const idle=next==='idle';$('start').disabled=!idle&&next!=='frozen';$('demo').disabled=!idle;$('camera').disabled=!idle;$('stage-stop').hidden=idle;$('modebadge').hidden=next!=='frozen';$('arm-intro').hidden=!idle;$('side').disabled=next==='frozen';$('freeze').disabled=true;if(next!=='frozen')rail.showFrozenInfo(false);}
function blank(){lastRendered=null;$('freeze').disabled=true;for(const m of meshes)m.mesh.visible=false;for(const m of handMeshes)m.mesh.visible=false;stage.dataset.handMode='';stage.dataset.handSide='';stage.dataset.visibleMeshes='0';stage.dataset.visibleLayers='';stage.dataset.depthMode='';renderer?.clear();}
function stop(text='Camera uit. Kies een nieuwe proef.'){generation++;clearTimeout(startupTimer);cancelAnimationFrame(raf);raf=0;release(stream);stream=null;video.pause();video.srcObject=null;video.hidden=true;close(tracker);close(handTracker);tracker=handTracker=null;lastTime=-1;frozenPose=null;blank();buttons('idle');status(text);}
// Soft layers use a bounded, approximate elbow blend. This is visualization,
// not a biomechanical simulation, measured tissue shape, or diagnosis.
function makeMaterial(sys){return new THREE.ShaderMaterial({side:THREE.DoubleSide,transparent:true,depthWrite:false,uniforms:{upper:{value:upper},lower:{value:lower},color:{value:new THREE.Color(systems[sys])},opacity:{value:.8}},vertexShader:`uniform mat4 upper;uniform mat4 lower;attribute float armMix;varying float light;void main(){vec4 p=vec4(position,1.);vec3 n=normalize(mix(mat3(upper)*normal,mat3(lower)*normal,armMix));light=.5+.5*abs(dot(n,normalize(vec3(.4,.6,1.))));gl_Position=projectionMatrix*viewMatrix*mix(upper*p,lower*p,armMix);}`,fragmentShader:`uniform vec3 color;uniform float opacity;varying float light;void main(){gl_FragColor=vec4(color*light,opacity);}`});}
async function loadHandMeshes(){
 const data=await fetch('./arm/hand-meshes.json').then(r=>{if(!r.ok)throw Error('Handmodel ontbreekt');return r.json()});
 const binary=Uint8Array.from(atob(data.data),c=>c.charCodeAt(0));
 handDemo=data.demoHand;
 const material=new THREE.ShaderMaterial({side:THREE.DoubleSide,transparent:true,depthWrite:false,uniforms:{color:{value:new THREE.Color(systems.skeletal)},opacity:{value:.8}},vertexShader:`varying float light;void main(){vec3 n=normalize(mat3(modelMatrix)*normal);light=.5+.5*abs(dot(n,normalize(vec3(.4,.6,1.))));gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`uniform vec3 color;uniform float opacity;varying float light;void main(){gl_FragColor=vec4(color*light,opacity);}`});
 for(const m of data.meshes){const q=new Uint16Array(binary.buffer,m.offV,m.nv*3),pos=new Float32Array(m.nv*3);
  for(let i=0;i<q.length;i++)pos[i]=m.min[i%3]+q[i]/65535*m.size[i%3];
  const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.BufferAttribute(pos,3));geom.setIndex(new THREE.BufferAttribute(new Uint16Array(binary.buffer,m.offI,m.ni).slice(),1));geom.computeVertexNormals();
  const mesh=new THREE.Mesh(geom,material);mesh.matrixAutoUpdate=false;mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=0;scene.add(mesh);handMeshes.push({name:m.name,mesh});}
}
async function boot(){if(!init){init=(async()=>{
reference=await fetch('./arm/arm-rig-reference.json').then(r=>{if(!r.ok)throw Error('Referentie ontbreekt');return r.json()});
renderer=new THREE.WebGLRenderer({canvas:$('overlay'),alpha:true,antialias:true});renderer.setClearColor(0,0);renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));scene=new THREE.Scene();camera=new THREE.OrthographicCamera(0,stage.clientWidth,0,stage.clientHeight,.1,100000);camera.position.z=20000;
const draco=new DRACOLoader().setDecoderPath('/tools/anatomie/draco/');draco.setWorkerLimit(2);const loader=new GLTFLoader().setDRACOLoader(draco);
try {for(const sys of Object.keys(systems)){const gltf=await loader.loadAsync(`./arm/arm-${sys}.glb`);gltf.scene.updateMatrixWorld(true);const material=makeMaterial(sys);gltf.scene.traverse(n=>{if(!n.isMesh)return;let owner=n,name='';while(owner){const candidate=owner.userData?.name||owner.name;if(names[sys].test(candidate)){name=candidate;break;}owner=owner.parent;}if(!name)return;const side=name.slice(-1),ref=reference.sides[side];const geom=n.geometry.clone().applyMatrix4(n.matrixWorld);if(!geom.attributes.normal)geom.computeVertexNormals();const pos=geom.attributes.position, weights=new Float32Array(pos.count),blend=elbowWeights(ref);for(let i=0;i<pos.count;i++)weights[i]=sys==='skeletal'?(name.startsWith('Humerus.')?0:1):blend(pos.getX(i),pos.getY(i),pos.getZ(i));geom.setAttribute('armMix',new THREE.BufferAttribute(weights,1));geom.computeBoundingSphere();const mesh=new THREE.Mesh(geom,material);mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=Object.keys(systems).indexOf(sys);scene.add(mesh);meshes.push({mesh,side,sys,name});});}if(Object.keys(systems).some(sys=>!meshes.some(m=>m.sys===sys)))throw Error('Anatomische laag ontbreekt');}
finally{draco.dispose();}
try{await loadHandMeshes();}catch{for(const entry of handMeshes.splice(0)){entry.mesh.geometry.dispose();entry.mesh.material.dispose();}handDemo=null;}resize();blank();
})().catch(error=>{init=null;for(const entry of [...meshes.splice(0),...handMeshes.splice(0)]){entry.mesh.geometry.dispose();entry.mesh.material.dispose();}renderer?.dispose();renderer=null;throw error;});}return init;}
function resize(){if(!renderer||!camera)return;const w=stage.clientWidth,h=stage.clientHeight;renderer.setSize(w,h,false);camera.right=w;camera.bottom=h;camera.updateProjectionMatrix();if(mode==='frozen'&&frozenPose)renderFrozen();}
new ResizeObserver(resize).observe(stage);
function render(result){
  if(!result.valid){blank();return false;}
  if(result.segments.upper){upper.fromArray(result.segments.upper.matrix);lower.fromArray(result.segments.forearm.matrix);}
  const structure=$('structure').value;
  for(const {mesh,sys,side,name} of meshes){mesh.visible=!!result.segments.upper&&side===result.side&&$(sys).checked&&(structure==='all'||name===structure+'.'+result.side);mesh.material.uniforms.opacity.value=Number($('opacity').value)*(sys==='skeletal'?1:.72);}
  const visible=meshes.filter(m=>m.mesh.visible);
  for(const {mesh} of visible){
    const sphere=mesh.geometry.boundingSphere;
    const [min,max]=depthBoundsForSphere(sphere.center.toArray(),sphere.radius,result.segments);
    if(min<camera.position.z-camera.far+10||max>camera.position.z-camera.near-10){blank();return false;}
  }
  const handVisible=$('skeletal').checked&&structure==='all'&&result.hand;
  for(const {mesh,name} of handMeshes){mesh.visible=!!handVisible;if(mesh.visible){mesh.matrix.fromArray(result.hand.matrices[name]);mesh.matrixWorldNeedsUpdate=true;mesh.material.uniforms.opacity.value=Number($('opacity').value);}}
  const handCount=handVisible?handMeshes.length:0;
  stage.dataset.handMode=handVisible?(result.hand.joined?'joined':'hand-only'):'';stage.dataset.handSide=handVisible?result.hand.side:'';
  stage.dataset.visibleMeshes=String(visible.length+handCount);stage.dataset.visibleLayers=[...new Set([...visible.map(m=>m.sys),...(handCount?['skeletal']:[])])].sort().join(',');stage.dataset.depthMode=result.depthMode;
  renderer.render(scene,camera);
  if(mode==='live'||mode==='demo'){
    lastRendered=visible.length+handCount?{valid:true,side:result.side,depthMode:result.depthMode,viewWidth:stage.clientWidth,viewHeight:stage.clientHeight,segments:Object.fromEntries(Object.entries(result.segments).map(([k,v])=>[k,{matrix:[...v.matrix],scale:v.scale}])),hand:result.hand?structuredClone(result.hand):null}:null;
    $('freeze').disabled=!lastRendered;
  }return true;
}
function fit(landmarks,worldLandmarks,mirror,vw,vh){return registerArm({side:$('side').value,landmarks,worldLandmarks,reference,videoWidth:vw,videoHeight:vh,viewWidth:stage.clientWidth,viewHeight:stage.clientHeight,mirrored:mirror});}
function next(token,tick){if(current(token))raf=requestAnimationFrame(tick);}
// Deliberate synthetic pose using regular reference lengths. This shows depth
// behavior without claiming a MediaPipe result or physical-camera acquisition.
function demo(token){
  const start=performance.now();
  function tick(){
    if(!current(token))return;
    try{
      const side=$('side').value,t=(performance.now()-start)/1000,w=stage.clientWidth,h=stage.clientHeight;
      const {landmarks,worldLandmarks}=createDemoPose({side,ref:reference.sides[side],t,width:w,height:h});
      const result=fit(landmarks,worldLandmarks,false,w,h);
      if(result.valid&&handDemo){const wrist=result.display.wrist,elbow=result.display.elbow,ref=reference.sides[side],angle=Math.atan2(wrist[1]-elbow[1],wrist[0]-elbow[0]),k=ref.forearm_length*result.segments.forearm.scale/330;
       const origin=handDemo[0],points=handDemo.map(p=>{const a=-(p[2]-origin[2])*k,b=(p[0]-origin[0])*k*(side==='r'?1:-1);return {x:(wrist[0]+a*Math.cos(angle)-b*Math.sin(angle))/w,y:(wrist[1]+a*Math.sin(angle)+b*Math.cos(angle))/h,z:(p[1]-origin[1])*k/w};});
       result.hand=registerHand({hands:[{points,right:side==='r'}],fit:result.fit,arm:result,observedWrist:wrist,reference});}
      render(result);next(token,tick);
    }catch{stop('De cameravrije proef is gestopt.');}
  }tick();
}
function live(token){
  lastTime=-1;lastFrameAt=performance.now();let previous=null,said='';
  const frameCanvas=document.createElement('canvas'),frameContext=frameCanvas.getContext('2d',{alpha:false});
  const report=t=>{if(t!==said){said=t;status(t);}};
  function tick(now){
    if(!current(token))return;
    let processing=false,sharedFrame=false;
    try{
      if(video.readyState<2||video.currentTime===lastTime){if(now-lastFrameAt>6000){stop('Geen nieuw camerabeeld; camera gestopt.');return;}next(token,tick);return;}
      lastTime=video.currentTime;processing=true;
      const wantHand=handTracker&&$('skeletal').checked&&$('structure').value==='all';
      // A video element can advance while a synchronous inference is busy.
      // Both trackers therefore receive the same temporary pixels when paired.
      // The buffer is cleared after inference, before the next animation frame.
      if(wantHand&&frameContext){
        if(frameCanvas.width!==video.videoWidth||frameCanvas.height!==video.videoHeight){frameCanvas.width=video.videoWidth;frameCanvas.height=video.videoHeight;}
        frameContext.drawImage(video,0,0);sharedFrame=true;
      }
      const input=sharedFrame?frameCanvas:video;
      const side=$('side').value,pose=tracker.detectForVideo(input,now),people=pose.landmarks?.length||0,mirrored=mirrorLive;
      if(people>1){previous=null;blank();report('Meerdere personen in beeld; houd één persoon in beeld.');next(token,tick);return;}
      let hands=[];
      if(sharedFrame){
       try{const hr=handTracker.detectForVideo(input,now),hd=hr.handedness||hr.handednesses||[];hands=(hr.landmarks||[]).map((points,i)=>({points,right:['Left','Right'].includes(hd[i]?.[0]?.categoryName)&&hd[i][0].score>=.65?hd[i][0].categoryName==='Right':null}));}
       catch{close(handTracker);handTracker=null;}}
      const view=coverTransform(video.videoWidth,video.videoHeight,stage.clientWidth,stage.clientHeight);
      const handOnly=()=>{const hand=registerHand({hands,fit:view,mirrored});return hand&&render({valid:true,side,depthMode:'hand-only',segments:{},hand});};
      const marks=pose.landmarks[0],world=pose.worldLandmarks?.[0];
      const raw=fit(marks,world,mirrored,video.videoWidth,video.videoHeight);
      if(!raw.valid){previous=null;if(handOnly()){report('Hand gevolgd · arm niet volledig herkenbaar.');}else{blank();report(raw.reason.startsWith('depth_')||raw.reason.includes('world')||raw.reason.includes('depth')?'Geen betrouwbare armregistratie. Diepte onzeker: draai je arm iets zijwaarts.':'Geen betrouwbare armregistratie. Houd schouder, elleboog en pols volledig in beeld.');}}
      else{
        const frame={side,landmarks:marks,worldLandmarks:world,previous,time:now,width:video.videoWidth,height:video.videoHeight};
        const filtered=filterArmFrame(frame);
        let result=fit(filtered.landmarks,filtered.worldLandmarks,mirrored,video.videoWidth,video.videoHeight);
        // Keep current validated geometry if smoothing would violate consistency.
        if(!result.valid){result=raw;previous=filterArmFrame({...frame,previous:null});}else previous=filtered;
        const other=marks?.[side==='r'?15:16];
        const otherWrist=other&&[other.x,other.y,other.visibility].every(Number.isFinite)&&other.visibility>=.65&&(other.presence===undefined||other.presence>=.65)?projectPoint(other,view,mirrored):null;
        result.hand=registerHand({hands,fit:view,mirrored,arm:result,observedWrist:raw.display.wrist,otherWrist,reference});
        if(render(result))report(result.hand?'Arm en hand gevolgd · referentiemodel':result.depthMode==='estimated-depth'?'Arm gevolgd · geschatte relatieve diepte, geen meting':'Arm gevolgd · vlakke weergave; diepte onbekend');
        else report('Geen betrouwbare armregistratie. Model valt buiten het veilige weergavebereik.');
      }
      next(token,tick);
    }catch{stop('Trackingfout; camera gestopt.');}
    finally{
      if(sharedFrame){frameContext.clearRect(0,0,frameCanvas.width,frameCanvas.height);}
      // The watchdog measures waiting for a NEW frame, not time spent
      // computing the previous frame, which can be slow on software WebGL.
      if(processing)lastFrameAt=performance.now();
    }
  }next(token,tick);
}
async function loadTracker(token){let t,h;try{
 const vision=await import('./vendor/vision_bundle.mjs'),files=await vision.FilesetResolver.forVisionTasks('./vendor/wasm');if(!current(token))return false;
 const options=(path,delegate)=>({baseOptions:{modelAssetPath:path,delegate},canvas:document.createElement('canvas'),runningMode:'VIDEO'});
 // GPU-first follows the existing head/hand path, with CPU fallback.
 const gl=renderer?.getContext(),ext=gl?.getExtension('WEBGL_debug_renderer_info');
 const rendererName=ext?String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)):'';
 const software=/swiftshader|llvmpipe|softpipe|software rasterizer/i.test(rendererName);
 const create=async maker=>{if(software)return maker('CPU');try{return await maker('GPU');}catch(e){if(!current(token))return null;return maker('CPU');}};
 t=await create(d=>vision.PoseLandmarker.createFromOptions(files,{...options('./vendor/models/pose_landmarker_lite.task',d),numPoses:2,outputSegmentationMasks:false}));if(!current(token)||!t)return false;
 try{if(handMeshes.length)h=await create(d=>vision.HandLandmarker.createFromOptions(files,{...options('./vendor/models/hand_landmarker.task',d),numHands:2}));}catch{h=null;}
 if(!current(token))return false;tracker=t;handTracker=h;t=h=null;return true;
 }finally{close(t);close(h);}}
$('start').onclick=async()=>{if(mode==='frozen')stop();if(mode!=='idle'||document.hidden)return;const token=++generation;buttons('loading');status('Camera voorbereiden…');startupTimer=setTimeout(()=>{if(current(token)&&mode==='loading')stop('Opstarten duurde te lang; camera gestopt.');},45000);try{const facing=$('camera').value;const requested=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:facing},width:{ideal:1280},height:{ideal:720}},audio:false});if(!current(token)){release(requested);return;}stream=requested;video.srcObject=stream;const actualFacing=stream.getVideoTracks()[0]?.getSettings()?.facingMode;mirrorLive=(actualFacing||facing)==='user';video.classList.toggle('mirror',mirrorLive);for(const track of stream.getTracks())track.addEventListener('ended',()=>{if(current(token))stop('Camera is verbroken.');},{once:true});await video.play();if(!current(token))return;video.hidden=false;await boot();if(!current(token))return;const job=queue.then(()=>current(token)&&loadTracker(token));queue=job.catch(()=>{});if(!await job||!current(token))return;clearTimeout(startupTimer);buttons('live');status('Wacht op arm of hand…');live(token);}catch(error){if(current(token))stop(error?.name==='NotAllowedError'?'Geen cameratoegang. Gebruik de cameravrije proef.':'Kon de camera of het 3D-model niet starten.');}};
$('demo').onclick=async()=>{if(mode!=='idle'||document.hidden)return;const token=++generation;buttons('loading');status('Anatomische 3D-lagen laden…');try{await boot();if(!current(token))return;buttons('demo');status('Cameravrije proef · geometrische referentiepose');demo(token);}catch{if(current(token))stop('3D-lagen konden niet worden geladen.');}};
$('stage-stop').onclick=()=>stop();document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode!=='idle')stop();});window.addEventListener('pagehide',()=>{if(mode!=='idle')stop();});$('overlay').addEventListener('webglcontextlost',event=>{event.preventDefault();stop('3D-weergave onderbroken; laad opnieuw.');});

// Existing authored EAI atlas labels and teaching content, no generated anatomy.
const structureSelect=$('structure'),atlasLink=$('atlas-structure');
const functions={Humerus:'Opperarmbeen · Verbindt de schouder en elleboog.',Radius:'Spaakbeen · Beweegt mee wanneer je je handpalm draait.',Ulna:'Ellepijp · Vormt met het opperarmbeen het ellebooggewricht.'};
function atlasSelection(){
 const id=structureSelect.value;
 if(id!=='all')$('arm-layer-info').textContent=functions[id]||'';
 if(id==='all'){atlasLink.href='/tools/anatomie/';atlasLink.textContent='Bekijk de referentiestructuren in de atlas →';}
 else{atlasLink.href='/tools/anatomie/?structure='+encodeURIComponent(id.toLowerCase()+'-'+$('side').value);atlasLink.textContent='Bekijk '+structureSelect.selectedOptions[0].textContent+' in de atlas →';}
}
structureSelect.addEventListener('change',()=>{if(structureSelect.value!=='all')$('skeletal').checked=true;atlasSelection();});
$('side').addEventListener('change',()=>{lastRendered=null;$('freeze').disabled=true;atlasSelection();});
fetch('../../data/synonyms.nl.json').then(r=>{if(!r.ok)throw Error('Lexicon');return r.json();}).then(labels=>{
 for(const id of ['Humerus','Radius','Ulna']){const label=labels[id.toLowerCase()]?.[0];if(label){const option=[...structureSelect.options].find(o=>o.value===id);if(option)option.textContent=label;}}
}).catch(()=>{});
const rail=bindTabs();
const biceps=anatomyGuide('Long head of biceps brachii');
if(biceps)$('atlas-guide').textContent=biceps.function;

const layerInfo={skeletal:'Botten · Steunen je arm en hand en vormen de gewrichten.',muscular:'Spieren · Trekken aan botten via pezen om beweging mogelijk te maken.',cardiovascular:'Bloedvaten · Vervoeren zuurstof, voedingsstoffen en afvalstoffen.',nervous:'Zenuwen · Geleiden signalen tussen arm, ruggenmerg en hersenen.'};
function updateLayerInfo(){const selected=Object.keys(systems).filter(k=>$(k).checked);$('arm-layer-info').textContent=structureSelect.value!=='all'?(functions[structureSelect.value]||''):selected.length===1?layerInfo[selected[0]]:selected.length?'Vergelijk de gekozen lagen in hetzelfde armbeeld.':'Kies een anatomische laag.';}
for(const k of Object.keys(systems))$(k).addEventListener('change',()=>{if(k!=='skeletal'&&$(k).checked){structureSelect.value='all';atlasSelection();}updateLayerInfo();});
structureSelect.addEventListener('change',updateLayerInfo);
function renderFrozen(){if(stage.clientWidth>0&&stage.clientHeight>0){
 const w=stage.clientWidth,h=stage.clientHeight,s=Math.min(w/frozenPose.viewWidth,h/frozenPose.viewHeight);
 render({...fitFrozenPose(frozenPose,w,h),hand:fitHandMatrices(frozenPose.hand,s,(w-s*frozenPose.viewWidth)/2,(h-s*frozenPose.viewHeight)/2)});
}}
function refreshFrozenInfo(){
 const id=structureSelect.value, selected=Object.keys(systems).filter(k=>$(k).checked);
 const body=id!=='all'?(functions[id]||''):selected.map(k=>layerInfo[k]).join('\n')||'Kies een anatomische laag.';
 showSelectionInfo({title:'Naam en functie',body,href:id!=='all'?atlasLink.href:'/tools/anatomie/'});
 if(mode==='frozen'&&frozenPose)renderFrozen();
}
for(const el of [structureSelect,...Object.keys(systems).map(k=>$(k))])el.addEventListener('change',refreshFrozenInfo);
$('opacity').addEventListener('input',refreshFrozenInfo);
$('freeze').onclick=()=>{
 if(!['live','demo'].includes(mode)||!lastRendered||lastRendered.side!==$('side').value)return;
 // Keep only the reference model transforms in memory; release all camera tracks.
 const pose=lastRendered;stop();frozenPose=pose;buttons('frozen');
 $('modebadge').hidden=false;$('modebadge').textContent='Modelpose · camera uit';
 status('Alleen de modelpose is vastgehouden; je camera is uit.');
 refreshFrozenInfo();rail.showFrozenInfo(true);
};

for(const id of ['atlas-structure','lesson-atlas'])$(id).addEventListener('click',()=>{if(mode!=='idle')stop();});
