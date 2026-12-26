// Adapted from the pinned X-Ray Mirror hand rig (MIT; mesh attribution in NOTICE).
// Input and output use the arm's common display coordinates (x-right/y-down/z-out).
// Same-frame tracking only; no inferred hand, medical measurement or absolute depth.
import {coverTransform,projectPoint} from './arm-registration.mjs';
export const HAND_BONES=[[1,2],[2,3],[3,4],[5,6],[6,7],[7,8],[9,10],[10,11],[11,12],[13,14],[14,15],[15,16],[17,18],[18,19],[19,20]];
const sub=(a,b)=>a.map((v,i)=>v-b[i]), mul=(a,n)=>a.map(v=>v*n), add=(a,b)=>a.map((v,i)=>v+b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), len=a=>Math.hypot(...a);
const unit=a=>len(a)>1e-6?mul(a,1/len(a)):null;
const matrix=(a,b,c,p)=>[...a,0,...b,0,...c,0,...p,1];
const valid=points=>Array.isArray(points)&&points.length===21&&points.every(p=>p&&[p.x,p.y,p.z].every(Number.isFinite));
export function registerHand({hands,fit,mirrored=false,arm=null,observedWrist=null,otherWrist=null,reference=null}) {
  if(!Array.isArray(hands)||!fit)return null;
  let candidates=hands.filter(h=>valid(h.points)&&typeof h.right==='boolean').map(h=>{
    const z0=h.points[0].z;
    const points=h.points.map(p=>{const [x,y]=projectPoint(p,fit,mirrored);return [x,y,-(p.z-z0)*fit.videoWidth*fit.scale]});
    const p=points[0],palm=Math.max(len(sub(points[5],p)),len(sub(points[17],p)));
    return {...h,points,palm};
  }).filter(h=>h.palm>=8&&h.palm<Math.max(fit.viewWidth,fit.viewHeight)*.8&&h.points.every(p=>p.every(Number.isFinite))&&h.points[0][0]>=0&&h.points[0][0]<=fit.viewWidth&&h.points[0][1]>=0&&h.points[0][1]<=fit.viewHeight);
  let picked;
  if(arm?.valid){
    if(!observedWrist)return null;
    // Match to the unsmoothed wrist in this frame, not to an old model pose.
    // Atlas origin/center distances bound the plausible observed hand size.
    const ref=reference?.sides?.[arm.side];
    const expected=ref?Math.max(len(sub(ref.palm_index_reference.xyz,ref.wrist.xyz)),len(sub(ref.palm_pinky_reference.xyz,ref.wrist.xyz)))*arm.segments.forearm.scale:null;
    candidates=candidates.filter(h=>!expected||(h.palm>=expected*.35&&h.palm<=expected*3.5))
      .map(h=>({...h,d:Math.hypot(h.points[0][0]-observedWrist[0],h.points[0][1]-observedWrist[1])}))
      .filter(h=>h.d<=Math.max(12,.4*h.palm)).sort((a,b)=>a.d-b.d);
    if(!candidates.length||candidates[1]&&candidates[1].d-candidates[0].d<Math.max(8,.15*candidates[0].palm))return null;
    picked=candidates[0];
    // The pinned Tasks model's handedness is checked with a known right-hand
    // prerecorded photo. Display mirroring does not change anatomical side.
    // Reject a contradictory label rather than flip the palm on the tracked arm.
    if(picked.right!==(arm.side==='r'))return null;
    if(otherWrist){
      const otherDistance=Math.hypot(picked.points[0][0]-otherWrist[0],picked.points[0][1]-otherWrist[1]);
      if(otherDistance-picked.d<Math.max(8,.15*picked.palm))return null;
    }
  } else {
    // A close-up of just one hand needs no invented shoulder or elbow.
    if(candidates.length!==1)return null;
    picked=candidates[0];
  }
  const P=picked.points;
  const anchor=arm?.valid?arm.display.wrist:P[0];
  const shift=sub(anchor,P[0]);const A=P.map(p=>add(p,shift));
  const e1=sub(A[5],A[0]),e2=sub(A[17],A[0]),n=unit(cross(e1,e2)),across=unit(sub(A[17],A[5]));
  if(!n||!across||len(cross(e1,e2))/(len(e1)*len(e2))<.08)return null;
  // Original head/hand rig uses y-up unmirrored points. A reflection of
  // y and optionally x changes the cross-product orientation (determinant).
  const sign=(picked.right?1:-1)*(mirrored?1:-1);
  const matrices={hand_palm:matrix(e1,e2,mul(n,sign*Math.sqrt(len(e1)*len(e2))),A[0])};
  for(const [a,b] of HAND_BONES){
    const v=sub(A[b],A[a]),axis=unit(v);
    if(!axis||len(v)<1||len(v)>picked.palm*1.6)return null;
    const roll=unit(sub(across,mul(axis,dot(across,axis))));
    if(!roll)return null;
    const L=len(v)*(b%4===0?.8:1);
    matrices['hand_b_'+a+'_'+b]=matrix(mul(axis,L),mul(roll,L),mul(cross(axis,roll),sign*L),A[a]);
  }
  return {matrices,joined:!!arm?.valid,side:picked.right?'r':'l'};
}

export function fitHandMatrices(hand,s,dx,dy){
  if(!hand)return null;
  const matrices=Object.fromEntries(Object.entries(hand.matrices).map(([name,m])=>{const q=m.map((v,i)=>i%4===3?v:v*s);q[12]+=dx;q[13]+=dy;return [name,q]}));
  return {...hand,matrices};
}
