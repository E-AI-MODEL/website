// One start screen, one dock, one tray. Every visible control is the real form
// control that the anatomy modules read, so there is no second copy of the state.
const RUNNING=['live','demo','frozen'];
export function bindMenu(root=document){
 const $=id=>root.getElementById(id),layout=root.querySelector('.lab-layout'),stage=$('stage'),rail=root.querySelector('.tool-rail');
 const tray=$('tray'),toggle=$('panel-toggle'),tabs=[...rail.querySelectorAll('[data-tab]')],handles=$('fit-handles');
 let mode='idle',active=null,aligning=false,aligner=null,idleTimer=0;
 const pane=name=>$('pane-'+name);

 // Selects stay the source of truth; people get buttons that show every option.
 const segments=[...root.querySelectorAll('select[data-seg]')].map(select=>{
  const group=root.createElement('div');group.className='seg'+(select.hasAttribute('data-wrap')?' wrap':'');group.setAttribute('role','group');group.setAttribute('aria-label',select.getAttribute('aria-label'));
  const paint=()=>{[...group.children].forEach((b,i)=>{const o=select.options[i];b.textContent=o.dataset.short||o.textContent;b.setAttribute('aria-pressed',String(o.selected));b.disabled=select.disabled;});};
  for(const option of select.options){const b=root.createElement('button');b.type='button';b.dataset.value=option.value;b.onclick=()=>{select.value=option.value;select.dispatchEvent(new Event('change',{bubbles:true}));paint();};group.append(b);}
  select.after(group);select.hidden=true;select.addEventListener('change',paint);paint();return paint;
 });
 const ranges=[...rail.querySelectorAll('input[type=range]')];
 const paintRange=input=>{
  const v=Number(input.value),lo=Number(input.min),hi=Number(input.max),out=input.parentElement.querySelector('output');
  input.style.setProperty('--at',(v-lo)/(hi-lo)*100+'%');
  const text=input.dataset.unit==='cm'?(v>0?'+':'')+v.toFixed(1)+' cm':Math.round(v*100)+'%';
  if(out)out.textContent=text;input.setAttribute('aria-valuetext',text);
 };
 function refresh(){ranges.forEach(paintRange);segments.forEach(paint=>paint());}
 // While a slider moves, only that slider stays in front of the picture.
 const focusRow=input=>{tray.classList.toggle('adjusting',!!input);for(const row of tray.querySelectorAll('.live'))row.classList.remove('live');input?.closest('.slide')?.classList.add('live');};
 for(const input of ranges){input.addEventListener('input',()=>paintRange(input));input.addEventListener('pointerdown',()=>focusRow(input));for(const e of ['pointerup','pointercancel','change','blur'])input.addEventListener(e,()=>focusRow(null));}

 function close(focus=false){
  const from=tabs.find(b=>b.dataset.tab===active);
  if(aligning){aligning=false;layout.dataset.aligning='false';points.clear();aligner?.hold(false);handles.hidden=true;}
  active=null;tray.hidden=true;focusRow(null);layout.dataset.tray='';
  for(const b of tabs){b.setAttribute('aria-expanded','false');pane(b.dataset.tab).hidden=true;}
  if(focus&&from&&!from.hidden)from.focus({preventScroll:true});
 }
 function open(name){
  if(active===name){close(true);return;}
  close();setHidden(false);active=name;tray.hidden=false;layout.dataset.tray=name;
  for(const b of tabs){const on=b.dataset.tab===name;b.setAttribute('aria-expanded',String(on));pane(b.dataset.tab).hidden=!on;}
  tray.scrollTop=0;refresh();
  if(name==='fit'){fine(false);aligning=true;layout.dataset.aligning='true';aligner?.hold(true);$('fit-done').focus({preventScroll:true});}
 }
 function setHidden(value){
  if(value)close();
  layout.dataset.menuHidden=String(value);toggle.setAttribute('aria-expanded',String(!value));
  toggle.setAttribute('aria-label',value?'Menu tonen':'Menu verbergen');
  $('dock-bar').inert=value;
 }
 function setMode(next){
  mode=next;layout.dataset.cameraMode=next;close();
  $('start-screen').hidden=next!=='idle';rail.hidden=next==='idle';
  const frozen=next==='frozen';
  for(const b of tabs){b.hidden=b.dataset.tab==='fit'?frozen:b.dataset.tab==='learn'?!frozen:false;b.disabled=next==='loading';}
  $('freeze').hidden=frozen;$('resume').hidden=!frozen;$('stage-stop').hidden=next==='idle';
  if(next!=='idle')setHidden(false);refresh();
 }
 for(const b of tabs)b.onclick=()=>open(b.dataset.tab);
 toggle.onclick=()=>setHidden(layout.dataset.menuHidden!=='true');
 $('resume').onclick=()=>$('start').click();
 $('fit-done').onclick=()=>close(true);
 $('fitreset').addEventListener('click',refresh);
 const fine=on=>{$('fit-more').setAttribute('aria-expanded',String(on));pane('fit').classList.toggle('fine',on);};
 $('fit-more').onclick=()=>fine($('fit-more').getAttribute('aria-expanded')!=='true');

 // ---- Direct manipulation: one finger moves, two fingers also resize. ----
 const points=new Map(),local=e=>{const r=stage.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];};
 const spread=()=>{const p=[...points.values()];return p.length<2?null:{x:(p[0][0]+p[1][0])/2,y:(p[0][1]+p[1][1])/2,d:Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1])};};
 stage.addEventListener('pointerdown',e=>{
  if(!aligning||e.target.closest('button')||points.size>1)return;
  e.preventDefault();try{stage.setPointerCapture(e.pointerId);}catch{}
  if(!points.size)aligner?.pick(...local(e));points.set(e.pointerId,local(e));
 });
 stage.addEventListener('pointermove',e=>{
  if(!aligning||!points.has(e.pointerId))return;
  const before=spread(),old=points.get(e.pointerId),now=local(e);points.set(e.pointerId,now);
  if(before){const after=spread();aligner?.move(after.x-before.x,after.y-before.y);if(before.d>20&&after.d>20)aligner?.zoom(after.d/before.d);}
  else aligner?.move(now[0]-old[0],now[1]-old[1]);
  refresh();
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(type,e=>points.delete(e.pointerId));
 stage.addEventListener('wheel',e=>{if(aligning){e.preventDefault();aligner?.zoom(Math.exp(-e.deltaY*.001));refresh();}},{passive:false});
 for(const b of handles.children){
  let last=null;
  b.addEventListener('pointerdown',e=>{e.preventDefault();b.focus({preventScroll:true});last=local(e);b.setPointerCapture?.(e.pointerId);});
  b.addEventListener('pointermove',e=>{if(!last)return;const now=local(e);aligner?.pull(b.dataset.handle,now[0]-last[0],now[1]-last[1]);last=now;refresh();});
  for(const type of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(type,()=>{last=null;});
  b.addEventListener('keydown',e=>{const d={ArrowUp:-3,ArrowDown:3}[e.key];if(d){e.preventDefault();aligner?.pull(b.dataset.handle,0,d);refresh();}});
 }

 // A tap on the picture is the second way in and out, like a camera app.
 stage.addEventListener('click',e=>{
  if(aligning||!RUNNING.includes(mode)||e.target.closest('button,a,input'))return;
  if(active)close();else setHidden(layout.dataset.menuHidden!=='true');
 });
 root.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||mode==='idle')return;e.preventDefault();
  if(active)close(true);else{setHidden(layout.dataset.menuHidden!=='true');toggle.focus({preventScroll:true});}
 });
 // Desktop only: step back when nothing is being used.
 function wake(){
  layout.dataset.railDim='false';clearTimeout(idleTimer);
  if(matchMedia('(hover:hover) and (pointer:fine)').matches)idleTimer=setTimeout(()=>{if(['live','demo'].includes(mode)&&!active&&!rail.matches(':hover')&&!rail.querySelector(':focus-visible'))layout.dataset.railDim='true';},3500);
 }
 for(const type of ['pointermove','pointerdown','keydown'])layout.addEventListener(type,wake,{passive:true});

 layout.classList.add('menu-ready');setMode('idle');
 return {
  setMode,refresh,open,
  setAligner(value){aligner=value;},
  showInfo(){if(active!=='learn')open('learn');},
  setHint(text){$('fit-hint').textContent=text;},
  // Handles follow the projected bone; null hides them.
  setHandles(at){
   const show=aligning&&!!at;handles.hidden=!show;if(!show)return;
   for(const b of handles.children){const p=at[b.dataset.handle];b.hidden=!p;if(p)b.style.transform=`translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px) translate(-50%,-50%)`;}
  },
  isAligning:()=>aligning,
 };
}
export function normalizeCover(points,vw,vh,w,h){
 if(!points||![vw,vh,w,h].every(n=>Number.isFinite(n)&&n>0))return points;
 const scale=Math.max(w/vw,h/vh),sx=vw*scale/w,sy=vh*scale/h;
 return points.map(p=>p&&({...p,x:.5+(p.x-.5)*sx,y:.5+(p.y-.5)*sy,z:p.z*sx}));
}
// Information describes the selected reference anatomy. It never writes to the model.
export function showSelectionInfo({title,body,href='/tools/anatomie/'},root=document){
 root.getElementById('lesson-title').textContent=title;
 root.getElementById('lesson-body').textContent=body;
 const link=root.getElementById('lesson-atlas');link.href=href;link.textContent='Bekijk in de 3D-atlas';
}

