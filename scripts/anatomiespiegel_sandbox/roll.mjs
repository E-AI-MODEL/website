/* Sandbox only. Palm-plane technique inspired by KalidoKit hand solver
 * (MIT, commit 6437947da2f889fdf241b84745b53082f9e881a8); clean implementation,
 * no Euler/avatar offsets copied. Estimated palm direction is not measured
 * forearm pronation or independent medical ground truth.
 */
import {registerArm,applyMatrix,projectPoint} from './arm-registration.mjs';
const vsub=(a,b)=>a.map((x,i)=>x-b[i]),vadd=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,k)=>a.map(x=>x*k);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>Math.hypot(...a),unit=a=>norm(a)>1e-10?mul(a,1/norm(a)):null,clamp=x=>Math.max(-1,Math.min(1,x));
const point=p=>p&&[p.x,p.y,p.z].every(Number.isFinite),perp=(a,u)=>vsub(a,mul(u,dot(a,u)));
const angle=(a,b)=>Math.acos(clamp(dot(unit(a),unit(b))));
const degrees=a=>a*180/Math.PI;
const wristId={r:16,l:15};
function rodrigues(v,axis,t){return vadd(vadd(mul(v,Math.cos(t)),mul(cross(axis,v),Math.sin(t))),mul(axis,dot(axis,v)*(1-Math.cos(t))));}
function rotateMatrix(matrix,axis,pivot,theta){
 const m=[...matrix];for(const k of [0,4,8]){const v=rodrigues(m.slice(k,k+3),axis,theta);m.splice(k,3,...v);}
 const t=vadd(pivot,rodrigues(vsub(m.slice(12,15),pivot),axis,theta));m.splice(12,3,...t);return m;
}
function reflect(result){if(!result.valid)return result;const r={...result,mirrored:true,display:{},segments:{}};for(const [k,p] of Object.entries(result.display))r.display[k]=[result.fit.viewWidth-p[0],p[1],p[2]];for(const [k,s] of Object.entries(result.segments)){const m=[...s.matrix];for(const i of [0,4,8,12])m[i]=-m[i];m[12]+=result.fit.viewWidth;r.segments[k]={...s,matrix:m};}return r;}

/** Pair pose wrist and hand wrist in unmirrored display coordinates.
 * No anatomical side is inferred from MediaPipe handedness labels alone.
 * Multi-person frames cannot establish identity: the sandbox withholds roll.
 */
export function matchHand({baseline,poseLandmarks,handResult,personCount=1}){
 if(personCount!==1)return {ok:false,reason:'multiple_or_missing_people'};
 const source=poseLandmarks?.[wristId[baseline.side]],other=poseLandmarks?.[wristId[baseline.side==='r'?'l':'r']];
 if(!source||![source.x,source.y].every(Number.isFinite))return {ok:false,reason:'pose_wrist_missing'};
 const wrist=projectPoint(source,baseline.fit),otherWrist=other&&[other.x,other.y].every(Number.isFinite)&&other.visibility>=.65?projectPoint(other,baseline.fit):null;
 const forearmPixels=norm(vsub(baseline.display.wrist.slice(0,2),baseline.display.elbow.slice(0,2)));
 const radius=Math.max(8,Math.min(32,.23*forearmPixels));
 const candidates=(handResult?.landmarks||[]).map((landmarks,i)=>({landmarks,world:handResult.worldLandmarks?.[i],label:(handResult.handedness||handResult.handednesses)?.[i]?.[0],i})).filter(c=>c.landmarks?.[0]&&[c.landmarks[0].x,c.landmarks[0].y].every(Number.isFinite)).map(c=>({...c,screen:projectPoint(c.landmarks[0],baseline.fit)})).map(c=>({...c,distance:norm(vsub(c.screen.slice(0,2),wrist.slice(0,2))),otherDistance:otherWrist?norm(vsub(c.screen.slice(0,2),otherWrist.slice(0,2))):Infinity})).sort((a,b)=>a.distance-b.distance);
 const picked=candidates[0];if(!picked||picked.distance>radius)return {ok:false,reason:'no_matching_hand'};
 if(candidates[1]&&candidates[1].distance-picked.distance<Math.max(5,.35*radius))return {ok:false,reason:'ambiguous_hand'};
 if(picked.otherDistance-picked.distance<Math.max(5,.35*radius))return {ok:false,reason:'ambiguous_pose_wrist'};
 if(!picked.label||!Number.isFinite(picked.label.score)||picked.label.score<.60)return {ok:false,reason:'hand_low_confidence'};
 return {ok:true,...picked};
}

