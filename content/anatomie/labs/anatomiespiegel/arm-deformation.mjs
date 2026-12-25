/* Continuous reference-space elbow blend, purely geometric, not physiological. */
const minus=(a,b)=>a.map((v,i)=>v-b[i]);
const unit=a=>{const n=Math.hypot(...a);if(!(n>1e-10))throw new Error('Degenerate reference direction');return a.map(v=>v/n);};
export function elbowWeights(ref,halfWidth=.035){
  if(!(halfWidth>0))throw new Error('Invalid blend width');
  const e=ref.elbow.xyz,from=unit(minus(e,ref.shoulder.xyz)),to=unit(minus(ref.wrist.xyz,e)),axis=unit(from.map((v,i)=>v+to[i]));
  return (x,y,z)=>{const d=(x-e[0])*axis[0]+(y-e[1])*axis[1]+(z-e[2])*axis[2],t=Math.max(0,Math.min(1,(d+halfWidth)/(2*halfWidth)));return t*t*(3-2*t);};
}
