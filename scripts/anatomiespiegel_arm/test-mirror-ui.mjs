import assert from 'node:assert/strict';
import {normalizeCover} from '../../content/anatomie/labs/anatomiespiegel/mirror-ui.mjs';
const a=normalizeCover([{x:0,y:.5,z:.1},{x:1,y:.5,z:0},{x:.5,y:.5,z:0}],1280,720,360,600);
assert.equal(a[2].x,.5);assert.equal(a[2].y,.5);assert(a[0].x<0&&a[1].x>1);assert(Math.abs(a[0].z-.1*(1280*600/720)/360)<1e-10);
const b=normalizeCover([{x:.5,y:0,z:0},{x:.5,y:1,z:0}],720,1280,640,360);
assert(b[0].y<0&&b[1].y>1);
const same=normalizeCover([{x:.1,y:.6,z:.02}],640,480,640,480);assert(Math.abs(same[0].x-.1)<1e-10);
assert.equal(normalizeCover(null,0,0,0,0),null);
console.log('PASS camera cover projection preserves centre, crop and depth scale on both orientations');
const {wheelPositions}=await import('../../content/anatomie/labs/anatomiespiegel/mirror-ui.mjs');
for(const [w,h] of [[320,568],[390,844],[780,390],[568,320],[568,240],[1280,800]])for(let n=1;n<=6;n++){
 for(const y of [65,h/2,h-65]){
  const points=wheelPositions(n,w-38,y,w,h);
  assert(points.every(p=>p.x>=27&&p.x<=w-27&&p.y>=27&&p.y<=h-27));
  for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++)assert(Math.hypot(points[i].x-points[j].x,points[i].y-points[j].y)>=44);
 }
}
console.log('PASS: wheel hit targets remain separated within phone, rotated phone and desktop viewports');

const {fitFaceProjection}=await import('../../content/anatomie/labs/anatomiespiegel/mirror-ui.mjs');
const pairs=[[100,100],[200,100],[140,150],[120,180],[190,200],[220,130],[170,110]].map((p,i)=>({id:[33,263,1,152,291,454,168][i],p,q:[p[0]*1.15+45,p[1]*.92+15]}));
for(const [w,h] of [[1280,720],[320,568]]){
 const fit=fitFaceProjection(pairs,w,h);assert(fit);assert(fit.sx>1&&fit.sy<1.10);
 const error=pairs.reduce((sum,{p,q})=>sum+Math.hypot((fit.sx*(p[0]*2/w-1)+fit.tx+1)*w/2-q[0],(1-(fit.sy*(1-p[1]*2/h)+fit.ty))*h/2-q[1]),0)/pairs.length;
 assert(error<5,'Pixel-space registration should closely match projected anchors');
}
assert.equal(fitFaceProjection([],1280,720),null);
console.log('PASS projected face anchors fitted in screen pixels, invalid landmarks rejected');
const {associateHeadPose,cameraCoverProjection,headPoseDue}=await import('../../content/anatomie/labs/anatomiespiegel/head-registration.mjs');
const face=[];face[473]={x:.56,y:.4};face[468]={x:.44,y:.4};face[1]={x:.5,y:.48};
const pose=[];const point=(x,y,v=.95)=>({x,y,visibility:v,presence:v});
pose[0]=point(.50,.48);pose[2]=point(.555,.405);pose[5]=point(.445,.405);pose[7]=point(.61,.46);pose[8]=point(.39,.46);
for(const [w,h] of [[1280,720],[720,1280],[390,844]]){
 const associated=associateHeadPose(face,[pose],w,h);assert.equal(associated.state,'associated');assert.equal(associated.ears.length,2);
 const other=pose.map(p=>p&&({...p,x:p.x+.3}));assert.equal(associateHeadPose(face,[other],w,h).state,'unmatched');
 assert.equal(associateHeadPose(face,[pose,pose],w,h).state,'ambiguous');
 assert.equal(associateHeadPose(face,[other,pose],w,h).state,'associated');
 const hidden=structuredClone(pose);hidden[8].visibility=.2;assert.equal(associateHeadPose(face,[hidden],w,h).ears.length,1);
 const noNose=structuredClone(pose);noNose[0].visibility=.3;assert.equal(associateHeadPose(face,[noNose],w,h).state,'unmatched');
 const cropped=structuredClone(pose);cropped[7].x=1.1;assert.equal(associateHeadPose(face,[cropped],w,h).ears.length,1);
 const native=cameraCoverProjection(1280,720,w,h);
 assert(Math.abs(native.sx/native.sy-1280/720*h/w)<1e-10);
 assert(Math.abs(native.sx*w/1280-native.sy*h/720)<1e-10,'One physical pixel scale after cover');
}
assert.equal(associateHeadPose(null,[],640,480).state,'unavailable');
assert.equal(cameraCoverProjection(0,720,640,480),null);
assert(headPoseDue(500,0,20));assert(!headPoseDue(200,0,20));assert(!headPoseDue(500,0,80));
console.log('PASS photo geometry cover, paired face/pose association, one/two-person ambiguity, occlusion and sampling budget');

for(const [w,h,railW] of [[568,320,104],[780,390,104],[568,240,150]])for(let n=1;n<=6;n++){
 const left=w-7-railW, points=wheelPositions(n,left-10,h/2,w,h);
 assert(points.every(p=>p.x+27<=left&&p.y>=27&&p.y+27<=h),'Wheel must stay outside short-view rail');
 for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++)assert(Math.hypot(points[i].x-points[j].x,points[i].y-points[j].y)>=44);
}
console.log('PASS short-height wheel clearance with compact rail');
