// The body below the head as one part of the shared mirror scene: torso with
// organs, arms and legs. It owns no camera, controls or tracker; the page hands it
// the pose that was just observed. Geometry is loaded per region and per layer,
// only once that region is in view and that layer is switched on.
import * as THREE from 'three';
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';
import {DRACOLoader} from './vendor/loaders/DRACOLoader.js';
import {registerArm,registerTorso,filterArmFrame,applyMatrix} from './arm-registration.mjs';
import {elbowWeights} from './arm-deformation.mjs';
import {organGroup,organAppearance} from './mirror-view.mjs';
import {pairHands} from './hand-validation.mjs';
// Atlas system -> shared layer, X-ray colour, solid colour, draw order.
const LOOK={skeletal:['skull',0xbfe3ff,0xe9e2cf,0],visceral:['organs',0xffb48a,0xc98b74,1],lymphatic:['organs',0xc79bff,0x7d4a63,1],cardiovascular:['vessels',0xff5a68,0xc22f3a,2],nervous:['nerves',0xffe08a,0xe6bd4c,3],muscular:['muscles',0xff6b5e,0xb5453c,4]};
const REGIONS={arms:['skeletal','muscular','cardiovascular','nervous'],torso:['skeletal','visceral','lymphatic','cardiovascular','nervous','muscular'],legs:['skeletal','muscular','cardiovascular','nervous']};
const ARM_NAMES={skeletal:/^(Humerus|Radius|Ulna)\.[lr]$/, muscular:/^(Long head of biceps brachii|Short head of biceps brachii|Long head of triceps brachii|Medial head of triceps brachii|Lateral head of triceps brachii|Brachialis muscle|Brachioradialis muscle|Coracobrachialis muscle|Anconeus muscle|Extensor carpi radialis brevis|Extensor carpi radialis longus|Humeral head of extensor carpi ulnaris|Ulnar head of extensor carpi ulnaris|Flexor carpi radialis|Humeral head of flexor carpi ulnaris|Ulnar head of flexor carpi ulnaris|Humero-ulnar head of flexor digitorum superficialis|Radial head of flexor digitorum superficialis|Flexor digitorum profundus|Extensor digitorum|Supinator|Deep head of pronator teres|Superficial head of pronator teres|Pronator quadratus|Palmaris longus muscle)\.[lr]$/, cardiovascular:/^(Axillary artery|Axillary vein|Brachial artery|Brachial veins|Deep brachial artery|Radial artery|Radial veins|Ulnar artery|Ulnar veins|Cephalic vein|Basilic vein|Median antebrachial vein|Median cubital vein)\.[lr]$/, nervous:/^(Axillary nerve|Median nerve|Ulnar nerve|Radial nerve|Musculocutaneous nerve|Deep branch of radial nerve|Superficial branch of radial nerve|Deep branch of ulnar nerve|Superficial branch of ulnar nerve|Lateral antebrachial cutaneous nerve|Medial antebrachial cutaneous nerve)\.[lr]$/};
// The heart belongs to organs and to vessels; veins are blue as in the atlas.
const HEART=/^(Left|Right) (ventricle|atrium)$/;
const TINT=[[HEART,0xb23a3a,0xff7a7a],[/lung/,0xd9a3a0,0xffc2c0],[/bronchus|Trachea/,0xd8d2c0,0xdfeaf2],[/Liver/,0x8a4636,0xd98a6a],[/Gallbladder/,0x6f8f4a,0xb6e07a],[/Stomach|Oesophagus|Duodenum/,0xd09a84,0xffc4a8],[/colon/,0xb98468,0xf0b48f],[/Jejunum/,0xd6a48c,0xffcdb0],[/Pancreas|Suprarenal|Thyroid/,0xd9b36a,0xffdf9a],[/Kidney/,0x8f4a44,0xe08a80],[/bladder/,0xd8c08a,0xffe7b0],[/vein|vena|Pulmonary trunk|pulmonary artery|Bifurcation/i,0x4f6fb5,0x7fa8ff],[/pulmonary vein/,0xc22f3a,0xff5a68]];
// Muscles that bridge trunk and limb bend between both placements.
const BRIDGE=[[/deltoid/,'arm'],[/Gluteus|Tensor fasciae/,'leg']];
const LABELS={'Humerus':'Opperarmbeen','Radius':'Spaakbeen','Ulna':'Ellepijp','Clavicle':'Sleutelbeen','Scapula':'Schouderblad','Body of sternum':'Borstbeen','Fifth rib':'Ribben','Vertebra L2':'Wervelkolom','Hip bone':'Bekken','Femur':'Dijbeen','Patella':'Knieschijf','Tibia':'Scheenbeen','Fibula':'Kuitbeen','Calcaneus':'Hielbeen',
 'Long head of biceps brachii':'Biceps','Long head of triceps brachii':'Triceps','Sternocostal head of pectoralis major muscle':'Grote borstspier','Rectus abdominis muscle':'Rechte buikspier','Acromial part of deltoid muscle':'Deltaspier','Rectus femoris muscle':'Rechte dijspier','Medial head of gastrocnemius':'Kuitspier','Tibialis anterior muscle':'Scheenbeenspier',
 'Left ventricle':'Hart','Superior lobe of left lung':'Long','Superior lobe of right lung':'Long','Liver':'Lever','Stomach':'Maag','Spleen':'Milt','Kidney':'Nier','Transverse colon':'Dikke darm','Jejunum':'Dunne darm','Urinary bladder':'Blaas',
 'Aortic arch':'Aorta','Superior vena cava':'Bovenste holle ader','Brachial artery':'Bovenarmslagader','Radial artery':'Spaakbeenslagader','Femoral artery':'Dijslagader','White matter of spinal cord':'Ruggenmerg','Median nerve':'Middelste armzenuw','Ulnar nerve':'Ellepijpzenuw','Sciatic nerve':'Heupzenuw'};
