// Fixed-stage learning controls. No camera data or storage in this module.
export function bindTabs(root=document){
 const layout=root.querySelector('.lab-layout'),toggle=root.getElementById('panel-toggle');
 const peek=root.getElementById('menu-peek'),stage=root.getElementById('stage');let timer;
 const hideMenu=()=>{if(layout.dataset.collapsed!=='true')return;layout.dataset.menuHidden='true';if(peek)peek.hidden=false;};
 const showMenu=()=>{clearTimeout(timer);layout.dataset.menuHidden='false';if(peek)peek.hidden=true;if(layout.dataset.collapsed==='true')timer=setTimeout(hideMenu,3200);};
 const collapse=closed=>{if(!layout||!toggle)return;layout.dataset.collapsed=String(closed);toggle.setAttribute('aria-expanded',String(!closed));toggle.setAttribute('aria-label',closed?'Bediening uitklappen':'Bediening inklappen');toggle.title=closed?'Menu tonen':'Vol beeld';showMenu();};
 peek?.addEventListener('click',()=>collapse(false));
 stage?.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;if(layout.dataset.menuHidden==='true')collapse(false);else if(layout.dataset.collapsed!=='true')collapse(true);});
 root.querySelector('.lab-tabs')?.addEventListener('pointerdown',showMenu);
 root.querySelector('.lab-tabs')?.addEventListener('focusin',showMenu);

 toggle?.addEventListener('click',()=>collapse(layout.dataset.collapsed!=='true'));

 for(const group of root.querySelectorAll('[data-tab-group]')){
  const buttons=[...group.querySelectorAll('button[data-tab]')];
  const panes=buttons.map(b=>root.getElementById(b.getAttribute('aria-controls')));
  const dial=group.querySelector('.menu-dial');let active=0,rotation=0;
  const select=i=>{active=i;buttons.forEach((b,j)=>{b.setAttribute('aria-pressed',String(i===j));if(panes[j]){panes[j].hidden=i!==j;if(i===j)panes[j].scrollTop=0;}});if(dial){dial.style.setProperty('--dial-angle',rotation+'deg');dial.setAttribute('aria-label','Draai door menu: '+(buttons[i].getAttribute('aria-label')||buttons[i].textContent));}};
  if(dial){
   const turn=step=>{rotation+=step*120;buttons[(active+step+buttons.length)%buttons.length].click();};
   let x=null,y=null,moved=false;
   dial.addEventListener('pointerdown',e=>{x=e.clientX;y=e.clientY;moved=false;dial.setPointerCapture?.(e.pointerId);});
   dial.addEventListener('pointermove',e=>{if(x===null)return;const dx=e.clientX-x,dy=e.clientY-y,d=Math.abs(dx)>Math.abs(dy)?dx:dy;if(Math.abs(d)>=24){moved=true;turn(d>0?1:-1);x=e.clientX;y=e.clientY;}});
   dial.addEventListener('pointerup',()=>{x=null;});dial.addEventListener('pointercancel',()=>{x=null;moved=false;});
   dial.addEventListener('click',()=>{if(!moved)turn(1);moved=false;});
   dial.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowUp','ArrowRight','ArrowDown'].includes(e.key)){e.preventDefault();turn(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1);}});
   dial.addEventListener('wheel',e=>{e.preventDefault();if(Math.abs(e.deltaY)>3||Math.abs(e.deltaX)>3)turn((e.deltaY||e.deltaX)>0?1:-1);},{passive:false});
  }
  buttons.forEach((b,i)=>b.addEventListener('click',()=>{const main=group.classList.contains('lab-tabs'),close=main&&active===i&&layout.dataset.collapsed!=='true';select(i);if(main){root.getElementById('status-details')?.removeAttribute('open');collapse(close);}}));
  select(Math.max(0,buttons.findIndex(b=>b.getAttribute('aria-pressed')==='true')));
 }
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
