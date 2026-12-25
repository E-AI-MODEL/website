/* Pure geometry prototype, no camera/model I/O and no anatomical claims.
 * Registers reference rigid arm segment endpoints in CSS-pixel display space.
 * Matrices are column-major, map atlas coordinates to x-right/y-down/z-out.
 * Soft-tissue crossing joints, pronation and individual anatomy are not solved.
 */
const IDS = Object.freeze({l:[11,13,15], r:[12,14,16]});
const finite = v => typeof v==='number' && Number.isFinite(v);
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const length = a => Math.hypot(...a);
const dot = (a,b) => a.reduce((acc,v,i)=>acc+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const normalized = a => a.map(v=>v/length(a));
const point = a => Array.isArray(a) && a.length===3 && a.every(finite);

export function coverTransform(videoWidth,videoHeight,viewWidth,viewHeight) {
  if (![videoWidth,videoHeight,viewWidth,viewHeight].every(v=>finite(v)&&v>0)) throw new TypeError('Positive video and view sizes required');
  const scale=Math.max(viewWidth/videoWidth,viewHeight/videoHeight);
  return {scale, offsetX:(viewWidth-videoWidth*scale)/2,offsetY:(viewHeight-videoHeight*scale)/2,videoWidth,videoHeight,viewWidth,viewHeight};
}

export function projectPoint(landmark,fit,mirrored=false) {
  const x=fit.offsetX+landmark.x*fit.videoWidth*fit.scale;
  const y=fit.offsetY+landmark.y*fit.videoHeight*fit.scale;
  return [mirrored?fit.viewWidth-x:x,y,0];
}

// Unit quaternion rotating one vector into the other, shortest arc only.
function between(from,to) {
  const d=Math.min(1,Math.max(-1,dot(from,to)));
  if(d < -1+1e-8) {
    const basis=Math.abs(from[0])<0.7?[1,0,0]:[0,1,0];
    const axis=normalized(cross(from,basis));return [...axis,0];
  }
  const v=cross(from,to);const q=[...v,1+d];const n=Math.hypot(...q);return q.map(v=>v/n);
}

function rotation(q) {
  const [x,y,z,w]=q;
  return [1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w),
    2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w),
    2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y)];
}

export function applyMatrix(matrix,v) {
  return [matrix[0]*v[0]+matrix[4]*v[1]+matrix[8]*v[2]+matrix[12],matrix[1]*v[0]+matrix[5]*v[1]+matrix[9]*v[2]+matrix[13],matrix[2]*v[0]+matrix[6]*v[1]+matrix[10]*v[2]+matrix[14]];
}

function segment(sourceA,sourceB,targetA,targetB,viewWidth,mirrored) {
  const f=sub(sourceB,sourceA),t=sub(targetB,targetA),sourceLength=length(f),targetLength=length(t);
  if(sourceLength<1e-8 || targetLength<1e-8) return null;
  const scale=targetLength/sourceLength;
  const r=rotation(between(normalized(f),normalized(t))).map(v=>v*scale);
  // Affine transform: targetA + R*(source-sourceA)*scale.
  const m=[r[0],r[1],r[2],0,r[3],r[4],r[5],0,r[6],r[7],r[8],0,0,0,0,1];
  const transformed=applyMatrix(m,sourceA);
  for(let i=0;i<3;i++)m[12+i]=targetA[i]-transformed[i];
  // Mirror the entire rendered result, not the side or just its endpoints.
  if(mirrored) { for(const i of [0,4,8,12])m[i]=-m[i];m[12]+=viewWidth; }
  return {matrix:m,scale,sourceLength,targetLength,sourceStart:sourceA,sourceEnd:sourceB};
}

const fail = reason => ({valid:false,reason,segments:null,scope:'projected rigid reference bone geometry only'});

export function registerArm({side,landmarks,reference,videoWidth,videoHeight,viewWidth,viewHeight,mirrored=false,threshold=.65,minSegmentPixels=12}) {
  if(!Object.hasOwn(IDS,side))return fail('invalid_side');
  if(!finite(threshold)||threshold<0||threshold>1||!finite(minSegmentPixels)||minSegmentPixels<=0)return fail('invalid_threshold');
  let fit; try{fit=coverTransform(videoWidth,videoHeight,viewWidth,viewHeight)}catch{return fail('invalid_view');}
  const data=IDS[side].map(i=>landmarks?.[i]);
  if(data.some(d=>!d||!finite(d.x)||!finite(d.y)||!finite(d.visibility)))return fail('missing_landmark');
  if(data.some(d=>d.x<0||d.x>1||d.y<0||d.y>1))return fail('outside_camera');
  if(data.some(d=>d.visibility<threshold||d.visibility>1||(d.presence!==undefined&&(!finite(d.presence)||d.presence<threshold||d.presence>1))))return fail('low_confidence');
  const raw=data.map(p=>projectPoint(p,fit));
  if(raw.some(p=>p[0]<0||p[0]>viewWidth||p[1]<0||p[1]>viewHeight))return fail('cropped_landmark');
  if(length(sub(raw[1],raw[0]))<minSegmentPixels||length(sub(raw[2],raw[1]))<minSegmentPixels)return fail('degenerate_projected_segment');
  const ref=reference?.sides?.[side];const refPts=[ref?.shoulder?.xyz,ref?.elbow?.xyz,ref?.wrist?.xyz];
  if(!refPts.every(point))return fail('invalid_reference');
  const upper=segment(refPts[0],refPts[1],raw[0],raw[1],viewWidth,mirrored);
  const forearm=segment(refPts[1],refPts[2],raw[1],raw[2],viewWidth,mirrored);
  if(!upper||!forearm)return fail('invalid_reference_segment');
  const display=data.map(p=>projectPoint(p,fit,mirrored));
  return {valid:true,side,mirrored,confidence:Math.min(...data.map(p=>Math.min(p.visibility,p.presence??1))),fit,
    display:{shoulder:display[0],elbow:display[1],wrist:display[2]},segments:{upper,forearm},
    scope:'projected rigid reference bone geometry only; no anatomical twist, true 3D depth, soft-tissue deformation or user anatomy established'};
}
