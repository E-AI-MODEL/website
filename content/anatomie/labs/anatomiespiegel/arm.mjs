// Both arms as one part of the shared mirror scene. This module owns no camera,
// page controls or tracker: the page hands it the pose that was just observed.
import * as THREE from 'three';
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';
import {DRACOLoader} from './vendor/loaders/DRACOLoader.js';
import {registerArm,depthBoundsForSphere,filterArmFrame,applyMatrix} from './arm-registration.mjs';
import {elbowWeights} from './arm-deformation.mjs';
// Atlas system -> layer shared with the head, X-ray colour, solid colour, order.
const LOOK={skeletal:['skull',0xbfe3ff,0xe9e2cf,0],muscular:['muscles',0xff6b5e,0xb5453c,1],cardiovascular:['vessels',0xff5a68,0xc22f3a,2],nervous:['nerves',0xffe08a,0xe6bd4c,3]};
const names={skeletal:/^(Humerus|Radius|Ulna)\.[lr]$/, muscular:/^(Long head of biceps brachii|Short head of biceps brachii|Long head of triceps brachii|Medial head of triceps brachii|Lateral head of triceps brachii|Brachialis muscle|Brachioradialis muscle|Coracobrachialis muscle|Anconeus muscle|Extensor carpi radialis brevis|Extensor carpi radialis longus|Humeral head of extensor carpi ulnaris|Ulnar head of extensor carpi ulnaris|Flexor carpi radialis|Humeral head of flexor carpi ulnaris|Ulnar head of flexor carpi ulnaris|Humero-ulnar head of flexor digitorum superficialis|Radial head of flexor digitorum superficialis|Flexor digitorum profundus|Extensor digitorum|Supinator|Deep head of pronator teres|Superficial head of pronator teres|Pronator quadratus|Palmaris longus muscle)\.[lr]$/, cardiovascular:/^(Axillary artery|Axillary vein|Brachial artery|Brachial veins|Deep brachial artery|Radial artery|Radial veins|Ulnar artery|Ulnar veins|Cephalic vein|Basilic vein|Median antebrachial vein|Median cubital vein)\.[lr]$/, nervous:/^(Axillary nerve|Median nerve|Ulnar nerve|Radial nerve|Musculocutaneous nerve|Deep branch of radial nerve|Superficial branch of radial nerve|Deep branch of ulnar nerve|Superficial branch of ulnar nerve|Lateral antebrachial cutaneous nerve|Medial antebrachial cutaneous nerve)\.[lr]$/};
const LABELS={'Humerus':'Opperarmbeen','Radius':'Spaakbeen','Ulna':'Ellepijp','Long head of biceps brachii':'Biceps','Long head of triceps brachii':'Triceps','Brachioradialis muscle':'Bovenarm-spaakbeenspier','Brachial artery':'Bovenarmslagader','Radial artery':'Spaakbeenslagader','Median nerve':'Middelste armzenuw','Ulnar nerve':'Ellepijpzenuw'};
// Thin vessels and nerves catch little light; stacked muscles glow too much.
const GAIN={skull:[1,.9],muscles:[1.15,.42],vessels:[1.7,1],nerves:[1.5,1]};
export const ARM_POINTS={r:[12,14,16],l:[11,13,15]};
const VERT=`uniform mat4 upper;uniform mat4 lower;attribute float armMix;varying vec3 vN;
void main(){vec4 p=vec4(position,1.);vN=mix(mat3(upper)*normal,mat3(lower)*normal,armMix);gl_Position=projectionMatrix*viewMatrix*mix(upper*p,lower*p,armMix);}`;
// Same two looks as the head: lit and solid, or glowing edges.
const FRAG=`uniform vec3 uColor,uSolid;uniform float uMode,uGain,uFeather;varying vec3 vN;
void main(){vec3 n=normalize(vN);if(n.z<0.)n=-n;float soft=uFeather>.001?smoothstep(0.,uFeather,n.z):1.;
if(uMode>.5){float d=max(dot(n,normalize(vec3(.35,-.55,.76))),0.);gl_FragColor=vec4(uSolid*(.28+.78*d)*uGain+vec3(.25)*pow(1.-n.z,2.5),soft);}
else gl_FragColor=vec4(uColor,clamp((.035+.95*pow(1.-n.z,2.1))*uGain,0.,1.)*soft);}`;
const finite=Number.isFinite;

