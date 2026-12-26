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
 for(const pose of poses){
  const pairs=[[nose,pose?.[0]],[left,pose?.[2]],[right,pose?.[5]]];
  if(!pairs.every(([f,p])=>valid(f)&&visible(p)))continue;
  const residuals=pairs.map(([f,p])=>distance(f,p,w,h)/scale);
  if(residuals.some(r=>r>.65))continue;
  const score=residuals.reduce((a,b)=>a+b,0)/3;
  if(score<=.42)candidates.push({score,pose});
 }
 candidates.sort((a,b)=>a.score-b.score);
 if(candidates.length!==1)return {state:candidates.length?'ambiguous':'unmatched',ears:[]};
 const {score,pose}=candidates[0];
 const ears=[{side:'left',point:pose[7]},{side:'right',point:pose[8]}].filter(({point})=>visible(point)&&point.x>=0&&point.x<=1&&point.y>=0&&point.y<=1).map(({side,point})=>({side,x:point.x,y:point.y,visibility:point.visibility}));
 return {state:'associated',ears,residual:score};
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