export const POINTS={'arm-r':[12,14,16],'arm-l':[11,13,15],'leg-r':[24,26,28],'leg-l':[23,25,27]};
const VERT=`uniform mat4 upper;uniform mat4 lower;attribute float armMix;varying vec3 vN;varying float vDepth;
void main(){vec4 p=vec4(position,1.);vec4 placed=mix(upper*p,lower*p,armMix);vDepth=placed.z;vN=mix(mat3(upper)*normal,mat3(lower)*normal,armMix);gl_Position=projectionMatrix*viewMatrix*placed;}`;
// Same two looks as the head: lit and solid, or glowing edges.
const FRAG=`uniform vec3 uColor,uSolid;uniform float uMode,uGain,uFeather,uOpacity;varying vec3 vN;varying float vDepth;
void main(){vec3 n=normalize(vN);if(n.z<0.)n=-n;float soft=uFeather>.001?smoothstep(0.,uFeather,n.z):1.;
gl_FragDepthEXT=clamp(.5-vDepth/40000.,.01,.99);
if(uMode>.5){float d=max(dot(n,normalize(vec3(.35,-.55,.76))),0.);gl_FragColor=vec4(uSolid*(.28+.78*d)*uGain+vec3(.25)*pow(1.-n.z,2.5),soft*uOpacity);}
else gl_FragColor=vec4(uColor,clamp((.035+.95*pow(1.-n.z,2.1))*uGain,0.,1.)*soft*uOpacity);}`;
// Thin vessels and nerves catch little light; stacked muscles glow too much.
const GAIN={skull:[1,.9],muscles:[1.15,.42],organs:[1.25,.55],vessels:[1.6,1],nerves:[1.5,1]};

// The hand tracker sees the wrist far better than the pose tracker. When one
// hand clearly belongs to this wrist, both parts share exactly that point.
export function shareWrist(marks,side,hands,vw,vh){
 const id=POINTS['arm-'+side][2],wrist=marks?.[id];if(!wrist)return {marks,hand:-1};
 const hand=pairHands(marks,hands,vw,vh)[side];if(hand<0)return {marks,hand:-1};
 const out=[...marks],p=hands[hand][0];
 out[id]={...wrist,x:p.x,y:p.y,visibility:Math.max(wrist.visibility||0,.9)};
 return {marks:out,hand};
}
// Scale and move a finished placement around its own elbow.
export function adjusted(matrix,k,pivot,offset){
 const m=matrix.map((v,i)=>i%4===3?v:v*k);
 m[12]+=pivot[0]*(1-k)+offset[0];m[13]+=pivot[1]*(1-k)+offset[1];return m;
}

