/* Pure geometry prototype, no camera/model I/O and no anatomical claims.
 * Registers reference rigid arm segment endpoints in CSS-pixel display space.
 * When reliable model-world landmarks exist, infer relative depth with a
 * shared weak-perspective scale; this is not calibrated camera depth.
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

/** For a sphere in atlas coordinates, conservatively bound its transformed
 * Z under both segment matrices. Linear shader blends lie within this union.
 * Does not establish correct occlusion or anatomical relationships. */
export function depthBoundsForSphere(center,radius,segments) {
  if(!point(center)||!finite(radius)||radius<0)throw new TypeError('Invalid mesh bound');
  const bounds=[segments.upper,segments.forearm].map(({matrix,scale})=>{
    const z=applyMatrix(matrix,center)[2],r=radius*scale;
    if(!finite(z)||!finite(r)||r<0)throw new TypeError('Invalid transformed mesh bound');
    return [z-r,z+r];
  });
  return [Math.min(...bounds.map(b=>b[0])),Math.max(...bounds.map(b=>b[1]))];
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

const times=(a,b)=>[0,1,2].flatMap(c=>[0,1,2].map(r=>a[r]*b[3*c]+a[r+3]*b[3*c+1]+a[r+6]*b[3*c+2]));
const turn=(m,v)=>[0,1,2].map(r=>m[r]*v[0]+m[r+3]*v[1]+m[r+6]*v[2]);
// Atlas y points up and screen y down. Starting from that flip keeps the inner
// side inside and the front in front; "carry" lets the lower segment follow the
// upper one like a hinge instead of finding its own shortest way round.
const FLIP=[1,0,0,0,-1,0,0,0,1];
function segment(sourceA,sourceB,targetA,targetB,viewWidth,mirrored,carry=FLIP) {
  const f=sub(sourceB,sourceA),t=sub(targetB,targetA),sourceLength=length(f),targetLength=length(t);
  if(sourceLength<1e-8 || targetLength<1e-8) return null;
  const scale=targetLength/sourceLength;
  const orientation=times(rotation(between(normalized(turn(carry,f)),normalized(t))),carry),r=orientation.map(v=>v*scale);
  // Affine transform: targetA + R*(source-sourceA)*scale.
  const m=[r[0],r[1],r[2],0,r[3],r[4],r[5],0,r[6],r[7],r[8],0,0,0,0,1];
  const transformed=applyMatrix(m,sourceA);
  for(let i=0;i<3;i++)m[12+i]=targetA[i]-transformed[i];
  // Mirror the entire rendered result, not the side or just its endpoints.
  if(mirrored) { for(const i of [0,4,8,12])m[i]=-m[i];m[12]+=viewWidth; }
  return {matrix:m,orientation,scale,sourceLength,targetLength,sourceStart:sourceA,sourceEnd:sourceB};
}

const fail = reason => ({valid:false,reason,segments:null,scope:'projected reference bone geometry; not a measured anatomy'});
const pairVectors = pts => [sub(pts[1],pts[0]),sub(pts[2],pts[1])];
const planarLength = v => Math.hypot(v[0],v[1]);
const confidenceOK=(d,threshold)=>d&&finite(d.visibility)&&d.visibility>=threshold&&d.visibility<=1&&
  (d.presence===undefined||finite(d.presence)&&d.presence>=threshold&&d.presence<=1);

/**
 * Fuse only corresponding pose outputs from one frame. X/Y screen anchors
 * remain exact; world Z is relative and model-estimated (MediaPipe smaller Z
 * is closer). A single positive px/metre fit is estimated from image/world
 * XY segment lengths; it is not an absolute physical calibration. Reject
 * inconsistent projections instead of pretending to know the unseen depth.
 * Sources: https://developers.google.com/edge/api/mediapipe/js/tasks-vision.landmark
 * https://developers.google.com/edge/api/mediapipe/js/tasks-vision.normalizedlandmark
 */
function estimateDepth(raw, data, world, refPts, threshold, maxProjectionError, minScaleRatio, fit) {
  const screenVectors=pairVectors(raw);
  const projected=screenVectors.map(planarLength);
  const referenceLengths=pairVectors(refPts).map(length);
  if(referenceLengths.some(n=>n<1e-8))return fail('invalid_reference_segment');
  const plausibleRatio=scales=>Math.min(...scales)/Math.max(...scales)>=minScaleRatio;
  if(world===undefined||world===null) {
    // Side-on planar fallback only. A highly shortened segment with no depth
    // must not be uniformly shrunk to fit. Normalized Z gives a second warning.
    if(!plausibleRatio(projected.map((n,i)=>n/referenceLengths[i])))return fail('depth_required');
    const normalizedZ=data.map(d=>d.z);
    if(normalizedZ.slice(1).some((z,i)=>finite(z)&&finite(normalizedZ[i])&&Math.abs(z-normalizedZ[i])*fit.videoWidth*fit.scale>.55*projected[i]))return fail('depth_required');
    return {valid:true,mode:'planar',target:raw,estimatedPxPerMetre:null,projectionError:null};
  }
  if(world.some(d=>!d||![d.x,d.y,d.z].every(finite)))return fail('invalid_world_landmark');
  if(world.some(d=>!confidenceOK(d,threshold)))return fail('low_depth_confidence');
  const pts=world.map(d=>[d.x,d.y,d.z]);
  const vectors=pairVectors(pts),worldXY=vectors.map(planarLength),worldLengths=vectors.map(length);
  // Broad engineering sanity guard, not a normative human size range.
  if(worldLengths.some(n=>n<.05||n>.85))return fail('invalid_world_segment');
  if(!worldXY.some(n=>n>=.035))return fail('ambiguous_depth_scale');
  const denominator=worldXY.reduce((sum,n)=>sum+n*n,0);
  const pxPerMetre=worldXY.reduce((sum,n,i)=>sum+n*projected[i],0)/denominator;
  if(!finite(pxPerMetre)||pxPerMetre<=0||pxPerMetre>20000)return fail('ambiguous_depth_scale');
  const error=Math.max(...worldXY.map((n,i)=>Math.abs(n*pxPerMetre-projected[i])/Math.max(projected[i],n*pxPerMetre,18)));
  if(error>maxProjectionError)return fail('depth_projection_mismatch');
  // Check that usable world XY vectors broadly point in the same screen
  // direction, before applying a relative Z estimate. This is a conservative
  // model-consistency gate; orientation correspondence needs real-device validation.
  for(let i=0;i<2;i++)if(worldXY[i]>=.035&&projected[i]>=18) {
    const cosine=(vectors[i][0]*screenVectors[i][0]+vectors[i][1]*screenVectors[i][1])/(worldXY[i]*projected[i]);
    if(cosine<.45)return fail('depth_projection_direction_mismatch');
  }
  // Magnitudes come from world landmarks. When model-normalized depth and
  // world depth appreciably disagree in sign, treat the frame as uncertain.
  for(let i=0;i<2;i++) {
    const nz=data[i+1].z-data[i].z,wz=vectors[i][2];
    if(finite(nz)&&Math.abs(nz)>.035&&Math.abs(wz)>.035&&Math.sign(nz)!==Math.sign(wz))return fail('depth_direction_mismatch');
  }
  const target=raw.map((p,i)=>[p[0],p[1],-(pts[i][2]-pts[0][2])*pxPerMetre]);
  const targetScales=pairVectors(target).map((v,i)=>length(v)/referenceLengths[i]);
  if(!plausibleRatio(targetScales))return fail('depth_scale_mismatch');
  if(target.some(p=>!point(p)||Math.abs(p[2])>8000))return fail('depth_outside_render_range');
  return {valid:true,mode:'estimated-depth',target,estimatedPxPerMetre:pxPerMetre,projectionError:error};
}

export function registerArm({side,landmarks,worldLandmarks,reference,videoWidth,videoHeight,viewWidth,viewHeight,mirrored=false,threshold=.65,minSegmentPixels=12,maxProjectionError=.30,minScaleRatio=.55}) {
  if(!Object.hasOwn(IDS,side))return fail('invalid_side');
  if(!finite(threshold)||threshold<0||threshold>1||!finite(minSegmentPixels)||minSegmentPixels<=0||!finite(maxProjectionError)||maxProjectionError<=0||maxProjectionError>1||!finite(minScaleRatio)||minScaleRatio<=0||minScaleRatio>1)return fail('invalid_threshold');
  let fit; try{fit=coverTransform(videoWidth,videoHeight,viewWidth,viewHeight)}catch{return fail('invalid_view');}
  const data=IDS[side].map(i=>landmarks?.[i]);
  if(data.some(d=>!d||!finite(d.x)||!finite(d.y)||!finite(d.visibility)))return fail('missing_landmark');
  if(data.some(d=>d.x<0||d.x>1||d.y<0||d.y>1))return fail('outside_camera');
  if(data.some(d=>!confidenceOK(d,threshold)))return fail('low_confidence');
  const raw=data.map(p=>projectPoint(p,fit));
  if(raw.some(p=>p[0]<0||p[0]>viewWidth||p[1]<0||p[1]>viewHeight))return fail('cropped_landmark');
  if(pairVectors(raw).some(v=>length(v)<minSegmentPixels))return fail('degenerate_projected_segment');
  const ref=reference?.sides?.[side];const refPts=[ref?.shoulder?.xyz,ref?.elbow?.xyz,ref?.wrist?.xyz];
  if(!refPts.every(point))return fail('invalid_reference');
  const world=worldLandmarks==null?null:IDS[side].map(i=>worldLandmarks[i]);
  const depth=estimateDepth(raw,data,world,refPts,threshold,maxProjectionError,minScaleRatio,fit);
  if(!depth.valid)return depth;
  const target=depth.target;
  const upper=segment(refPts[0],refPts[1],target[0],target[1],viewWidth,mirrored);
  const forearm=upper&&segment(refPts[1],refPts[2],target[1],target[2],viewWidth,mirrored,upper.orientation);
  if(!upper||!forearm)return fail('invalid_reference_segment');
  const display=target.map(p=>[mirrored?viewWidth-p[0]:p[0],p[1],p[2]]);
  return {valid:true,side,mirrored,confidence:Math.min(...data.map(p=>Math.min(p.visibility,p.presence??1)),...(world?world.map(p=>Math.min(p.visibility,p.presence??1)):[1])),fit,
    display:{shoulder:display[0],elbow:display[1],wrist:display[2]},segments:{upper,forearm},
    depthMode:depth.mode,estimatedPxPerMetre:depth.estimatedPxPerMetre,projectionError:depth.projectionError,
    scope:depth.mode==='estimated-depth'?'model-estimated relative depth, weak-perspective registration; no measured tissue depth, twist or individual anatomy':'side-on planar reference fit; depth unavailable, no true 3D or individual anatomy established'};
}

/** Rigid placement of the atlas torso on both shoulders and, when seen, both hips.
 * Without hips the trunk is drawn upright below the shoulder line, at the scale
 * of the shoulders: a reasoned assumption, not an observation of the abdomen. */
export function registerTorso({landmarks,worldLandmarks,reference,videoWidth,videoHeight,viewWidth,viewHeight,threshold=.5}) {
  let fit;try{fit=coverTransform(videoWidth,videoHeight,viewWidth,viewHeight)}catch{return fail('invalid_view');}
  const ref=reference?.torso;if(!ref||![ref.l,ref.r].every(s=>point(s?.shoulder)&&point(s?.hip)))return fail('invalid_reference');
  const seen=i=>{const p=landmarks?.[i],w=worldLandmarks?.[i];return p&&w&&[p.x,p.y,w.x,w.y,w.z].every(finite)&&(p.visibility??0)>=threshold&&p.x>-.25&&p.x<1.25&&p.y>-.25&&p.y<1.6;};
  if(![11,12].every(seen))return fail('missing_landmark');
  const at=i=>projectPoint(landmarks[i],fit),world=i=>[worldLandmarks[i].x,worldLandmarks[i].y,worldLandmarks[i].z];
  const hips=[23,24].every(seen),mid=(a,b)=>a.map((v,i)=>(v+b[i])/2);
  const flat=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),pairs=[[at(11),at(12),world(11),world(12)]];
  if(hips)pairs.push([mid(at(11),at(12)),mid(at(23),at(24)),mid(world(11),world(12)),mid(world(23),world(24))]);
  const useful=pairs.filter(([,,c,d])=>flat(c,d)>.08);if(!useful.length)return fail('ambiguous_depth_scale');
  const weight=useful.reduce((s,[,,c,d])=>s+flat(c,d)**2,0),px=useful.reduce((s,[a,b,c,d])=>s+flat(a,b)*flat(c,d),0)/weight;
  if(!(px>20)||px>20000)return fail('ambiguous_depth_scale');
  const lift=(a,b,c,d)=>[a[0]-b[0],a[1]-b[1],-(c[2]-d[2])*px];
  const across=lift(at(11),at(12),world(11),world(12)),wide=length(across);if(wide<12)return fail('degenerate_projected_segment');
  const X=normalized(across);let up;
  if(hips)up=lift(mid(at(11),at(12)),mid(at(23),at(24)),mid(world(11),world(12)),mid(world(23),world(24)));
  else up=[X[1],-X[0],0].map(v=>v*Math.sign(X[0]||1));
  const lean=dot(up,X);up=up.map((v,i)=>v-lean*X[i]);if(length(up)<1e-3)return fail('degenerate_projected_segment');
  const U=normalized(up),N=cross(U,X);
  const refMid=mid(ref.l.shoulder,ref.r.shoulder),refHip=mid(ref.l.hip,ref.r.hip),refWide=length(sub(ref.l.shoulder,ref.r.shoulder)),refTall=length(sub(refMid,refHip));
  const sx=wide/refWide,sy=hips?Math.min(sx*1.25,Math.max(sx*.8,length(up)/refTall)):sx,sz=(sx+sy)/2;
  const m=[...X.map(v=>v*sx),0,...U.map(v=>v*sy),0,...N.map(v=>v*sz),0,0,0,0,1],from=applyMatrix(m,refMid),to=mid(at(11),at(12));
  for(let i=0;i<3;i++)m[12+i]=to[i]-from[i];
  return {valid:true,matrix:m,scale:sx,hips};
}