// The hand tracker sees the wrist far better than the pose tracker. When one
// hand clearly belongs to this wrist, both parts share exactly that point.
export function shareWrist(marks,side,hands,vw,vh){
 const id=ARM_POINTS[side][2],wrist=marks?.[id];if(!wrist)return {marks,hand:-1};
 const near=hands.map((points,i)=>{const at=p=>[p.x*vw,p.y*vh],[x,y]=at(points[0]),[mx,my]=at(points[9]),palm=Math.hypot(mx-x,my-y);return {i,palm,d:Math.hypot(x-wrist.x*vw,y-wrist.y*vh)};}).filter(h=>h.palm>8&&h.d<h.palm*.75).sort((a,b)=>a.d-b.d);
 if(!near.length)return {marks,hand:-1};
 const out=[...marks],p=hands[near[0].i][0];
 out[id]={...wrist,x:p.x,y:p.y,visibility:Math.max(wrist.visibility||0,.9)};
 return {marks:out,hand:near[0].i};
}
// Scale and move a finished placement around its own elbow.
export function adjusted(matrix,k,pivot,offset){
 const m=matrix.map((v,i)=>i%4===3?v:v*k);
 m[12]+=pivot[0]*(1-k)+offset[0];m[13]+=pivot[1]*(1-k)+offset[1];return m;
}

