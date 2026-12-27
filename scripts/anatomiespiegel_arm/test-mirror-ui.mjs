import assert from 'node:assert/strict';
import {normalizeCover} from '../../content/anatomie/labs/anatomiespiegel/mirror-ui.mjs';
const a=normalizeCover([{x:0,y:.5,z:.1},{x:1,y:.5,z:0},{x:.5,y:.5,z:0}],1280,720,360,600);
assert.equal(a[2].x,.5);assert.equal(a[2].y,.5);assert(a[0].x<0&&a[1].x>1);assert(Math.abs(a[0].z-.1*(1280*600/720)/360)<1e-10);
const b=normalizeCover([{x:.5,y:0,z:0},{x:.5,y:1,z:0}],720,1280,640,360);
assert(b[0].y<0&&b[1].y>1);
const same=normalizeCover([{x:.1,y:.6,z:.02}],640,480,640,480);assert(Math.abs(same[0].x-.1)<1e-10);
assert.equal(normalizeCover(null,0,0,0,0),null);
console.log('PASS camera cover projection preserves centre, crop and depth scale on both orientations');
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
 assert.equal(associateHeadPose(face,[other,pose],w,h).index,1,'The mask must belong to the matched person');assert.equal(associated.index,0);
 const hidden=structuredClone(pose);hidden[8].visibility=.2;assert.equal(associateHeadPose(face,[hidden],w,h).ears.length,1);
 const noNose=structuredClone(pose);noNose[0].visibility=.3;assert.equal(associateHeadPose(face,[noNose],w,h).state,'unmatched');
 const cropped=structuredClone(pose);cropped[7].x=1.1;assert.equal(associateHeadPose(face,[cropped],w,h).ears.length,1);
 const native=cameraCoverProjection(1280,720,w,h);
 assert(Math.abs(native.sx/native.sy-1280/720*h/w)<1e-10);
 assert(Math.abs(native.sx*w/1280-native.sy*h/720)<1e-10,'One physical pixel scale after cover');
}
const {sameHead}=await import('../../content/anatomie/labs/anatomiespiegel/head-registration.mjs');
const whole=[];whole[1]={x:.5,y:.5};whole[234]={x:.45,y:.5};whole[454]={x:.55,y:.5};whole[10]={x:.5,y:.4};whole[152]={x:.5,y:.62};
assert(sameHead(whole,[{x:.52,y:.51}],1280,720),'A turned head keeps its own body');assert(!sameHead(whole,[{x:.8,y:.5}],1280,720),'A neighbour is not this person');assert(!sameHead(whole,[],1280,720));
assert.equal(associateHeadPose(null,[],640,480).state,'unavailable');
assert.equal(cameraCoverProjection(0,720,640,480),null);
assert(headPoseDue(500,0,20));assert(!headPoseDue(200,0,20));assert(!headPoseDue(500,0,80));
console.log('PASS photo geometry cover, paired face/pose association, one/two-person ambiguity, occlusion and sampling budget');

