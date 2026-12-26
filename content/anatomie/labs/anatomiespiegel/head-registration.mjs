// Face and Pose tasks describe different landmark sets. Association is based
// on shared visible nose/eye observations, never on a biometric identity or
// the assumption that an outer ear corresponds to a temporal bone centre.
const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const visible=p=>valid(p)&&Number.isFinite(p.visibility)&&p.visibility>=.65&&(p.presence===undefined||p.presence>=.65);
const distance=(a,b,w,h)=>Math.hypot((a.x-b.x)*w,(a.y-b.y)*h);
// Pose 0 = nose, 2/5 = left/right eye, 7/8 = left/right ear.
export function associateHeadPose(face,poses,w,h){
 if(!face||!Array.isArray(poses)||!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0)return {state:'unavailable',ears:[]};
 const left=face[473]||face[362],right=face[468]||face[133],nose=face[1];
 if(![left,right,nose].every(valid))return {state:'unavailable',ears:[]};
 const scale=distance(left,right,w,h);if(scale<10)return {state:'too-small',ears:[]};
 const candidates=[];
 for(const [index,pose] of poses.entries()){
  const pairs=[[nose,pose?.[0]],[left,pose?.[2]],[right,pose?.[5]]];
  if(!pairs.every(([f,p])=>valid(f)&&visible(p)))continue;
  const residuals=pairs.map(([f,p])=>distance(f,p,w,h)/scale);
  if(residuals.some(r=>r>.65))continue;
  const score=residuals.reduce((a,b)=>a+b,0)/3;
  if(score<=.42)candidates.push({score,pose,index});
 }
 candidates.sort((a,b)=>a.score-b.score);
 if(candidates.length!==1)return {state:candidates.length?'ambiguous':'unmatched',ears:[]};
 const {score,pose,index}=candidates[0];
 const ears=[{side:'left',point:pose[7]},{side:'right',point:pose[8]}].filter(({point})=>visible(point)&&point.x>=0&&point.x<=1&&point.y>=0&&point.y<=1).map(({side,point})=>({side,x:point.x,y:point.y,visibility:point.visibility}));
 return {state:'associated',ears,residual:score,index};
}
/** Whether one visible body carries this face, also when eyes or ears are hidden. */
export function sameHead(face,pose,w,h){
 const nose=face?.[1],left=face?.[234],right=face?.[454],seen=pose?.[0],top=face?.[10],chin=face?.[152];
 if(![nose,left,right,seen,top,chin].every(valid))return false;
 return distance(nose,seen,w,h)<.6*Math.max(distance(left,right,w,h),distance(top,chin,w,h));
}
// Convert the camera's native perspective projection to the object's cover crop.
// Preserve the same optical centre and pixel scale in portrait and landscape.
export function cameraCoverProjection(vw,vh,w,h){
 if(![vw,vh,w,h].every(n=>Number.isFinite(n)&&n>0))return null;
 const s=Math.max(w/vw,h/vh);
 return {aspect:vw/vh,sx:vw*s/w,sy:vh*s/h};
}
// Budget an optional diagnostic/association pass, never reuse stale landmarks
// as current observations. No device performance claim is made from this gate.
export function headPoseDue(now,last,previousMs){
 return Number.isFinite(now)&&Number.isFinite(last)&&now-last>=Math.max(300,Math.min(1500,(Number.isFinite(previousMs)?previousMs:0)*12));
}

