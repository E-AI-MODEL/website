import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerArm,applyMatrix,coverTransform,projectPoint,registerTorso} from '../../content/anatomie/labs/anatomiespiegel/arm-registration.mjs';
const reference=JSON.parse(readFileSync(process.argv[2] || 'site-build/tools/anatomie/labs/anatomiespiegel/arm/arm-rig-reference.json'));
const base={side:'r',reference,videoWidth:1280,videoHeight:720,viewWidth:640,viewHeight:360};
function pose(side='r',pts=[[.2,.25],[.45,.5],[.65,.2]]){
 const data=[];const ids=side==='r'?[12,14,16]:[11,13,15];pts.forEach(([x,y],i)=>data[ids[i]]={x,y,visibility:.99,presence:.98});return data;
}
function approx(a,b){assert.equal(a.length,b.length); for(let i=0;i<a.length;i++)assert(Math.abs(a[i]-b[i])<1e-7,`${a} != ${b}`);}
function endpoints(result){assert(result.valid);const {upper,forearm}=result.segments;approx(applyMatrix(upper.matrix,upper.sourceStart),result.display.shoulder);approx(applyMatrix(upper.matrix,upper.sourceEnd),result.display.elbow);approx(applyMatrix(forearm.matrix,forearm.sourceStart),result.display.elbow);approx(applyMatrix(forearm.matrix,forearm.sourceEnd),result.display.wrist);}
let r=registerArm({...base,landmarks:pose()});endpoints(r);assert.equal(r.side,'r');assert.equal(r.confidence,.98);approx(r.display.shoulder,[128,90,0]);approx(r.display.elbow,[288,180,0]);
const mirrored=registerArm({...base,landmarks:pose(),mirrored:true});endpoints(mirrored);assert.equal(mirrored.side,'r');approx(mirrored.display.shoulder,[512,90,0]);
// Reflect the whole geometry, not only endpoints and not an anatomical side switch.
const arbitrary=[-.19,1.3,-.03];const q=applyMatrix(r.segments.upper.matrix,arbitrary);approx(applyMatrix(mirrored.segments.upper.matrix,arbitrary),[640-q[0],q[1],q[2]]);
assert.equal(registerArm({...base,side:'l',landmarks:pose()}).reason,'missing_landmark');const left=registerArm({...base,side:'l',landmarks:pose('l')});endpoints(left);assert.equal(left.side,'l');
// Portrait view center crop of landscape feed: 1280x720 to 400x800.
const fit=coverTransform(1280,720,400,800);approx([fit.scale,fit.offsetX,fit.offsetY],[800/720,(400-1280*800/720)/2,0]);approx(projectPoint({x:.5,y:.5},fit),[200,400,0]);
const cropped=registerArm({...base,viewWidth:400,viewHeight:800,landmarks:pose()});assert.equal(cropped.reason,'cropped_landmark');
const portrait=registerArm({...base,viewWidth:400,viewHeight:800,landmarks:pose('r',[[.45,.15],[.55,.45],[.5,.75]])});endpoints(portrait);
// Rejection must not return a stale or fabricated transform.
for(const [edit,expected] of [[d=>d[14].visibility=.1,'low_confidence'],[d=>d[14].presence=.1,'low_confidence'],[d=>d[12].x=-.1,'outside_camera'],[d=>delete d[16],'missing_landmark'],[d=>d[14].visibility=undefined,'missing_landmark'],[d=>d[14]={...d[12]},'degenerate_projected_segment']]){const data=pose();edit(data);const result=registerArm({...base,landmarks:data});assert.equal(result.reason,expected);assert.equal(result.segments,null);}
assert.equal(registerArm({...base,side:'upright',landmarks:pose()}).reason,'invalid_side');assert.equal(registerArm({...base,videoWidth:0,landmarks:pose()}).reason,'invalid_view');assert.equal(registerArm({...base,reference:{},landmarks:pose()}).reason,'invalid_reference');
// A near-opposite projection exercises quaternion's 180-degree branch/finite transform handling.
const copy=structuredClone(reference);copy.sides.r.shoulder.xyz=[0,0,0];copy.sides.r.elbow.xyz=[1,0,0];copy.sides.r.wrist.xyz=[2,0,0];const opposite=registerArm({...base,reference:copy,landmarks:pose('r',[[.8,.5],[.55,.5],[.25,.5]])});endpoints(opposite);
console.log('PASS: exact anchor mapping, both sides, reflection, aspect/crop, confidence and occlusion rejection, geometry matrix and opposite direction');
// Real reference pivots and smooth weights: exact shared elbow, continuous in between.
const {elbowWeights}=await import('../../content/anatomie/labs/anatomiespiegel/arm-deformation.mjs');
for(const side of ['r','l']){
 const ref=reference.sides[side],w=elbowWeights(ref),s=ref.shoulder.xyz,e=ref.elbow.xyz,k=ref.wrist.xyz;
 assert.equal(w(...s),0);assert.equal(w(...k),1);assert.equal(w(...e),.5);
 const toward=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
 const samples=[...Array.from({length:101},(_,i)=>w(...toward(s,e,i/100))),...Array.from({length:101},(_,i)=>w(...toward(e,k,i/100)))];
 assert(samples.every((x,i)=>i===0||x>=samples[i-1]-1e-10));
 assert(samples.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
 const rig=registerArm({...base,side,landmarks:pose(side)});const a=applyMatrix(rig.segments.upper.matrix,e),b=applyMatrix(rig.segments.forearm.matrix,e);approx(a,b);
}
console.log('PASS: bounded continuous elbow weights on both real atlas arms; no measured tissue strain implied');
// A controlled geometry test, not a real-camera acquisition. Forearm reaches
// toward camera; its screen length is only 16.8% of its reference projection.
function worldFixture(side,points,scale=600,width=640,height=360){
 const ids=side==='r'?[12,14,16]:[11,13,15],landmarks=[],worldLandmarks=[];
 points.forEach(([x,y,z],i)=>{landmarks[ids[i]]={x:(128+x*scale)/width,y:(80+y*scale)/height,z:z*scale/width,visibility:.99,presence:.98};worldLandmarks[ids[i]]={x,y,z,visibility:.97,presence:.96};});
 return {landmarks,worldLandmarks};
}
for(const side of ['r','l']){
 const ref=reference.sides[side],U=ref.upper_length,F=ref.forearm_length,p=.168;
 const fixture=worldFixture(side,[[0,0,0],[U,0,0],[U+F*p,0,-F*Math.sqrt(1-p*p)]]);
 const planar=registerArm({...base,side,landmarks:fixture.landmarks});assert.equal(planar.reason,'depth_required');
 const fused=registerArm({...base,side,...fixture});endpoints(fused);assert.equal(fused.depthMode,'estimated-depth');
 approx([fused.segments.upper.scale,fused.segments.forearm.scale],[600,600]);
 approx([fused.estimatedPxPerMetre,fused.projectionError],[600,0]);
 assert(fused.display.wrist[2]>0);assert.equal(fused.confidence,.96);
 const reflection=registerArm({...base,side,...fixture,mirrored:true});endpoints(reflection);
 approx(reflection.display.wrist,[640-fused.display.wrist[0],fused.display.wrist[1],fused.display.wrist[2]]);
 const vertex=[...ref.palm_index_reference.xyz];const transformed=applyMatrix(fused.segments.forearm.matrix,vertex);approx(applyMatrix(reflection.segments.forearm.matrix,vertex),[640-transformed[0],transformed[1],transformed[2]]);
 const noZ=structuredClone(fixture);delete noZ.worldLandmarks[side==='r'?16:15].z;assert.equal(registerArm({...base,side,...noZ}).reason,'invalid_world_landmark');
 const badConfidence=structuredClone(fixture);badConfidence.worldLandmarks[side==='r'?14:13].visibility=.2;assert.equal(registerArm({...base,side,...badConfidence}).reason,'low_depth_confidence');
 const backwards=structuredClone(fixture);backwards.worldLandmarks.forEach(p=>{p.x=-p.x;});assert.equal(registerArm({...base,side,...backwards}).reason,'depth_projection_direction_mismatch');
 const contradiction=structuredClone(fixture);contradiction.worldLandmarks.forEach(p=>{p.z=-p.z;});assert.equal(registerArm({...base,side,...contradiction}).reason,'depth_direction_mismatch');
 const unequal=structuredClone(fixture);unequal.worldLandmarks[side==='r'?16:15].x+=.14;assert.equal(registerArm({...base,side,...unequal}).reason,'depth_projection_mismatch');
}
// Even foreshortening of both segments is ambiguous with no usable XY scale.
const endOn=worldFixture('r',[[0,0,0],[.025,0,-.27],[.05,0,-.53]]);
assert.equal(registerArm({...base,...endOn}).reason,'ambiguous_depth_scale');
const equalShort=worldFixture('r',[[0,0,0],[.045,0,-.26],[.09,0,-.52]]);
assert.equal(registerArm({...base,landmarks:equalShort.landmarks}).reason,'depth_required');
const invalidScale=worldFixture('r',[[0,0,0],[.9,0,0],[1.2,0,0]],120);
assert.equal(registerArm({...base,...invalidScale}).reason,'invalid_world_segment');
const flat=registerArm({...base,landmarks:pose()});assert(flat.valid);assert.equal(flat.depthMode,'planar');assert.equal(flat.estimatedPxPerMetre,null);
// Synthetic arm poses in regular reference lengths: all 3,600
// frames across sides, 5 viewport sizes and different phases must preserve
// exact anchors, the known geometric segment scale and finite depth.
function createDemoPose({side,ref,t,width,height}){
 const ids=side==='r'?[12,14,16]:[11,13,15],U=ref.upper_length,F=ref.forearm_length,angle=.5+.38*Math.sin(t*.7),reach=.25+.82*(.5+.5*Math.sin(t*.9)),scale=Math.min(width*.63,height*.61)/(U+F),pts=[[0,0,0],[.40*U,Math.sqrt(1-.4*.4)*U,0]],e=pts[1],landmarks=[],worldLandmarks=[];
 pts.push([e[0]+F*Math.cos(reach)*Math.cos(angle),e[1]+F*Math.cos(reach)*Math.sin(angle),-F*Math.sin(reach)]);
 pts.forEach(([x,y,z],i)=>{landmarks[ids[i]]={x:.25+x*scale/width,y:.22+y*scale/height,z:z*scale/width,visibility:1};worldLandmarks[ids[i]]={x,y,z,visibility:1};});return {landmarks,worldLandmarks};
}
let frames=0;
for(const side of ['r','l'])for(const [width,height] of [[320,350],[390,500],[768,460],[1280,720],[1920,1080]])for(let i=0;i<360;i++){
 const ref=reference.sides[side],d=createDemoPose({side,ref,t:i/20,width,height});
 const r=registerArm({side,reference,...d,videoWidth:width,videoHeight:height,viewWidth:width,viewHeight:height});endpoints(r);assert.equal(r.depthMode,'estimated-depth');approx([r.segments.upper.scale],[r.segments.forearm.scale]);frames++;
}
console.log(`PASS: 16.8% foreshortening keeps equal 3D scale; rejects missing, mismatched and contradictory depth; ${frames} synthetic demo frames across 5 viewport sizes and 2 sides`);
const {depthBoundsForSphere}=await import('../../content/anatomie/labs/anatomiespiegel/arm-registration.mjs');
const near=registerArm({...base,...worldFixture('r',[[0,0,0],[.28,0,0],[.33,0,-.26]])});assert(near.valid);const sphereCenter=reference.sides.r.elbow.xyz,radius=.05;
const [minZ,maxZ]=depthBoundsForSphere(sphereCenter,radius,near.segments);
for(const segment of Object.values(near.segments))for(const direction of [[1,0,0],[-1,0,0],[0,1,0],[0,0,1],[0,0,-1]]){
 const p=sphereCenter.map((v,i)=>v+direction[i]*radius),z=applyMatrix(segment.matrix,p)[2];assert(z>=minZ-1e-8&&z<=maxZ+1e-8);
}
assert(minZ<maxZ);assert.throws(()=>depthBoundsForSphere(sphereCenter,-1,near.segments));
console.log('PASS: conservative transformed mesh-sphere depth bounds enclose both elbow matrices');

// Independent review: one absent normalized Z may not suppress a warning
// provided by the other adjacent pair.
const partial=pose('r',[[.2,.3],[.4,.3],[.6,.3]]);partial[12].z=0;partial[14].z=-.25;assert.equal(registerArm({...base,landmarks:partial}).reason,'depth_required');
console.log('PASS: available partial-depth warning retained even if third Z is missing');

// A hanging arm keeps its inner side inside and its front in front.
for(const side of ['r','l']){
 const ref=reference.sides[side],hang=worldFixture(side,[ref.shoulder,ref.elbow,ref.wrist].map(j=>[j.xyz[0]-ref.shoulder.xyz[0]+.2,ref.shoulder.xyz[1]-j.xyz[1],-(j.xyz[2]-ref.shoulder.xyz[2])]),400),r=registerArm({...base,side,...hang});assert(r.valid,r.reason);
 const o=applyMatrix(r.segments.upper.matrix,ref.shoulder.xyz),step=(d)=>applyMatrix(r.segments.upper.matrix,ref.shoulder.xyz.map((v,i)=>v+d[i])).map((v,i)=>v-o[i]);
 assert(step([.1,0,0])[0]>35&&step([0,0,.1])[2]>35&&step([0,-.1,0])[1]>35,'Atlas left, front and down must stay left, front and down');
}
// Torso: known placements come back exactly, from the front, turned and without hips.
const torso={l:{shoulder:[.161,1.383,-.028],hip:[.0935,.851,-.006]},r:{shoulder:[-.161,1.383,-.028],hip:[-.0935,.851,-.006]}};
function standing(yaw,hips=true,scale=500){
 const landmarks=[],worldLandmarks=[],c=Math.cos(yaw),s=Math.sin(yaw);
 for(const [i,p] of [[11,torso.l.shoulder],[12,torso.r.shoulder],[23,torso.l.hip],[24,torso.r.hip]]){const x=p[0]*c+p[2]*s,z=-p[0]*s+p[2]*c;landmarks[i]={x:(320+x*scale)/640,y:(60-(p[1]-1.383)*scale)/480,z:0,visibility:hips||i<13?.95:.1};worldLandmarks[i]={x,y:-(p[1]-1.1),z:-z,visibility:.95};}
 return {landmarks,worldLandmarks,reference:{torso},videoWidth:640,videoHeight:480,viewWidth:640,viewHeight:480};
}
for(const yaw of [0,.5,-.8,Math.PI])for(const hips of [true,false]){
 const r=registerTorso(standing(yaw,hips));assert(r.valid,r.reason);assert.equal(r.hips,hips);assert(Math.abs(r.scale-500)<1,'Scale comes from the shoulders');
 const heart=applyMatrix(r.matrix,[.04,1.28,.03]),x=.04*Math.cos(yaw)+.03*Math.sin(yaw);
 if(hips||Math.abs(Math.sin(yaw))<.01)assert(Math.hypot(heart[0]-(320+x*500),heart[1]-(60+.103*500))<4,`Heart is misplaced at yaw ${yaw}`);
}
assert.equal(registerTorso({...standing(0),landmarks:[]}).reason,'missing_landmark');
console.log('PASS: limb orientation, torso placement front, turned, from behind and without hips');
