// Model detection is a proposal, not proof that an arbitrary body part is a hand.
// These geometric and temporal checks reduce false positives; they cannot certify
// a real hand. A close-up never requires a visible shoulder or elbow.
const distance=(a,b,w,h)=>Math.hypot((a.x-b.x)*w,(a.y-b.y)*h);
export function plausibleHand(points,w,h){
 if(points?.length!==21||![w,h].every(n=>Number.isFinite(n)&&n>0))return false;
 if(points.some(p=>!p||![p.x,p.y,p.z].every(Number.isFinite)||p.x<-.15||p.x>1.15||p.y<-.15||p.y>1.15))return false;
 const d=(a,b)=>distance(points[a],points[b],w,h),palm=d(0,9),width=d(5,17);
 if(palm<Math.max(8,Math.min(w,h)*.014)||width<palm*.25||width>palm*1.9)return false;
 for(const [a,b] of [[0,5],[0,17]])if(d(a,b)<palm*.35||d(a,b)>palm*1.9)return false;
 // Folded fingers are allowed: use lengths of the chain, not fingertip reach.
 for(const chain of [[1,2,3,4],[5,6,7,8],[9,10,11,12],[13,14,15,16],[17,18,19,20]]){
  const spans=chain.slice(1).map((b,i)=>d(chain[i],b)),sum=spans.reduce((a,b)=>a+b,0);
  if(spans.some(n=>n<palm*.025||n>palm*1.5)||sum<palm*.23||sum>palm*3.2)return false;
 }
 return true;
}
export function createHandFilter(){
 let previous=[];
 return {
  clear(){previous=[];},
  inspect(points,sides,w,h,now){
   const next=[],accepted=[],acceptedSides=[],used=new Set();
   for(let i=0;i<points.length;i++){
    const hand=points[i];if(!plausibleHand(hand,w,h))continue;
    const palm=distance(hand[0],hand[9],w,h),side=sides[i];
    // Software/older phones can take over a second for a combined inference.
    // Confirm observations, not an assumed frame rate; empty results clear them.
    const matches=previous.map((p,j)=>({p,j,d:distance(p.at,hand[0],w,h)})).filter(({p,j,d})=>!used.has(j)&&p.side===side&&now>p.atTime&&now-p.atTime<10000&&d<Math.max(p.palm,palm)*1.5).sort((a,b)=>a.d-b.d);
    const match=matches[0];if(match)used.add(match.j);
    const record={at:{...hand[0]},palm,side,atTime:now,since:match?match.p.since:now,count:match?match.p.count+1:1};next.push(record);
    if(record.count>=3&&now-record.since>=100){accepted.push(hand);acceptedSides.push(side);}
   }
   previous=next;return {hands:accepted,sides:acceptedSides,observed:next.length};
  },
 };
}

export function handMatchesPose(hand,marks,w,h){
 if(!plausibleHand(hand,w,h))return false;
 const wrists=[];
 for(const ids of [[11,13,15],[12,14,16]]){
  if(ids.every(i=>marks?.[i]&&(marks[i].visibility??0)>=.7&&[marks[i].x,marks[i].y].every(Number.isFinite))){
   const [s,e,p]=ids.map(i=>marks[i]);
   if(distance(s,e,w,h)>25&&distance(e,p,w,h)>25)wrists.push(p);
  }
 }
 if(!wrists.length)return true;
 const palm=distance(hand[0],hand[9],w,h);
 return wrists.some(p=>distance(p,hand[0],w,h)<palm*2);
}

// Both wrists are considered together. Ambiguous assignments are withheld.
export function pairHands(marks,hands,w,h){
 const result={l:-1,r:-1},candidates=[];
 for(const [side,id] of [['l',15],['r',16]]){
  const wrist=marks?.[id];if(!wrist||!Number.isFinite(wrist.x)||!Number.isFinite(wrist.y))continue;
  const list=hands.map((hand,i)=>({i,palm:distance(hand[0],hand[9],w,h),d:distance(wrist,hand[0],w,h)})).filter(a=>a.palm>8&&a.d<a.palm*.75).sort((a,b)=>a.d-b.d);
  if(list.length&&(!list[1]||list[1].d-list[0].d>list[0].palm*.25))candidates.push({side,...list[0]});
 }
 if(candidates.length===2&&candidates[0].i===candidates[1].i){
  candidates.sort((a,b)=>a.d-b.d);
  if(candidates[1].d-candidates[0].d<Math.max(candidates[0].palm,candidates[1].palm)*.25)return result;
  candidates.pop();
 }
 for(const a of candidates)result[a.side]=a.i;
 return result;
}