// ---- Personal registration of the generic skull ------------------------------
// Bone-near, expression-stable vertices of MediaPipe's canonical face model
// (Apache-2.0, cm) with a weight. Lips and jaw are left out on purpose: the
// lower jaw has its own solver, so talking cannot rescale the braincase.
export const FACE_ANCHORS={
 33:[-4.45,2.66,3.17,2],263:[4.45,2.66,3.17,2],133:[-1.86,2.59,3.76,2],362:[1.86,2.59,3.76,2],168:[0.0,3.27,5.24,2],6:[0.0,2.47,5.79,2],197:[0.0,1.73,6.32,2],
 195:[0.0,1.06,6.77,1.5],5:[0.0,0.37,7.24,1.5],4:[0.0,-0.46,7.59,1.5],1:[0.0,-1.13,7.48,1.5],2:[0.0,-2.09,6.06,1.5],
 116:[-6.47,0.94,1.69,1.2],345:[6.47,0.94,1.69,1.2],117:[-5.26,0.95,2.97,1.2],346:[5.26,0.95,2.97,1.2],123:[-6.34,-0.53,1.88,1.2],352:[6.34,-0.53,1.88,1.2],50:[-4.77,-0.7,3.53,1.2],280:[4.77,-0.7,3.53,1.2],
 127:[-7.74,2.36,-2.01,1],356:[7.74,2.36,-2.01,1],162:[-7.56,4.11,-0.99,1],389:[7.56,4.11,-0.99,1],21:[-7.09,5.43,0.1,1],251:[7.09,5.43,0.1,1],
 234:[-7.66,0.67,-2.44,0.8],454:[7.66,0.67,-2.44,0.8],93:[-7.54,-1.05,-2.43,0.8],323:[7.54,-1.05,-2.43,0.8],10:[0.0,8.26,4.48,0.8],67:[-3.52,8.01,3.73,0.8],297:[3.52,8.01,3.73,0.8],109:[-1.89,8.24,4.27,0.8],338:[1.89,8.24,4.27,0.8],103:[-5.13,7.49,2.66,0.8],332:[5.13,7.49,2.66,0.8],
 107:[-1.4,5.01,5.32,0.5],336:[1.4,5.01,5.32,0.5],105:[-3.99,5.11,4.47,0.5],334:[3.99,5.11,4.47,0.5],70:[-5.72,4.25,2.83,0.5],300:[5.72,4.25,2.83,0.5]
};
// Constant offsets between the pinned bone meshes and that canonical face,
// measured on the meshes: eyeball centres lie 0.27 cm low and 3.5% too close.
export const BONE={sx:1.035,dy:.27,eye:[3.16,2.63,3.8],pivot:[0,.8408,-3.8002]};
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
// Continuous, local shape changes in cm. Orbits, nose and teeth stay rigid;
// only the chin body, the vault above the brow and the rear width move.
// Keep identical to the vertex shader in index.template.html.
export function warpBone([x,y,z],{chin=0,top=0,wide=0},jaw=false){
 const c=jaw?clamp((-4.4-y)/3.18,0,1.6):0,t=clamp((y-4.5)/9.7,0,1);
 return [x*(1+wide*(1-smooth(-3,2,z))),y-chin*c*c+top*t*t,z];
}
export const toFace=([x,y,z])=>[x*BONE.sx,y+BONE.dy,z];
// Lock the projected orbits on the observed eyes; everything else follows.
export function lockEyes(fit,eyes,w,h){
 if(!fit||eyes?.length!==2||!eyes.every(e=>[...e.p,...e.q].every(Number.isFinite)))return fit;
 const mid=k=>[(eyes[0][k][0]+eyes[1][k][0])/2,(eyes[0][k][1]+eyes[1][k][1])/2],p=mid('p'),q=mid('q');
 const dp=eyes[0].p[0]-eyes[1].p[0],dq=eyes[0].q[0]-eyes[1].q[0];
 const sx=Math.abs(dp)>12&&dp*dq>0?fit.sx+(clamp(dq/dp,fit.sx*.92,fit.sx*1.08)-fit.sx)*.7:fit.sx,sy=fit.sy;
 return {sx,sy,tx:2*(q[0]-sx*p[0])/w+sx-1,ty:1-sy-2*(q[1]-sy*p[1])/h};
}
// The tracked chin is skin; the bone lies about 0.7 cm above it.
const skinChin=(chin,angle)=>{
 const [,py,pz]=BONE.pivot,y=-8.28-chin-py,z=4.2-pz,c=Math.cos(angle),s=Math.sin(angle);
 return toFace([0,y*c-z*s+py,y*s+z*c+pz]);
};
export const CHIN_DEFAULT=1.39,CHIN_RANGE=[-.4,3];
/** Chin length (cm) at a known small mouth opening, or null when the view cannot show it. */
export function chinLength(project,seen,pxPerCm,angle=0){
 const a=project(skinChin(0,angle)),b=project(skinChin(1,angle)),d=[b[0]-a[0],b[1]-a[1]],n=d[0]**2+d[1]**2;
 if(![...d,seen?.[0],seen?.[1],pxPerCm].every(Number.isFinite)||n<(.55*pxPerCm)**2)return null;
 return clamp(((seen[0]-a[0])*d[0]+(seen[1]-a[1])*d[1])/n,...CHIN_RANGE);
}
/** Hinge angle that brings a known chin onto the tracked chin. */
export function jawAngle(project,seen,chin,start=0){
 const a=project(skinChin(chin,0)),b=project(skinChin(chin+1,0)),d=[b[0]-a[0],b[1]-a[1]],n=Math.hypot(...d);
 if(!(n>1e-6)||!seen?.every(Number.isFinite))return start;
 const along=v=>{const p=project(skinChin(chin,v));return ((p[0]-seen[0])*d[0]+(p[1]-seen[1])*d[1])/n;};
 // First crossing: a tilted head makes the path of the chin turn back on screen.
 let last=along(0),best=0,top=last;if(last>=0)return 0;
 for(let v=.02;v<=.6;v+=.02){const now=along(v);if(now>=0)return v-.02*now/(now-last);if(now>top){top=now;best=v;}last=now;}
 return best;
}
// Adult eyes lie near half head height. Without a visible bare crown this only
// moves part of the way, because it is a proportion and not an observation.
export const crownFromChin=chin=>clamp(-.24+.6*(chin-CHIN_DEFAULT),-1,1.4);
/** Furthest person pixel from the brow along the head's own up direction.
 * inside(x,y): true/false, or null outside the camera frame. */
