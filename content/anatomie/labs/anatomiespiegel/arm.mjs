import * as THREE from 'three';
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';
import {DRACOLoader} from './vendor/loaders/DRACOLoader.js';
import {registerArm,createDemoPose,depthBoundsForSphere,fitFrozenPose} from './arm-registration.mjs';
import {elbowWeights} from './arm-deformation.mjs';
import {anatomyGuide} from './atlas-guide.mjs';
import {bindTabs,showSelectionInfo} from './mirror-ui.mjs';
const $=id=>document.getElementById(id), stage=$('stage'), video=$('video');
const systems={skeletal:0xe6e5d8,muscular:0xb65066,cardiovascular:0xd85463,nervous:0xeec873};
// Hand and torso need separate registration. Do not deform a whole arm from one hand point.
const names={skeletal:/^(Humerus|Radius|Ulna)\.[lr]$/, muscular:/^(Long head of biceps brachii|Short head of biceps brachii|Long head of triceps brachii|Medial head of triceps brachii|Lateral head of triceps brachii|Brachialis muscle|Brachioradialis muscle|Coracobrachialis muscle|Anconeus muscle|Extensor carpi radialis brevis|Extensor carpi radialis longus|Humeral head of extensor carpi ulnaris|Ulnar head of extensor carpi ulnaris|Flexor carpi radialis|Humeral head of flexor carpi ulnaris|Ulnar head of flexor carpi ulnaris|Humero-ulnar head of flexor digitorum superficialis|Radial head of flexor digitorum superficialis|Flexor digitorum profundus|Extensor digitorum|Supinator|Deep head of pronator teres|Superficial head of pronator teres|Pronator quadratus|Palmaris longus muscle)\.[lr]$/, cardiovascular:/^(Axillary artery|Axillary vein|Brachial artery|Brachial veins|Deep brachial artery|Radial artery|Radial veins|Ulnar artery|Ulnar veins|Cephalic vein|Basilic vein|Median antebrachial vein|Median cubital vein)\.[lr]$/, nervous:/^(Axillary nerve|Median nerve|Ulnar nerve|Radial nerve|Musculocutaneous nerve|Deep branch of radial nerve|Superficial branch of radial nerve|Deep branch of ulnar nerve|Superficial branch of ulnar nerve|Lateral antebrachial cutaneous nerve|Medial antebrachial cutaneous nerve)\.[lr]$/};
let renderer,scene,camera,reference,init,stream,tracker,raf=0,generation=0,mode='idle',startupTimer=0,queue=Promise.resolve(),lastTime=-1,lastFrameAt=0,mirrorLive=false,lastRendered=null,frozenPose=null;
const meshes=[];const upper=new THREE.Matrix4(),lower=new THREE.Matrix4();
const status=t=>{$('status').textContent=t;$('label').textContent=t;const d=$('status-details');if(d){d.querySelector('summary').title=t;d.dataset.state=t.includes('Arm gevolgd')?'ok':/Kon |Geen cameratoegang|Trackingfout|camera gestopt/.test(t)?'bad':'';if(d.dataset.state==='bad')d.open=true;}};
const current=t=>t===generation&&!document.hidden;
const close=t=>{try{t?.close()}catch{}};
const release=s=>s?.getTracks().forEach(t=>t.stop());
function buttons(next){mode=next;const idle=next==='idle';$('start').disabled=!idle&&next!=='frozen';$('demo').disabled=!idle;$('camera').disabled=!idle;$('stage-stop').hidden=idle;$('modebadge').hidden=next!=='frozen';$('arm-intro').hidden=!idle;$('side').disabled=next==='frozen';$('freeze').disabled=true;if(next!=='frozen')rail.showFrozenInfo(false);}
function blank(){lastRendered=null;$('freeze').disabled=true;for(const m of meshes)m.mesh.visible=false;stage.dataset.visibleMeshes='0';stage.dataset.visibleLayers='';stage.dataset.depthMode='';renderer?.clear();}
function stop(text='Camera uit. Kies een nieuwe proef.'){generation++;clearTimeout(startupTimer);cancelAnimationFrame(raf);raf=0;release(stream);stream=null;video.pause();video.srcObject=null;video.hidden=true;close(tracker);tracker=null;lastTime=-1;frozenPose=null;blank();buttons('idle');status(text);}
// Soft layers use a bounded, approximate elbow blend. This is visualization,
// not a biomechanical simulation, measured tissue shape, or diagnosis.
function makeMaterial(sys){return new THREE.ShaderMaterial({side:THREE.DoubleSide,transparent:true,depthWrite:false,uniforms:{upper:{value:upper},lower:{value:lower},color:{value:new THREE.Color(systems[sys])},opacity:{value:.8}},vertexShader:`uniform mat4 upper;uniform mat4 lower;attribute float armMix;varying float light;void main(){vec4 p=vec4(position,1.);vec3 n=normalize(mix(mat3(upper)*normal,mat3(lower)*normal,armMix));light=.5+.5*abs(dot(n,normalize(vec3(.4,.6,1.))));gl_Position=projectionMatrix*viewMatrix*mix(upper*p,lower*p,armMix);}`,fragmentShader:`uniform vec3 color;uniform float opacity;varying float light;void main(){gl_FragColor=vec4(color*light,opacity);}`});}
async function boot(){if(!init){init=(async()=>{
reference=await fetch('./arm/arm-rig-reference.json').then(r=>{if(!r.ok)throw Error('Referentie ontbreekt');return r.json()});
renderer=new THREE.WebGLRenderer({canvas:$('overlay'),alpha:true,antialias:true});renderer.setClearColor(0,0);renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));scene=new THREE.Scene();camera=new THREE.OrthographicCamera(0,stage.clientWidth,0,stage.clientHeight,.1,100000);camera.position.z=20000;
const draco=new DRACOLoader().setDecoderPath('/tools/anatomie/draco/');draco.setWorkerLimit(2);const loader=new GLTFLoader().setDRACOLoader(draco);
try {for(const sys of Object.keys(systems)){const gltf=await loader.loadAsync(`./arm/arm-${sys}.glb`);gltf.scene.updateMatrixWorld(true);const material=makeMaterial(sys);gltf.scene.traverse(n=>{if(!n.isMesh)return;let owner=n,name='';while(owner){const candidate=owner.userData?.name||owner.name;if(names[sys].test(candidate)){name=candidate;break;}owner=owner.parent;}if(!name)return;const side=name.slice(-1),ref=reference.sides[side];const geom=n.geometry.clone().applyMatrix4(n.matrixWorld);if(!geom.attributes.normal)geom.computeVertexNormals();const pos=geom.attributes.position, weights=new Float32Array(pos.count),blend=elbowWeights(ref);for(let i=0;i<pos.count;i++)weights[i]=sys==='skeletal'?(name.startsWith('Humerus.')?0:1):blend(pos.getX(i),pos.getY(i),pos.getZ(i));geom.setAttribute('armMix',new THREE.BufferAttribute(weights,1));geom.computeBoundingSphere();const mesh=new THREE.Mesh(geom,material);mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=Object.keys(systems).indexOf(sys);scene.add(mesh);meshes.push({mesh,side,sys,name});});}if(Object.keys(systems).some(sys=>!meshes.some(m=>m.sys===sys)))throw Error('Anatomische laag ontbreekt');}
finally{draco.dispose();}
resize();blank();
})().catch(error=>{init=null;for(const entry of meshes.splice(0)){entry.mesh.geometry.dispose();entry.mesh.material.dispose();}renderer?.dispose();renderer=null;throw error;});}return init;}
function resize(){if(!renderer||!camera)return;const w=stage.clientWidth,h=stage.clientHeight;renderer.setSize(w,h,false);camera.right=w;camera.bottom=h;camera.updateProjectionMatrix();if(mode==='frozen'&&frozenPose)renderFrozen();}
new ResizeObserver(resize).observe(stage);
function render(result){
  if(!result.valid){blank();return false;}
  upper.fromArray(result.segments.upper.matrix);lower.fromArray(result.segments.forearm.matrix);
  const structure=$('structure').value;
  for(const {mesh,sys,side,name} of meshes){mesh.visible=side===result.side&&$(sys).checked&&(structure==='all'||name===structure+'.'+result.side);mesh.material.uniforms.opacity.value=Number($('opacity').value)*(sys==='skeletal'?1:.72);}
  const visible=meshes.filter(m=>m.mesh.visible);
  for(const {mesh} of visible){
    const sphere=mesh.geometry.boundingSphere;
    const [min,max]=depthBoundsForSphere(sphere.center.toArray(),sphere.radius,result.segments);
    if(min<camera.position.z-camera.far+10||max>camera.position.z-camera.near-10){blank();return false;}
  }
  stage.dataset.visibleMeshes=String(visible.length);stage.dataset.visibleLayers=[...new Set(visible.map(m=>m.sys))].sort().join(',');stage.dataset.depthMode=result.depthMode;
  renderer.render(scene,camera);
  if(mode==='live'||mode==='demo'){
    lastRendered=visible.length?{valid:true,side:result.side,depthMode:result.depthMode,viewWidth:stage.clientWidth,viewHeight:stage.clientHeight,segments:Object.fromEntries(Object.entries(result.segments).map(([k,v])=>[k,{matrix:[...v.matrix],scale:v.scale}]))}:null;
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
      render(fit(landmarks,worldLandmarks,false,w,h));next(token,tick);
    }catch{stop('De cameravrije proef is gestopt.');}
  }tick();
}
function live(token){
  lastTime=-1;lastFrameAt=performance.now();let filtered=null,filteredWorld=null,previousSide=null,said='';
  const report=t=>{if(t!==said){said=t;status(t);}};
  // Filter image and model-world coordinates from the same observation with
  // the same gain; never substitute an older world pose for a missing one.
  const smooth=(points,previous,ids)=>{
    if(!points)return null;
    const stable=[...points];for(const id of ids){const point=points[id],old=previous?.[id];if(!point||!old)continue;
      stable[id]={...point};for(const key of ['x','y','z'])if(Number.isFinite(old[key])&&Number.isFinite(point[key]))stable[id][key]=old[key]+.78*(point[key]-old[key]);
    }return stable;
  };
  function tick(now){
    if(!current(token))return;
    try{
      if(video.readyState<2||video.currentTime===lastTime){if(now-lastFrameAt>6000){stop('Geen nieuw camerabeeld; camera gestopt.');return;}next(token,tick);return;}
      lastTime=video.currentTime;lastFrameAt=now;
      const side=$('side').value,pose=tracker.detectForVideo(video,now),people=pose.landmarks?.length||0,mirrored=mirrorLive;
      if(people!==1){filtered=filteredWorld=null;blank();report(people>1?'Meerdere personen in beeld; houd één persoon in beeld.':'Geen betrouwbare armregistratie. Houd één persoon volledig in beeld.');next(token,tick);return;}
      const marks=pose.landmarks[0],world=pose.worldLandmarks?.[0];
      const raw=fit(marks,world,mirrored,video.videoWidth,video.videoHeight);
      if(!raw.valid){filtered=filteredWorld=null;blank();report(raw.reason.startsWith('depth_')||raw.reason.includes('world')||raw.reason.includes('depth')?'Geen betrouwbare armregistratie. Diepte onzeker: draai je arm iets zijwaarts.':'Geen betrouwbare armregistratie. Houd schouder, elleboog en pols volledig in beeld.');}
      else{
        if(previousSide!==side||Boolean(filteredWorld)!==Boolean(world))filtered=filteredWorld=null;
        const ids=side==='r'?[12,14,16]:[11,13,15];
        const stable=smooth(marks,filtered,ids),stableWorld=smooth(world,filteredWorld,ids);
        let result=fit(stable,stableWorld,mirrored,video.videoWidth,video.videoHeight);
        // Smoothing two fast-changing model outputs may introduce inconsistency.
        // If that happens, use the already-gated current frame, not an old pose.
        if(!result.valid){result=raw;filtered=marks;filteredWorld=world||null;}else{filtered=stable;filteredWorld=stableWorld;}
        previousSide=side;
        if(render(result))report(result.depthMode==='estimated-depth'?'Arm gevolgd · geschatte relatieve diepte, geen meting':'Arm gevolgd · vlakke weergave; diepte onbekend');
        else report('Geen betrouwbare armregistratie. Model valt buiten het veilige weergavebereik.');
      }
      next(token,tick);
    }catch{stop('Trackingfout; camera gestopt.');}
  }next(token,tick);
}
async function loadTracker(token){let t;try{const vision=await import('./vendor/vision_bundle.mjs'),files=await vision.FilesetResolver.forVisionTasks('./vendor/wasm');if(!current(token))return false;const options=delegate=>({baseOptions:{modelAssetPath:'./vendor/models/pose_landmarker_lite.task',delegate},canvas:document.createElement('canvas'),runningMode:'VIDEO',numPoses:2,outputSegmentationMasks:false});t=await vision.PoseLandmarker.createFromOptions(files,options('CPU'));if(!current(token))return false;tracker=t;t=null;return true;}finally{close(t);}}
$('start').onclick=async()=>{if(mode==='frozen')stop();if(mode!=='idle'||document.hidden)return;const token=++generation;buttons('loading');status('Camera voorbereiden…');startupTimer=setTimeout(()=>{if(current(token)&&mode==='loading')stop('Opstarten duurde te lang; camera gestopt.');},45000);try{const facing=$('camera').value;const requested=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:facing},width:{ideal:1280},height:{ideal:720}},audio:false});if(!current(token)){release(requested);return;}stream=requested;video.srcObject=stream;const actualFacing=stream.getVideoTracks()[0]?.getSettings()?.facingMode;mirrorLive=(actualFacing||facing)==='user';video.classList.toggle('mirror',mirrorLive);for(const track of stream.getTracks())track.addEventListener('ended',()=>{if(current(token))stop('Camera is verbroken.');},{once:true});await video.play();if(!current(token))return;video.hidden=false;await boot();if(!current(token))return;const job=queue.then(()=>current(token)&&loadTracker(token));queue=job.catch(()=>{});if(!await job||!current(token))return;clearTimeout(startupTimer);buttons('live');status('Wacht op de arm…');live(token);}catch(error){if(current(token))stop(error?.name==='NotAllowedError'?'Geen cameratoegang. Gebruik de cameravrije proef.':'Kon de camera of het 3D-model niet starten.');}};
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

const layerInfo={skeletal:'Botten · Steunen je arm en vormen de gewrichten.',muscular:'Spieren · Trekken aan botten via pezen om beweging mogelijk te maken.',cardiovascular:'Bloedvaten · Vervoeren zuurstof, voedingsstoffen en afvalstoffen.',nervous:'Zenuwen · Geleiden signalen tussen arm, ruggenmerg en hersenen.'};
function updateLayerInfo(){const selected=Object.keys(systems).filter(k=>$(k).checked);$('arm-layer-info').textContent=structureSelect.value!=='all'?(functions[structureSelect.value]||''):selected.length===1?layerInfo[selected[0]]:selected.length?'Vergelijk de gekozen lagen in hetzelfde armbeeld.':'Kies een anatomische laag.';}
for(const k of Object.keys(systems))$(k).addEventListener('change',()=>{if(k!=='skeletal'&&$(k).checked){structureSelect.value='all';atlasSelection();}updateLayerInfo();});
structureSelect.addEventListener('change',updateLayerInfo);
function renderFrozen(){if(stage.clientWidth>0&&stage.clientHeight>0)render(fitFrozenPose(frozenPose,stage.clientWidth,stage.clientHeight));}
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
