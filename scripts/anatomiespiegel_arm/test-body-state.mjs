// Real body state and Three.js math, with a tiny mesh loader and reference fetch
// stand-in. This checks state/visibility, not Draco decoding or physical anatomy.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const root=resolve(process.argv[2]||'site-build'),lab=root+'/tools/anatomie/labs/anatomiespiegel/';
const THREE=await import(pathToFileURL(lab+'vendor/three.module.js'));
const sourcePath=new URL('../../content/anatomie/labs/anatomiespiegel/body.mjs',import.meta.url);
let code=readFileSync(sourcePath,'utf8');
code=code.replace("import * as THREE from 'three';",`import * as THREE from '${pathToFileURL(lab+'vendor/three.module.js')}';`);
code=code.replace("import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';",'const GLTFLoader=globalThis.bodyTestLoader;');
code=code.replace("import {DRACOLoader} from './vendor/loaders/DRACOLoader.js';",'class DRACOLoader{setDecoderPath(){return this;}setWorkerLimit(){}}');
for(const name of ['arm-registration','arm-deformation','mirror-view','hand-validation'])code=code.replaceAll(`'./${name}.mjs'`,`'${new URL(name+'.mjs',sourcePath)}'`);
let fail=false,calls=0;
globalThis.bodyTestLoader=class{
 setDRACOLoader(){return this;}
 async loadAsync(url){
  calls++;if(fail)throw Error('offline');
  const scene=new THREE.Group();
  const names=url.includes('visceral')?['Superior lobe of left lung','Liver','Kidney.l']:url.includes('lymphatic')?['Spleen']:['Left ventricle'];
  for(const name of names){const mesh=new THREE.Mesh(new THREE.BoxGeometry(.04,.04,.04));mesh.name=name;scene.add(mesh);}
  return {scene};
 }
};
const {createBody}=await import('data:text/javascript,'+encodeURIComponent(code));
delete globalThis.bodyTestLoader;
const originalFetch=globalThis.fetch;
globalThis.fetch=async url=>({ok:true,json:async()=>JSON.parse(readFileSync(lab+'arm/'+url.split('/').at(-1),'utf8'))});
try{
 const body=await createBody('test/'),reference=JSON.parse(readFileSync(lab+'arm/body-reference.json','utf8'));
 const landmarks=[],worldLandmarks=[],scale=400;
 for(const [id,p] of [[11,reference.torso.l.shoulder],[12,reference.torso.r.shoulder],[23,reference.torso.l.hip],[24,reference.torso.r.hip]]){
  landmarks[id]={x:(320+p[0]*scale)/640,y:(80-(p[1]-1.38)*scale)/600,z:0,visibility:1};
  worldLandmarks[id]={x:p[0],y:-p[1],z:-p[2],visibility:1};
 }
 const settings={organs:true,organFocus:'heart',style:'solid',bright:1,feather:0,as:1,ax:0,ay:0};
 body.track({landmarks,worldLandmarks,vw:640,vh:600,w:640,h:600,now:100});
 body.update(settings,640,600);await new Promise(setImmediate);body.update(settings,640,600);
 const visible=()=>body.trunk.children.filter(m=>m.visible);
 assert(visible().length>0);assert(visible().every(m=>m.material.uniforms.uOpacity.value===1));
 const heartCount=visible().length;
 body.update({...settings,organFocus:'all',lungOpacity:.18},640,600);
 assert(visible().length>heartCount);
 const lungs=visible().filter(m=>m.material.uniforms.uOpacity.value===.18);assert(lungs.length);assert(lungs.every(m=>!m.material.depthWrite&&m.material.depthTest));
 body.update({...settings,organFocus:'all',lungOpacity:0},640,600);assert(!visible().some(m=>m.material.uniforms.uOpacity.value===0));
 const before=body.present();body.clearHistory();assert.deepEqual(body.present(),before,'Clearing history keeps the frozen pose');
 body.clear();assert.deepEqual(body.present(),[]);
 // A missing selected model remains a reported error until an explicit retry.
 const other=await createBody('test/');other.track({landmarks,worldLandmarks,vw:640,vh:600,w:640,h:600,now:100});fail=true;
 other.update(settings,640,600);await new Promise(setImmediate);assert(other.loadStatus(settings).failed.length);
 const atFailure=calls;other.update(settings,640,600);await new Promise(setImmediate);assert.equal(calls,atFailure);
 fail=false;other.retryLoads();other.update(settings,640,600);await new Promise(setImmediate);assert.equal(other.loadStatus(settings).failed.length,0);
 console.log('PASS actual body organ visibility/opacity/depth, frozen-pose preservation, model failure and explicit retry (mock mesh loader)');
}finally{globalThis.fetch=originalFetch;}
