import {coverRect} from './mirror-view.mjs';
// Normalized points from the source camera, not coordinates from a second
// viewport. The same cover crop and selfie transform as the anatomy apply.
export function productPoint(anchor,vw,vh,w,h,flip){
 const r=coverRect(vw,vh,w,h);
 if(!r||!Array.isArray(anchor)||anchor.length!==2||!anchor.every(n=>Number.isFinite(n)&&n>=0&&n<=1))return null;
 const x=r.x+anchor[0]*r.width,y=r.y+anchor[1]*r.height;
 const p=[flip?w-x:x,y];
 return p[0]>=0&&p[0]<=w&&p[1]>=0&&p[1]<=h?p:null;
}
const str=x=>typeof x==='string'?x.slice(0,100):'';
export function productObservations(input){
 if(!Array.isArray(input))return [];
 return input.slice(0,12).flatMap(o=>{
  if(!o||!Array.isArray(o.anchor)||o.anchor.length!==2||!o.anchor.every(n=>Number.isFinite(n)&&n>=0&&n<=1)||!str(o.id)||!str(o.name))return [];
  const c=o.condition||{},parts=Array.isArray(c.parts)&&c.parts.length<=5&&c.parts.every(v=>Number.isFinite(v)&&v>=0&&v<=1)?c.parts:[];
  const colours=Array.isArray(c.colours)?c.colours.slice(0,5).map(v=>typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v)?v:'#aeb9c4'):[];
  return [{id:str(o.id),name:str(o.name),proposed:o.id!=='barcode',anchor:o.anchor.slice(),properties:Array.isArray(o.properties)?o.properties.slice(0,3).filter(p=>p&&str(p.name)).map(p=>({name:str(p.name),detail:str(p.detail)})):[],condition:{label:str(c.label),parts,colours}}];
 });
}

// Local camera coordinates, before cover projection or selfie mirroring.
export function productHandRegions(hands){
 return (hands||[]).slice(0,2).flatMap(points=>{
  const p=points.filter(q=>Number.isFinite(q.x)&&Number.isFinite(q.y)&&q.x>=-.15&&q.x<=1.15&&q.y>=-.15&&q.y<=1.15);
  if(p.length<12)return [];
  const x=Math.max(0,Math.min(...p.map(q=>q.x))),y=Math.max(0,Math.min(...p.map(q=>q.y))),r=Math.min(1,Math.max(...p.map(q=>q.x))),b=Math.min(1,Math.max(...p.map(q=>q.y)));
  return r-x>.025&&b-y>.025?[[x,y,r-x,b-y]]:[];
 });
}
