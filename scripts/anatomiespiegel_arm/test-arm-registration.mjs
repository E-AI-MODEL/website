import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerArm,applyMatrix,coverTransform,projectPoint} from '../../content/anatomie/labs/anatomiespiegel/arm-registration.mjs';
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