export function applyPalmRoll({baseline,reference,poseLandmarks,handResult,personCount=1}){
 const unavailable=reason=>({result:baseline,roll:{applied:false,reason}});
 if(!baseline?.valid||baseline.mirrored)return unavailable('baseline_invalid_or_mirrored');
 const match=matchHand({baseline,poseLandmarks,handResult,personCount});if(!match.ok)return unavailable(match.reason);
 const world=match.world,screen=match.landmarks;
 if(![0,5,17].every(i=>point(world?.[i])&&point(screen?.[i])))return unavailable('palm_landmark_missing');
 // The hand-world origin differs from the pose-world origin. Only vectors
 // within the same hand are used; never combine absolute world positions.
 const coord=p=>[p.x,p.y,-p.z],W=coord(world[0]),I=coord(world[5]),P=coord(world[17]);
 const transverse=vsub(I,P),forward=vsub(mul(vadd(I,P),.5),W),width=norm(transverse),fwd=norm(forward);
 const axis=unit(vsub(baseline.display.wrist,baseline.display.elbow));if(!axis||width<.014||width>.18||fwd<.02||fwd>.22||norm(cross(vsub(I,W),vsub(P,W)))<.00015)return unavailable('degenerate_palm');
 if(dot(unit(forward),axis)<.55)return unavailable('palm_bent_or_misaligned');
 const aScreen=projectPoint(screen[5],baseline.fit),bScreen=projectPoint(screen[17],baseline.fit);
 const imageDir=vsub(aScreen,bScreen).slice(0,2),worldDir=transverse.slice(0,2);
 if(norm(imageDir)<3||norm(worldDir)<.008||dot(unit(imageDir),unit(worldDir))<.35)return unavailable('palm_projection_uncertain');
 const ref=reference.sides?.[baseline.side];if(!ref)return unavailable('reference_missing');
 const iRef=ref.palm_index_reference?.xyz,pRef=ref.palm_pinky_reference?.xyz;if(!iRef||!pRef)return unavailable('reference_palm_missing');
 const m=baseline.segments.forearm.matrix,a=perp(vsub(applyMatrix(m,iRef),applyMatrix(m,pRef)),axis),b=perp(transverse,axis);
 if(norm(a)<1e-5||norm(b)<.25*width)return unavailable('transverse_axis_uncertain');
 const au=unit(a),bu=unit(b),theta=Math.atan2(dot(axis,cross(au,bu)),clamp(dot(au,bu)));
 if(!Number.isFinite(theta)||Math.abs(theta)>Math.PI*5/6)return unavailable('extreme_roll_unverified');
 const rotated=rotateMatrix(m,axis,baseline.display.elbow,theta),after=perp(vsub(applyMatrix(rotated,iRef),applyMatrix(rotated,pRef)),axis);
 const result={...baseline,segments:{...baseline.segments,forearm:{...baseline.segments.forearm,matrix:rotated}}};
 return {result,roll:{applied:true,reason:'palm_cue',angleDegrees:degrees(theta),beforeCueErrorDegrees:degrees(angle(a,b)),afterCueErrorDegrees:degrees(angle(after,b)),wristMatchPx:match.distance}};
}
export function compareSandboxArm({mirrored=false,handResult,personCount=1,...opts}){
 const unmirrored=registerArm({...opts,mirrored:false});const candidate=applyPalmRoll({baseline:unmirrored,reference:opts.reference,poseLandmarks:opts.landmarks,handResult,personCount});
 return {baseline:mirrored?reflect(unmirrored):unmirrored,candidate:mirrored?reflect(candidate.result):candidate.result,roll:candidate.roll};
}