export async function createArms(base){
 const reference=await fetch(base+'arm-rig-reference.json').then(r=>{if(!r.ok)throw Error('Referentie ontbreekt');return r.json();});
 const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(0,1,0,1,.1,100000);camera.position.z=20000;
 const sides={},meshes=[];
 for(const side of ['r','l'])sides[side]={upper:{value:new THREE.Matrix4()},lower:{value:new THREE.Matrix4()},result:null,previous:null,at:-1e9,reason:''};
 const draco=new DRACOLoader().setDecoderPath('/tools/anatomie/draco/');draco.setWorkerLimit(2);
 const loader=new GLTFLoader().setDRACOLoader(draco);
 try{await Promise.all(Object.entries(LOOK).map(async([sys,[layer,xray,solid,order]])=>{
  const gltf=await loader.loadAsync(base+`arm-${sys}.glb`);gltf.scene.updateMatrixWorld(true);
  const material={};
  for(const side of ['r','l'])material[side]=new THREE.ShaderMaterial({vertexShader:VERT,fragmentShader:FRAG,side:THREE.DoubleSide,transparent:true,uniforms:{upper:sides[side].upper,lower:sides[side].lower,uColor:{value:new THREE.Color(xray)},uSolid:{value:new THREE.Color(solid)},uMode:{value:1},uGain:{value:1},uFeather:{value:0}}});
  gltf.scene.traverse(n=>{
   if(!n.isMesh)return;let owner=n,name='';
   while(owner){const candidate=owner.userData?.name||owner.name;if(names[sys].test(candidate)){name=candidate;break;}owner=owner.parent;}
   if(!name)return;
   const side=name.slice(-1),ref=reference.sides[side],geom=n.geometry.clone().applyMatrix4(n.matrixWorld);
   if(!geom.attributes.normal)geom.computeVertexNormals();
   const pos=geom.attributes.position,weights=new Float32Array(pos.count),blend=elbowWeights(ref);
   for(let i=0;i<pos.count;i++)weights[i]=sys==='skeletal'?(name.startsWith('Humerus.')?0:1):blend(pos.getX(i),pos.getY(i),pos.getZ(i));
   geom.setAttribute('armMix',new THREE.BufferAttribute(weights,1));geom.computeBoundingSphere();
   const mesh=new THREE.Mesh(geom,material[side]);mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=order;scene.add(mesh);
   meshes.push({mesh,layer,side,name:name.slice(0,-2)});
  });
 }));}finally{draco.dispose();}
 const live=side=>!!sides[side].result;
 const elbow=side=>applyMatrix(sides[side].lower.value.elements,reference.sides[side].elbow.xyz);
 const joints=side=>{const r=reference.sides[side],s=sides[side];return [applyMatrix(s.upper.value.elements,r.shoulder.xyz),elbow(side),applyMatrix(s.lower.value.elements,r.wrist.xyz)];};
 let shown=[];
 return {
  reference,camera,scene,
  /** One observed pose; keeps an arm for a moment when a single frame misses it. */
  track({landmarks,worldLandmarks,hands=[],vw,vh,w,h,now}){
   for(const side of ['r','l']){
    const s=sides[side],{marks}=shareWrist(landmarks,side,hands,vw,vh);
    const place=(m,world)=>registerArm({side,landmarks:m,worldLandmarks:world,reference,videoWidth:vw,videoHeight:vh,viewWidth:w,viewHeight:h,mirrored:false});
    let result=marks?place(marks,worldLandmarks):{valid:false,reason:'missing_landmark'};
    if(result.valid){
     const frame={side,landmarks:marks,worldLandmarks,previous:s.previous,time:now,width:vw,height:vh},smooth=filterArmFrame(frame),better=place(smooth.landmarks,smooth.worldLandmarks);
     if(better.valid){result=better;s.previous=smooth;}else s.previous=filterArmFrame({...frame,previous:null});
     const deep=meshes.some(m=>{if(m.side!==side)return false;const b=m.mesh.geometry.boundingSphere,[lo,hi]=depthBoundsForSphere(b.center.toArray(),b.radius,result.segments);return lo<camera.position.z-camera.far+10||hi>camera.position.z-camera.near-10;});
     if(!deep){s.result={upper:[...result.segments.upper.matrix],lower:[...result.segments.forearm.matrix],scale:result.segments.forearm.scale,depth:result.depthMode};s.at=now;s.reason='';continue;}
    }
    s.reason=result.reason||'';if(now-s.at>220){s.result=null;s.previous=null;}
   }
  },
  clear(){for(const s of Object.values(sides)){s.result=null;s.previous=null;s.at=-1e9;s.reason='';}},
  /** Apply the shared settings; returns the sides that are really drawn. */
  update(S,w,h){
   const k=S.as;shown=[];
   for(const side of ['r','l']){
    const s=sides[side];if(!s.result)continue;
    const unit=s.result.scale/100,pivot=applyMatrix(s.result.lower,reference.sides[side].elbow.xyz),offset=[(S.flip?-1:1)*S.ax*unit,-S.ay*unit];
    s.upper.value.fromArray(adjusted(s.result.upper,k,pivot,offset));s.lower.value.fromArray(adjusted(s.result.lower,k,pivot,offset));s.unit=unit;
   }
   const solid=S.style==='solid';
   for(const m of meshes){
    m.mesh.visible=live(m.side)&&!!S[m.layer];if(m.mesh.visible&&!shown.includes(m.side))shown.push(m.side);
    const mat=m.mesh.material,u=mat.uniforms;u.uMode.value=solid?1:0;u.uGain.value=(solid?Math.min(1.25,.6+.4*S.bright):S.bright)*GAIN[m.layer][solid?0:1];u.uFeather.value=S.feather*.5;
    if(mat.depthTest!==solid){mat.depthTest=mat.depthWrite=solid;mat.blending=solid?THREE.NormalBlending:THREE.AdditiveBlending;mat.needsUpdate=true;}
   }
   camera.right=w;camera.bottom=h;camera.updateProjectionMatrix();return shown;
  },
  shown:()=>shown,present:()=>['r','l'].filter(live),
  reason:()=>sides.r.reason||sides.l.reason,
  unit:side=>sides[side||shown[0]]?.unit||0,
  /** Distance in pixels from a point to the nearest drawn arm. */
  distance(x,y){return Math.min(1e9,...shown.flatMap(side=>{const j=joints(side);return [[j[0],j[1]],[j[1],j[2]]].map(([a,b])=>{const vx=b[0]-a[0],vy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*vx+(y-a[1])*vy)/(vx*vx+vy*vy||1)));return Math.hypot(x-a[0]-t*vx,y-a[1]-t*vy);});}));},
  labels(S){return shown.map(side=>({side,elbow:elbow(side),items:meshes.filter(m=>m.side===side&&m.mesh.visible&&LABELS[m.name]).filter((m,i,a)=>a.findIndex(o=>o.name===m.name)===i).map(m=>{const c=m.mesh.geometry.boundingSphere.center.toArray(),r=reference.sides[side],low=c[1]<r.elbow.xyz[1];return {text:LABELS[m.name],layer:m.layer,at:applyMatrix(sides[side][low?'lower':'upper'].value.elements,c)};})}));},
 };
}