// Pixel-space robust affine scale/translation; preserve rotation and cap
// anisotropy to avoid reshaping the generic anatomy to a noisy landmark.
export function fitFaceProjection(pairs,w,h){
 if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0)return null;
 const points=pairs.filter(({p,q})=>[...p,...q].every(Number.isFinite));
 if(points.length<5)return null;
 const weight=({id,w})=>w??([33,263,133,362,168,1,2].includes(id)?2:[61,291,152].includes(id)?.65:1);
 let weights=points.map(weight),result;
 for(let pass=0;pass<3;pass++){
  let sw=0,px=0,py=0,qx=0,qy=0;
  points.forEach(({p,q},i)=>{const a=weights[i];sw+=a;px+=a*p[0];py+=a*p[1];qx+=a*q[0];qy+=a*q[1];});
  if(sw<=0)return null;px/=sw;py/=sw;qx/=sw;qy/=sw;
  let xx=0,yy=0,nx=0,ny=0;
  points.forEach(({p,q},i)=>{const a=weights[i],x=p[0]-px,y=p[1]-py;xx+=a*x*x;yy+=a*y*y;nx+=a*x*(q[0]-qx);ny+=a*y*(q[1]-qy);});
  if(xx+yy<1e-4)return null;
  const bound=(x,min,max)=>Math.min(max,Math.max(min,x));
  const common=bound((nx+ny)/(xx+yy),.6,1.6);
  const sx=bound((nx+common*xx*.25)/Math.max(xx*1.25,1e-9),common*.83,common*1.2);
  const sy=bound((ny+common*yy*.25)/Math.max(yy*1.25,1e-9),common*.83,common*1.2);
  const dx=qx-sx*px,dy=qy-sy*py;
  result={sx,sy,tx:2*dx/w+sx-1,ty:1-sy-2*dy/h};
  const residuals=points.map(({p,q})=>Math.hypot(sx*p[0]+dx-q[0],sy*p[1]+dy-q[1]));
  const med=[...residuals].sort((a,b)=>a-b)[Math.floor(residuals.length/2)],limit=Math.max(4,med*2.5);
  weights=points.map((a,i)=>weight(a)*Math.min(1,limit/Math.max(residuals[i],1e-9)));
 }
 return Object.values(result).every(Number.isFinite)?result:null;
}

