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
for(const [w,h] of [[320,568],[390,844],[780,390],[1280,800]])for(let n=1;n<=6;n++){
 for(const y of [65,h/2,h-65]){
  const points=wheelPositions(n,w-38,y,w,h);
  assert(points.every(p=>p.x>=27&&p.x<=w-27&&p.y>=27&&p.y<=h-27));
  for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++)assert(Math.hypot(points[i].x-points[j].x,points[i].y-points[j].y)>=44);
 }
}
console.log('PASS: wheel hit targets remain separated within phone, rotated phone and desktop viewports');