/** One shared adaptive gain for current image and model-world landmarks.
 * Suppresses small stationary jitter, follows fast movement, never invents
 * missing data and resets when the camera frame/side/time continuity changes.
 */
export function filterArmFrame({side,landmarks,worldLandmarks,previous,time,width,height}){
 const ids=IDS[side],fresh={side,landmarks,worldLandmarks:worldLandmarks||null,time,width,height};
 if(!ids||!previous||previous.side!==side||previous.width!==width||previous.height!==height||
   !finite(time)||time<=previous.time||time-previous.time>250||
   Boolean(previous.worldLandmarks)!==Boolean(worldLandmarks))return fresh;
 const displacement=Math.max(...ids.map(i=>{const a=landmarks?.[i],b=previous.landmarks?.[i];return a&&b&&[a.x,a.y,b.x,b.y].every(finite)?Math.hypot((a.x-b.x)*width,(a.y-b.y)*height):Infinity;}));
 if(!finite(displacement))return fresh;
 const velocity=displacement/Math.max(1,time-previous.time)/Math.max(width,height);
 // Engineering starting points; not empirically calibrated for a specific phone.
 const gain=.25+.65*Math.min(1,velocity/.0011);
 const smooth=(points,old)=>{if(!points)return null;const out=[...points];for(const id of ids){const p=points[id],q=old?.[id];if(!p||!q)continue;out[id]={...p};for(const k of ['x','y','z'])if(finite(p[k])&&finite(q[k]))out[id][k]=q[k]+gain*(p[k]-q[k]);}return out;};
 return {...fresh,landmarks:smooth(landmarks,previous.landmarks),worldLandmarks:smooth(worldLandmarks,previous.worldLandmarks)};
}
