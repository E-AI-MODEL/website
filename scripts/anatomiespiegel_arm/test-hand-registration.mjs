import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHand,fitHandMatrices,HAND_BONES} from '../../content/anatomie/labs/anatomiespiegel/hand-registration.mjs';
import {registerArm,createDemoPose,coverTransform,applyMatrix} from '../../content/anatomie/labs/anatomiespiegel/arm-registration.mjs';
const folder=process.argv[2]||'site-build/tools/anatomie/labs/anatomiespiegel/arm';
const reference=JSON.parse(readFileSync(folder+'/arm-rig-reference.json')),model=JSON.parse(readFileSync(folder+'/hand-meshes.json'));
const w=640,h=480,fit=coverTransform(w,h,w,h);
let count=0;
for(const side of ['r','l'])for(const mirrored of [false,true])for(let i=0;i<60;i++){
 const a=registerArm({side,reference,...createDemoPose({side,ref:reference.sides[side],t:i/10,width:w,height:h}),videoWidth:w,videoHeight:h,viewWidth:w,viewHeight:h,mirrored});
 assert(a.valid);const wrist=a.display.wrist,expectedRawX=mirrored?w-wrist[0]:wrist[0],origin=model.demoHand[0],k=reference.sides[side].forearm_length*a.segments.forearm.scale/330;
 const points=model.demoHand.map(p=>({x:(expectedRawX+(p[0]-origin[0])*k)/w,y:(wrist[1]-(p[2]-origin[2])*k)/h,z:(p[1]-origin[1])*k/w}));
 const hand={points,right:side==='r'},joined=registerHand({hands:[hand],fit,mirrored,arm:a,observedWrist:wrist,reference});
 assert(joined?.joined);assert.equal(Object.keys(joined.matrices).length,HAND_BONES.length+1);
 assert.deepEqual(applyMatrix(joined.matrices.hand_palm,[0,0,0]),wrist);
 assert(Object.values(joined.matrices).every(m=>m.every(Number.isFinite)));
 const resized=fitHandMatrices(joined,.5,20,30);assert.deepEqual(applyMatrix(resized.matrices.hand_palm,[0,0,0]),[wrist[0]*.5+20,wrist[1]*.5+30,wrist[2]*.5]);
 assert.deepEqual(applyMatrix(joined.matrices.hand_palm,[0,0,0]),wrist);
 assert.equal(registerHand({hands:[hand,hand],fit,mirrored,arm:a,observedWrist:wrist,reference}),null);
 assert.equal(registerHand({hands:[{...hand,right:!hand.right}],fit,mirrored,arm:a,observedWrist:wrist,reference}),null);
 assert.equal(registerHand({hands:[hand],fit,mirrored,arm:a,observedWrist:wrist,otherWrist:[wrist[0]+2,wrist[1],0],reference}),null);
 assert(registerHand({hands:[hand],fit,mirrored,arm:a,observedWrist:wrist,otherWrist:[wrist[0]+180,wrist[1],0],reference})?.joined);
 assert.equal(registerHand({hands:[hand],fit,mirrored,arm:a,observedWrist:[wrist[0]+200,wrist[1],0],reference}),null);
 const alone=registerHand({hands:[hand],fit,mirrored});assert(alone&&!alone.joined);
 assert.equal(registerHand({hands:[hand,hand],fit,mirrored}),null);
 assert.equal(registerHand({hands:[{...hand,points:points.slice(0,20)}],fit,mirrored}),null);
 count++;
}
console.log('PASS:',count,'same-frame wrist fusion, reflection, Freeze resizing, standalone hand and ambiguity/rejection checks; synthetic geometry only');
const {filterArmFrame}=await import('../../content/anatomie/labs/anatomiespiegel/arm-registration.mjs');
let previous=null,oldEMA=.5,err=0,baseline=0;
for(let i=0;i<200;i++){
 const x=.5+(i%2?.002:-.002),landmarks=[];for(const id of [12,14,16])landmarks[id]={x,y:.5,z:0,visibility:1};
 previous=filterArmFrame({side:'r',landmarks,previous,time:i*33,width:640,height:480});
 oldEMA+=.78*(x-oldEMA);if(i>20){err+=Math.abs(previous.landmarks[16].x-.5);baseline+=Math.abs(oldEMA-.5);}
}
assert(err<baseline*.5);
const landmarks=[];for(const id of [12,14,16])landmarks[id]={x:.75,y:.5,z:0,visibility:1};
const quick=filterArmFrame({side:'r',landmarks,previous,time:6600,width:640,height:480});
assert(quick.landmarks[16].x>.72);
const later=filterArmFrame({side:'r',landmarks,previous,time:8000,width:640,height:480});assert.equal(later.landmarks[16].x,.75);
console.log('PASS: controlled stationary jitter vs previous fixed 0.78 gain; rapid step and elapsed-time reset. No measured phone tracking speed.');