export async function createBody(base){
 const json=name=>fetch(base+name).then(r=>{if(!r.ok)throw Error('Referentie ontbreekt');return r.json();});
 const [arm,rest]=await Promise.all([json('arm-rig-reference.json'),json('body-reference.json')]);
 const limbs={'arm-r':arm.sides.r,'arm-l':arm.sides.l,'leg-r':rest.legs.r,'leg-l':rest.legs.l};
 // Torso behind the head, limbs in front of it.
 const trunk=new THREE.Scene(),scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(0,1,0,1,.1,100000);camera.position.z=20000;
 const parts={},meshes=[],loads={};
 for(const key of ['torso',...Object.keys(limbs)])parts[key]={upper:{value:new THREE.Matrix4()},lower:{value:new THREE.Matrix4()},result:null,previous:null,at:-1e9,unit:0};
 const draco=new DRACOLoader().setDecoderPath('/tools/anatomie/draco/');draco.setWorkerLimit(2);
 const loader=new GLTFLoader().setDRACOLoader(draco),materials=new Map();
 function material(key,upper,lower,solid,xray,organ){
  const id=[key,solid,xray,organ].join();
  if(!materials.has(id))materials.set(id,new THREE.ShaderMaterial({vertexShader:VERT,fragmentShader:FRAG,extensions:{fragDepth:true},side:THREE.DoubleSide,transparent:true,uniforms:{upper,lower,uColor:{value:new THREE.Color(xray)},uSolid:{value:new THREE.Color(solid)},uMode:{value:1},uGain:{value:1},uFeather:{value:0},uOpacity:{value:1}}}));
  return materials.get(id);
 }
 const smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
 function weigh(geometry,at){const pos=geometry.attributes.position,out=new Float32Array(pos.count);for(let i=0;i<pos.count;i++)out[i]=at(pos.getX(i),pos.getY(i),pos.getZ(i));geometry.setAttribute('armMix',new THREE.BufferAttribute(out,1));}
 async function load(region,sys){
  const [layer,xray,solid,order]=LOOK[sys],gltf=await loader.loadAsync(base+(region==='arms'?'arm':region)+`-${sys}.glb`);
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(n=>{
   if(!n.isMesh)return;let owner=n,full='';
   while(owner){const c=owner.userData?.name||owner.name;if(c&&(region!=='arms'||ARM_NAMES[sys].test(c))){full=c;break;}owner=owner.parent;}
   if(!full)return;
   const side=/\.[lr]$/.test(full)?full.slice(-1):'',name=side?full.slice(0,-2):full,geom=n.geometry.clone().applyMatrix4(n.matrixWorld);
   if(!geom.attributes.normal)geom.computeVertexNormals();
   const bridge=region==='torso'&&side&&BRIDGE.find(([test])=>test.test(name)),key=region==='torso'?'torso':(region==='arms'?'arm-':'leg-')+side;
   let mix=()=>0,upper=parts[key].upper,lower=parts[key].lower,id=key;
   if(bridge){
    const limb=bridge[1]+'-'+side,ref=limbs[limb],s=ref.shoulder.xyz,d=ref.elbow.xyz.map((v,i)=>v-s[i]),len=Math.hypot(...d),reach=bridge[1]==='arm'?[-.02,.09]:[-.05,.08];
    lower=parts[limb].upper;id=limb+'-bridge';mix=(x,y,z)=>smooth(...reach,((x-s[0])*d[0]+(y-s[1])*d[1]+(z-s[2])*d[2])/len);
   }else if(key!=='torso'){
    const blend=elbowWeights(limbs[key],region==='legs'?.05:.035);
    mix=sys==='skeletal'?()=>/^(Humerus|Femur|Patella)$/.test(name)?0:1:blend;
   }
   weigh(geom,mix);geom.computeBoundingSphere();
   const organ=layer==='organs'||HEART.test(name)?organGroup(name):'',tint=TINT.find(([test])=>test.test(name)&&!(test.source.includes('vein|vena')&&/pulmonary vein/.test(name))),mesh=new THREE.Mesh(geom,material(id,upper,lower,tint?.[1]??solid,tint?.[2]??xray,organ));
   mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=order;(region==='torso'?trunk:scene).add(mesh);
   meshes.push({mesh,key,layer,also:HEART.test(name)?'organs':'',side,name,organ,order,bridge:bridge?bridge[1]+'-'+side:''});
  });
 }
 const wants=(S,region)=>REGIONS[region].filter(sys=>S[LOOK[sys][0]]||S.organs&&region==='torso'&&sys==='cardiovascular');
 function need(S){
  for(const region of Object.keys(REGIONS)){
   const inView=region==='torso'?parts.torso.result:Object.keys(limbs).some(k=>k.startsWith(region.slice(0,3))&&parts[k].result);
   if(inView)for(const sys of wants(S,region)){
    const key=region+sys;if(loads[key])continue;
    const state=loads[key]={region,sys,state:'loading'};
    load(region,sys).then(()=>{state.state='ready';}).catch(()=>{state.state='error';});
   }
  }
 }
 const place=(key,m)=>applyMatrix(m.elements,limbs[key].elbow.xyz);
 const joints=key=>{const r=limbs[key],p=parts[key];return [applyMatrix(p.upper.value.elements,r.shoulder.xyz),place(key,p.lower.value),applyMatrix(p.lower.value.elements,r.wrist.xyz)];};
 let shown=[],headDepth=null;
 const chest=[0,1.25,0];
 return {
  camera,scene,trunk,
  /** One observed pose. A part missed for a single frame stays for a moment. */
  track({landmarks,worldLandmarks,hands=[],vw,vh,w,h,now}){
   const size={videoWidth:vw,videoHeight:vh,viewWidth:w,viewHeight:h};
   for(const key of Object.keys(limbs)){
    const p=parts[key],ids=POINTS[key],isArm=key.startsWith('arm'),side=key.slice(-1);
    // Legs use the same three-joint registration under the arm's point numbers.
    const wrist=isArm?shareWrist(landmarks,side,hands,vw,vh):{marks:landmarks,hand:-1},own=wrist.marks,slots=side==='r'?[12,14,16]:[11,13,15];
    const pick=list=>{if(isArm||!list)return list;const out=[];ids.forEach((from,i)=>{out[slots[i]]=list[from];});return out;};
    const marks=pick(own),world=pick(worldLandmarks),reference={sides:{[side]:limbs[key]}};
    // A tracked hand on this wrist, or a limb that was just drawn, is evidence of its
    // own; otherwise an elbow at the edge of the picture makes the limb blink.
    const threshold=wrist.hand>=0||p.result?.5:.65;
    const fit=(m,q)=>registerArm({side,threshold,landmarks:m,worldLandmarks:q,reference,...size,mirrored:false});
    let result=marks?fit(marks,world):{valid:false};
    if(result.valid){
     const frame={side,landmarks:marks,worldLandmarks:world,previous:p.previous,time:now,width:vw,height:vh},calm=filterArmFrame(frame),better=fit(calm.landmarks,calm.worldLandmarks);
     if(better.valid){result=better;p.previous=calm;}else p.previous=filterArmFrame({...frame,previous:null});
     p.result={upper:[...result.segments.upper.matrix],lower:[...result.segments.forearm.matrix]};p.unit=result.segments.forearm.scale/100;p.at=now;
     // Every segment shares the shoulder-midpoint depth origin of the torso.
     const a=worldLandmarks?.[11],b=worldLandmarks?.[12],joint=world?.[slots[0]];
     if([a?.z,b?.z,joint?.z].every(Number.isFinite)){
      const z=-(joint.z-(a.z+b.z)/2)*result.segments.upper.scale;
      p.result.upper[14]+=z;p.result.lower[14]+=z;
     }
    }else if(now-p.at>220){p.result=null;p.previous=null;}
   }
   const p=parts.torso,t=landmarks?registerTorso({landmarks,worldLandmarks,reference:rest,...size}):{valid:false};
   if(t.valid){
    // The trunk moves slowly: follow a real move, ignore tracker shiver.
    const old=p.result?.upper,move=old?Math.hypot(...[0,1,2].map(i=>applyMatrix(old,chest)[i]-applyMatrix(t.matrix,chest)[i]))/t.scale:1,gain=Math.min(1,.22+move*14);
    const m=old&&now-p.at<400?old.map((v,i)=>v+(t.matrix[i]-v)*gain):t.matrix;p.result={upper:m,lower:m,hips:t.hips};p.unit=t.scale/100;p.at=now;
   }else if(now-p.at>350)p.result=null;
   const nose=worldLandmarks?.[0],left=worldLandmarks?.[11],right=worldLandmarks?.[12];
   headDepth=p.result&&[nose?.z,left?.z,right?.z].every(Number.isFinite)?-(nose.z-(left.z+right.z)/2)*p.unit*100:null;
  },
  clear(){for(const p of Object.values(parts)){p.result=null;p.previous=null;p.at=-1e9;}headDepth=null;},
  clearHistory(){for(const p of Object.values(parts))p.previous=null;},
  wristDepth(side){const key='arm-'+side;return parts[key]?.result?joints(key)[2][2]:null;},
  headDepth:()=>headDepth,
  loadStatus(S){const active=Object.values(loads).filter(o=>wants(S,o.region).includes(o.sys));return {loading:active.some(o=>o.state==='loading'),failed:active.filter(o=>o.state==='error').map(o=>({region:o.region,system:o.sys}))};},
  retryLoads(){for(const [key,state] of Object.entries(loads))if(state.state==='error')delete loads[key];},
  /** Apply the shared settings; returns the parts that are really drawn. */
  update(S,w,h){
   need(S);const seen=new Set();
   for(const p of Object.values(parts)){
    if(!p.result)continue;
    const key=Object.keys(parts).find(k=>parts[k]===p),pivot=key==='torso'?applyMatrix(p.result.upper,chest):applyMatrix(p.result.lower,limbs[key].elbow.xyz),offset=[(S.flip?-1:1)*S.ax*p.unit,-S.ay*p.unit];
    p.upper.value.fromArray(adjusted(p.result.upper,S.as,pivot,offset));p.lower.value.fromArray(adjusted(p.result.lower,S.as,pivot,offset));
   }
   // A bridge muscle next to an unseen limb rests in the pose of the trunk.
   for(const key of Object.keys(limbs))if(!parts[key].result&&parts.torso.result)parts[key].upper.value.copy(parts.torso.upper.value);
   const solid=S.style==='solid';
   for(const m of meshes){
    const organ=m.organ?organAppearance(S,m.organ):{visible:true,opacity:1},asOrgan=S.organs&&!!m.organ;
    m.mesh.visible=!!parts[m.key].result&&!!(S[m.layer]||m.also&&S[m.also])&&(!asOrgan||organ.visible||m.layer==='vessels'&&S.vessels);
    const alpha=asOrgan?organ.opacity:1;if(alpha<=0)m.mesh.visible=false;
    if(m.mesh.visible)seen.add(m.key);
    const mat=m.mesh.material,u=mat.uniforms,g=GAIN[m.also&&S.organs?'organs':m.layer];
    u.uMode.value=solid?1:0;u.uGain.value=(solid?Math.min(1.25,.6+.4*S.bright):S.bright)*g[solid?0:1];u.uFeather.value=S.feather*.5;u.uOpacity.value=alpha;
    m.mesh.renderOrder=alpha<1?20:m.order;
    if(mat.depthTest!==solid||mat.depthWrite!==(solid&&alpha===1)||mat.blending!==(solid?THREE.NormalBlending:THREE.AdditiveBlending)){mat.depthTest=solid;mat.depthWrite=solid&&alpha===1;mat.blending=solid?THREE.NormalBlending:THREE.AdditiveBlending;mat.needsUpdate=true;}
   }
   camera.right=w;camera.bottom=h;camera.updateProjectionMatrix();shown=[...seen];return shown;
  },
  shown:()=>shown,present:()=>Object.keys(parts).filter(k=>parts[k].result),
  unit:key=>parts[key||shown[0]]?.unit||0,
  /** Distance in pixels from a point to the nearest drawn part. */
  distance(x,y){return Math.min(1e9,...shown.flatMap(key=>{
   if(key==='torso'){const m=parts.torso.upper.value.elements,a=applyMatrix(m,[-.15,1.4,0]),b=applyMatrix(m,[.15,.9,0]);return [x>Math.min(a[0],b[0])&&x<Math.max(a[0],b[0])&&y>Math.min(a[1],b[1])&&y<Math.max(a[1],b[1])?0:1e9];}
   const j=joints(key);return [[j[0],j[1]],[j[1],j[2]]].map(([a,b])=>{const vx=b[0]-a[0],vy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*vx+(y-a[1])*vy)/(vx*vx+vy*vy||1)));return Math.hypot(x-a[0]-t*vx,y-a[1]-t*vy);});
  }));},
  /** Names for one torso, one arm and one leg, so the picture stays readable. */
  labels(S){
   const first=k=>shown.find(s=>s.startsWith(k));
   return ['torso',first('arm'),first('leg')].filter(k=>shown.includes(k)).map(key=>{
    const texts=new Set(),m=parts[key];
    const items=meshes.filter(o=>o.key===key&&o.mesh.visible&&LABELS[o.name]&&(key!=='torso'||o.side!=='r')).filter(o=>{const t=LABELS[o.name];if(texts.has(t))return false;texts.add(t);return true;}).map(o=>{
     const c=o.mesh.geometry.boundingSphere.center.toArray(),low=key!=='torso'&&c[1]<limbs[key].elbow.xyz[1];return {text:LABELS[o.name],layer:o.also&&S.organs?'organs':o.layer,at:applyMatrix(m[low?'lower':'upper'].value.elements,c)};});
    return {key,items,center:key==='torso'?applyMatrix(m.upper.value.elements,chest):place(key,m.lower.value),reach:m.unit*(key==='torso'?17:7)};
   });
  },
 };
}
