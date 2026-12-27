// Display coordinates are shared by camera pixels, landmarks and the overlay.
// Left/right refer to the picture the visitor sees, also on the rear camera.
export function coverRect(vw,vh,w,h){
 if(![vw,vh,w,h].every(n=>Number.isFinite(n)&&n>0))return null;
 const scale=Math.max(w/vw,h/vh);
 return {x:(w-vw*scale)/2,y:(h-vh*scale)/2,width:vw*scale,height:vh*scale};
}
export function revealMask({reveal='whole',cut=.5,feather=0},w,h,mirrored=false,lens=null){
 const at=Math.min(1,Math.max(0,cut)),soft=Math.max(0,feather)*16;
 if(reveal==='lens'&&lens){
  const x=mirrored?w-lens.x:lens.x;
  return `radial-gradient(circle ${lens.r}px at ${x}px ${lens.y}px, #000 ${98-78*feather}%, transparent 100%)`;
 }
 let vertical=false,first;
 if(reveal==='left'||reveal==='right')first=(reveal==='left')!==mirrored;
 else if(reveal==='top'||reveal==='bottom'){vertical=true;first=reveal==='top';}
 else return 'none';
 const edge=(vertical?h:w)*(vertical||!mirrored?at:1-at),lo=Math.max(0,edge-soft),hi=edge+soft;
 return `linear-gradient(to ${vertical?'bottom':'right'}, ${first?'#000':'transparent'} ${lo}px, ${first?'transparent':'#000'} ${hi}px)`;
}
export function organGroup(name){
 if(/^(Left|Right) (ventricle|atrium)$/.test(name))return 'heart';
 if(/lung|Trachea|bronchus/i.test(name))return 'lungs';
 if(/Kidney|Suprarenal|bladder/i.test(name))return 'urinary';
 if(/Thyroid/.test(name))return 'other';
 return 'digestive';
}
export function organAppearance(settings,group){
 const focus=settings.organFocus||'heart';
 return {visible:focus==='all'||focus===group,opacity:focus==='all'&&group==='lungs'?Math.max(0,Math.min(1,settings.lungOpacity??.2)):1};
}