export function crownExtent(inside,eyes,up,pxPerCm){
 const n=Math.hypot(...up),u=[up[0]/n,up[1]/n],side=[-u[1],u[0]];let best=null;
 for(let o=-3;o<=3;o+=.5){
  let last=null;
  for(let d=3;d<=20;d+=.1){
   const x=eyes[0]+(side[0]*o+u[0]*d)*pxPerCm,y=eyes[1]+(side[1]*o+u[1]*d)*pxPerCm,v=inside(x,y);
   if(v===null)return null;if(!v)break;last={x,y,cm:d,px:d*pxPerCm};
  }
  if(last&&(!best||last.cm>best.cm))best=last;
 }
 return best&&best.cm<19.5?{...best,up:u}:null;
}
/** Bare skin has the forehead's colour; hair does not. */
export function looksLikeSkin(a,b){
 if(![...a,...b].every(Number.isFinite))return false;
 const s=v=>v[0]+v[1]+v[2],A=s(a),B=s(b);if(A<60||B<60)return false;
 return Math.hypot(a[0]/A-b[0]/B,a[1]/A-b[1]/B)<.04&&A/B>.62&&A/B<1.7;
}
/** Rear head width from both visible ears; halved, as ear points are estimates. */
export function widthFromEars(project,left,right){
 const p=x=>project(toFace([x,5.1,-5.9])),a=p(8.42),b=p(-8.42),model=Math.hypot(a[0]-b[0],a[1]-b[1]),seen=Math.hypot(left[0]-right[0],left[1]-right[1]);
 return model>20&&Number.isFinite(seen)?clamp((seen/model-1)*.5,-.08,.08):null;
}
