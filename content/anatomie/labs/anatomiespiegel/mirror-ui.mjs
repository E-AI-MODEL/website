// One rail, with a root menu and mutually exclusive in-rail pages.
// Camera data and camera lifecycle remain in the camera modules.
export function bindTabs(root=document){
 const layout=root.querySelector('.lab-layout'),rail=root.querySelector('.tool-rail');
 const menu=root.getElementById('panel-toggle'),peek=root.getElementById('menu-peek'),stage=root.getElementById('stage');
 const main=root.querySelector('.lab-tabs'),rootMenu=rail.querySelector('.rail-root'),subhead=rail.querySelector('.rail-subhead');
 const title=root.getElementById('rail-title'),back=root.getElementById('rail-back'),dial=root.getElementById('menu-dial');
 const buttons=[...main.querySelectorAll('button[data-tab]')],panes=buttons.map(b=>root.getElementById(b.getAttribute('aria-controls')));
 let active=0,rotation=0;
 function setHidden(hidden){
  layout.dataset.menuHidden=String(hidden);peek.hidden=!hidden;
  menu.setAttribute('aria-expanded',String(!hidden));
  if(hidden){root.getElementById('status-details')?.removeAttribute('open');home(false);}
 }
 function home(focus=true){
  layout.dataset.collapsed='true';rootMenu.hidden=false;subhead.hidden=true;
  panes.forEach(p=>p.hidden=true);buttons.forEach(b=>b.setAttribute('aria-pressed','false'));
  if(focus)buttons[active]?.focus({preventScroll:true});
 }
 function select(i){
  active=i;setHidden(false);layout.dataset.collapsed='false';rootMenu.hidden=true;subhead.hidden=false;
  title.textContent=buttons[i].getAttribute('aria-label')||buttons[i].textContent;
  buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
  panes.forEach((p,j)=>{p.hidden=i!==j;if(i===j){p.scrollTop=0;rail.querySelector('.rail-content').scrollTop=0;}});
  dial.style.setProperty('--dial-angle',rotation+'deg');dial.setAttribute('aria-label','Draai door menu: '+title.textContent);
  root.getElementById('status-details')?.removeAttribute('open');
 }
 buttons.forEach((b,i)=>b.addEventListener('click',()=>select(i)));
 back.addEventListener('click',()=>home());menu.addEventListener('click',()=>setHidden(true));
 peek.addEventListener('click',()=>{setHidden(false);home();});
 stage.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;if(layout.dataset.menuHidden==='true'){setHidden(false);home(false);}else setHidden(true);});
 root.getElementById('stage-stop')?.addEventListener('click',()=>{setHidden(false);home(false);});
 root.getElementById('status-details')?.addEventListener('toggle',e=>{if(e.target.open)setHidden(false);});
 const turn=step=>{rotation+=step*120;buttons[(active+step+buttons.length)%buttons.length].click();};
 let x=null,y=null,moved=false;
 dial.addEventListener('pointerdown',e=>{x=e.clientX;y=e.clientY;moved=false;dial.setPointerCapture?.(e.pointerId);});
 dial.addEventListener('pointermove',e=>{if(x===null)return;const dx=e.clientX-x,dy=e.clientY-y,d=Math.abs(dx)>Math.abs(dy)?dx:dy;if(Math.abs(d)>=24){moved=true;turn(d>0?1:-1);x=e.clientX;y=e.clientY;}});
 dial.addEventListener('pointerup',()=>{x=null;});dial.addEventListener('pointercancel',()=>{x=null;moved=false;});
 dial.addEventListener('click',()=>{if(!moved)turn(1);moved=false;});
 dial.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowUp','ArrowRight','ArrowDown'].includes(e.key)){e.preventDefault();turn(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1);}});
 dial.addEventListener('wheel',e=>{e.preventDefault();if(Math.abs(e.deltaY)>3||Math.abs(e.deltaX)>3)turn((e.deltaY||e.deltaX)>0?1:-1);},{passive:false});
 for(const group of root.querySelectorAll('[data-tab-group]:not(.lab-tabs)')){
  const tabs=[...group.querySelectorAll('button[data-tab]')],pages=tabs.map(b=>root.getElementById(b.getAttribute('aria-controls')));
  const show=i=>tabs.forEach((b,j)=>{b.setAttribute('aria-pressed',String(i===j));pages[j].hidden=i!==j;});
  tabs.forEach((b,i)=>b.addEventListener('click',()=>show(i)));
  show(Math.max(0,tabs.findIndex(b=>b.getAttribute('aria-pressed')==='true')));
 }
 home(false);setHidden(false);
}
export function normalizeCover(points,vw,vh,w,h){
 if(!points||![vw,vh,w,h].every(n=>Number.isFinite(n)&&n>0))return points;
 const scale=Math.max(w/vw,h/vh),sx=vw*scale/w,sy=vh*scale/h;
 return points.map(p=>p&&({...p,x:.5+(p.x-.5)*sx,y:.5+(p.y-.5)*sy,z:p.z*sx}));
}
export function bindLessons({items,activate,root=document}){
 const el=id=>root.getElementById(id);let index=0,expanded=false;
 function draw(){
  const item=items[index];expanded=false;
  el('lesson-count').textContent=(index+1)+' / '+items.length;
  el('lesson-title').textContent=item.title;el('lesson-question').textContent=item.question;
  el('lesson-body').textContent=item.answer;el('lesson-body').hidden=false;el('lesson-question').hidden=true;
  el('lesson-reveal').textContent='Probeer zelf';el('lesson-reveal').setAttribute('aria-expanded','false');
  el('lesson-atlas').href=item.href||'/tools/anatomie/';el('lesson-atlas').textContent='Atlas ↗';
  activate(item);
 }
 el('lesson-reveal').addEventListener('click',()=>{expanded=!expanded;el('lesson-question').hidden=!expanded;el('lesson-reveal').textContent=expanded?'Verberg opdracht':'Probeer zelf';el('lesson-reveal').setAttribute('aria-expanded',String(expanded));});
 el('lesson-next').addEventListener('click',()=>{index=(index+1)%items.length;draw();});
 el('lesson-prev').addEventListener('click',()=>{index=(index+items.length-1)%items.length;draw();});
 el('learn-tab').addEventListener('click',()=>draw());
}