const R=await import('../../content/anatomie/labs/anatomiespiegel/head-registration.mjs');
// A known pose: 20 px per cm, optional roll, y down on screen.
const camera=(k=20,roll=0,pitch=0)=>([x,y,z])=>{const Y=y*Math.cos(pitch)-z*Math.sin(pitch),c=Math.cos(roll),s=Math.sin(roll);return [300+k*(x*c-Y*s),400-k*(x*s+Y*c)];};
const near=(a,b,e,m)=>assert(Math.abs(a-b)<=e,`${m}: ${a} vs ${b}`);
const skin=(chin,angle)=>{const y=-8.28-chin-.8408,z=4.2+3.8002;return [0,y*Math.cos(angle)-z*Math.sin(angle)+.8408+.27,y*Math.sin(angle)+z*Math.cos(angle)-3.8002];};
for(const roll of [0,.5,-1.2])for(const pitch of [0,.3,-.3])for(const chin of [0,1.39,2.4]){
 const project=camera(20,roll,pitch);
 near(R.chinLength(project,project(skin(chin,0)),20),chin,1e-6,'Chin length must be recovered in any roll');
 for(const angle of [.03,.07])near(R.chinLength(project,project(skin(chin,angle)),20,angle),chin,1e-6,'A slightly open mouth must not lengthen the chin');
 for(const angle of [0,.12,.3])near(R.jawAngle(project,project(skin(chin,angle)),chin),angle,.03,'Hinge must bring the chin onto the tracked chin');
}
near(R.chinLength(camera(),camera()([0,-9.4,4.26]),20),R.CHIN_DEFAULT,.01,'The canonical chin gives the default length');
assert.equal(R.chinLength(camera(20,0,1.4),[300,400],20),null,'Too foreshortened to measure');
assert.deepEqual(R.warpBone([3,2.4,3],{chin:2,top:2,wide:.08},true),[3,2.4,3],'Orbits stay rigid');
near(R.warpBone([0,-7.58,4],{chin:1.5},true)[1],-9.08,.001,'Chin body moves the full length');
near(R.warpBone([0,14.2,-4],{top:1},false)[1],15.2,.001,'Crown moves the full height');
assert.equal(R.warpBone([0,-7,4],{chin:2},false)[1],-7,'Only the lower jaw gets a longer chin');
const eyes=[{p:[200,300],q:[214,322]},{p:[320,304],q:[330,318]}],locked=R.lockEyes({sx:1,sy:1,tx:0,ty:0},eyes,600,800);
const place=([x,y])=>[(locked.sx*(x*2/600-1)+locked.tx+1)*300,(1-(locked.sy*(1-y*2/800)+locked.ty))*400];
const m=eyes.map(e=>place(e.p));near((m[0][0]+m[1][0])/2,272,1e-6,'Eye midpoint x is exact');near((m[0][1]+m[1][1])/2,320,1e-6,'Eye midpoint y is exact');
const head=(x,y)=>x<0||y<0||x>600||y>800?null:Math.hypot((x-300)/160,(y-300)/220)<1;
near(R.crownExtent(head,[300,300],[0,-20],20).cm,11,.15,'Crown found along the head axis');
assert.equal(R.crownExtent((x,y)=>y<150?null:true,[300,300],[0,-20],20),null,'A cropped head gives no crown');
assert(R.looksLikeSkin([200,150,120],[210,160,130]));assert(!R.looksLikeSkin([60,50,45],[210,160,130]),'Dark hair is not a bare crown');
near(R.widthFromEars(camera(),[300-8.42*1.035*20*1.1,300],[300+8.42*1.035*20*1.1,300]),.05,.002,'Ear width counts for half');
assert(R.crownFromChin(1.39)<0&&R.crownFromChin(3)<=1.4);
assert(Object.keys(R.FACE_ANCHORS).length>=40);
console.log('PASS chin, hinge, crown, ear width and eye lock recover known shapes');

const {readFileSync}=await import('node:fs');
const source=readFileSync(new URL('../../content/anatomie/labs/anatomiespiegel/body.mjs',import.meta.url),'utf8');
const handSource=readFileSync(new URL('../../content/anatomie/labs/anatomiespiegel/hand-validation.mjs',import.meta.url),'utf8');
const pure=handSource+'\n'+[/export const POINTS=.*;/,/export function shareWrist[\s\S]*?\n}/,/export function adjusted[\s\S]*?\n}/].map(p=>source.match(p)[0]).join('\n');
const {shareWrist,adjusted}=await import('data:text/javascript,'+encodeURIComponent(pure));
const body=[];body[16]={x:.5,y:.5,visibility:.4};body[15]={x:.9,y:.5,visibility:.9};
const handAt=(x,y)=>{const h=Array.from({length:21},()=>({x,y,z:0}));h[9]={x,y:y-.1,z:0};return h;};
const shared=shareWrist(body,'r',[handAt(.9,.52),handAt(.53,.51)],1000,1000);
assert.equal(shared.hand,1);assert.equal(shared.marks[16].x,.53);assert(shared.marks[16].visibility>=.9);assert.equal(body[16].x,.5,'Input stays untouched');
assert.equal(shareWrist(body,'r',[handAt(.8,.5)],1000,1000).hand,-1,'A distant hand is not this arm');assert.equal(shareWrist(undefined,'r',[],1,1).hand,-1);
const base4=[2,0,0,0,0,2,0,0,0,0,2,0,40,60,5,1],moved=adjusted(base4,1.5,[100,100],[7,-3]);
assert.deepEqual([moved[0],moved[12],moved[13],moved[14],moved[15]],[3,17,37,7.5,1],'Scale about the elbow, then shift');
console.log('PASS arm and hand share one wrist; manual arm fit scales about the elbow');
