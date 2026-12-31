import assert from 'node:assert/strict';
import {coverRect,revealMask,organGroup,organAppearance} from '../../content/anatomie/labs/anatomiespiegel/mirror-view.mjs';
import {plausibleHand,createHandFilter,pairHands,handMatchesPose} from '../../content/anatomie/labs/anatomiespiegel/hand-validation.mjs';

for(const [vw,vh,w,h] of [[1280,720,390,844],[720,1280,844,390],[650,578,320,568],[640,480,1280,800]]){
 const r=coverRect(vw,vh,w,h);assert(r.x<=0&&r.y<=0);assert(r.width>=w&&r.height>=h);
 assert(Math.abs(r.x+r.width/2-w/2)<1e-8);assert(Math.abs(r.y+r.height/2-h/2)<1e-8);
 assert(Math.abs(r.width/vw-r.height/vh)<1e-8);
}
assert.equal(coverRect(0,480,390,844),null);
assert.equal(revealMask({},390,844),'none');
assert.equal(revealMask({reveal:'left',cut:.25},400,800,false),'linear-gradient(to right, #000 100px, transparent 100px)');
assert.equal(revealMask({reveal:'left',cut:.25},400,800,true),'linear-gradient(to right, transparent 300px, #000 300px)');
assert.equal(revealMask({reveal:'bottom',cut:.25},400,800,true),'linear-gradient(to bottom, transparent 200px, #000 200px)');
for(const flip of [true,false])assert(revealMask({reveal:'lens',feather:0},400,800,flip,{x:100,y:200,r:50}).includes(`at ${flip?300:100}px 200px`));
assert.equal(organGroup('Left ventricle'),'heart');assert.equal(organGroup('Superior lobe of left lung'),'lungs');assert.equal(organGroup('Kidney'),'urinary');assert.equal(organGroup('Liver'),'digestive');
assert.deepEqual(organAppearance({organFocus:'heart'},'lungs'),{visible:false,opacity:1});
assert.deepEqual(organAppearance({organFocus:'all',lungOpacity:0},'lungs'),{visible:true,opacity:0});
assert.equal(organAppearance({organFocus:'all',lungOpacity:.2},'heart').opacity,1);
console.log('PASS camera coverage in both orientations, shared reveal/mirror masks and separate organ visibility');

// Spread hand with the correct landmark topology, plus impossible negatives.
const hand=()=>{
 const p=Array.from({length:21},()=>({x:.5,y:.65,z:0}));
 for(const [ids,x,y] of [[[1,2,3,4],.42,.61],[[5,6,7,8],.44,.48],[[9,10,11,12],.5,.46],[[13,14,15,16],.55,.48],[[17,18,19,20],.6,.51]])ids.forEach((id,i)=>p[id]={x:x+(id<5?-.035*i:0),y:y-.055*i,z:0});
 return p;
};
const good=hand();assert(plausibleHand(good,640,480));
assert(!plausibleHand(Array.from({length:21},()=>({x:.5,y:.5,z:0})),640,480));
assert(!plausibleHand(good.slice(1),640,480));
const bad=structuredClone(good);bad[8].x=NaN;assert(!plausibleHand(bad,640,480));
const tiny=good.map(p=>({x:.5+(p.x-.5)*.02,y:.5+(p.y-.5)*.02,z:0}));assert(!plausibleHand(tiny,640,480));
const hugeFinger=structuredClone(good);hugeFinger[8].y=1.1;assert(!plausibleHand(hugeFinger,640,480));
const filter=createHandFilter();
assert.equal(filter.inspect([good],[true],640,480,0).hands.length,0);
assert.equal(filter.inspect([good],[true],640,480,60).hands.length,0);
assert.equal(filter.inspect([good],[true],640,480,120).hands.length,1);
filter.clear();assert.equal(filter.inspect([good],[true],640,480,200).hands.length,0);
filter.inspect([],[],640,480,250);assert.equal(filter.inspect([good],[true],640,480,300).hands.length,0);
assert.equal(filter.inspect([good],[true],640,480,2000).hands.length,0,'Stale history is not confirmation');
const slow=createHandFilter();slow.inspect([good],[true],640,480,0);slow.inspect([good],[true],640,480,1200);assert.equal(slow.inspect([good],[true],640,480,2400).hands.length,1,'Slow combined tracking still confirms a real hand');
assert.equal(slow.inspect([good],[true],640,480,14000).hands.length,0,'A long interruption requires new confirmation');
const verySlow=createHandFilter();verySlow.inspect([good],[true],640,480,0);verySlow.inspect([good],[true],640,480,3500);assert.equal(verySlow.inspect([good],[true],640,480,7000).hands.length,1,'Consecutive observations also work with slow software rendering');
const marks=[];marks[16]={x:.48,y:.65,visibility:.99};marks[15]={x:.52,y:.65,visibility:.99};
assert.deepEqual(pairHands(marks,[good],640,480),{l:-1,r:-1},'One hand between two wrists is ambiguous');
marks[15]={x:.9,y:.65,visibility:.99};assert.deepEqual(pairHands(marks,[good],640,480),{l:-1,r:0});
const other=good.map(p=>({...p,x:p.x+.35}));assert.deepEqual(pairHands(marks,[good,other],640,480),{l:1,r:0});
assert(handMatchesPose(good,[],640,480),'A close-up needs no arm');
const body=[];[[11,.7,.2],[13,.8,.4],[15,.9,.65]].forEach(([i,x,y])=>body[i]={x,y,visibility:1});
assert(!handMatchesPose(good,body,640,480),'A reliable distant wrist rejects a hand proposed elsewhere');
console.log('PASS invalid hand shapes, temporal confirmation, close-ups, pose consistency and unique/ambiguous wrist matching');

const {productPoint,productObservations,productHandRegions}=await import('../../content/anatomie/labs/anatomiespiegel/product-overlay.mjs');
assert.deepEqual(productPoint([.25,.4],640,480,640,480,false),[160,192]);
assert.deepEqual(productPoint([.25,.4],640,480,640,480,true),[480,192]);
assert.equal(productPoint([0,.5],640,480,320,640,false),null);
assert.deepEqual(productObservations([{id:'1',name:'Appel',anchor:[.25,.4],condition:{parts:[-1]}}])[0].condition.parts,[]);
assert.deepEqual(productObservations([{id:'1',name:'Appel',anchor:[2,0]}]),[]);

assert.equal(productObservations([{id:'1',name:'Appel',anchor:[.25,.4]}])[0].proposed,true);
assert.equal(productObservations([{id:'barcode',name:'Melk',anchor:[.25,.4]}])[0].proposed,false);

const handRegions=productHandRegions([good,other]);assert.equal(handRegions.length,2);assert.ok(handRegions[0][0]<handRegions[1][0]);
assert.deepEqual(productHandRegions([good.slice(0,7)]),[]);
assert.deepEqual(productHandRegions([Array.from({length:21},()=>({x:.5,y:.5}))]),[]);
console.log('PASS source-camera hand regions; no region from partial or degenerate input');
