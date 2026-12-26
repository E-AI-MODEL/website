// One persistent rail, one adjacent contextual wheel. The original form controls
// remain the sole source of truth for the anatomy/camera modules.
const ICONS={
 side:'<path d="M4 12h16M8 8l-4 4 4 4m8-8 4 4-4 4"/>',
 body:'<circle cx="12" cy="5" r="2.5"/><path d="M12 8v7m-7-5 7-2 7 2m-7 5-4 6m4-6 4 6"/>',
 layers:'<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',
 view:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
 dial:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 7v5m0-9v2m0 14v2M3 12h2m14 0h2"/>',
 bone:'<path d="M7 6a2.5 2.5 0 1 0-3 3l11 11a2.5 2.5 0 1 0 3-3L7 6Z"/>',
 brain:'<path d="M12 20V4m0 2C7 1 3 5 5 9c-4 3-2 8 2 8 0 4 5 4 5 1m0-12c5-5 9-1 7 3 4 3 2 8-2 8 0 4-5 4-5 1"/>',
 muscle:'<path d="M3 17 7 7l4-3 3 6 6 3-3 6-8 2Z"/>',
 vessel:'<path d="M12 21V10L5 3m7 7 7-7m-7 13 7-5"/>',
 nerve:'<circle cx="12" cy="12" r="3"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5M5 5l4 4m6 6 4 4M19 5l-4 4m-6 6-4 4"/>',
 hand:'<path d="M5 13V8a1.5 1.5 0 0 1 3 0v4-8a1.5 1.5 0 0 1 3 0v7-8a1.5 1.5 0 0 1 3 0v9-6a1.5 1.5 0 0 1 3 0v8l2-2c2-1 3 1 2 3l-5 6H9Z"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v1"/>',
 more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
 select:'<path d="M4 5h16M4 12h16M4 19h16"/><circle cx="8" cy="5" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="9" cy="19" r="2"/>',
 reset:'<path d="M4 9a9 9 0 1 1 1 9M4 3v6h6"/>',
 camera:'<rect x="3" y="6" width="18" height="14" rx="3"/><path d="m8 6 2-3h4l2 3"/><circle cx="12" cy="13" r="4"/>',
};
const svg=(name)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]||ICONS.select}</svg>`;
export function wheelPositions(count,cx,cy,width,height){
 const r=124,size=54;
 // Very short viewports cannot fit a half-circle with six 54px targets.
 // Use a compact 3-column group left of the rail without shrinking targets.
 if(height<300&&count>1){
  const cols=Math.min(3,count),rows=Math.ceil(count/cols),gap=58;
  const startX=Math.max(31,Math.min(width-31-(cols-1)*gap,cx-31-(cols-1)*gap));
  const startY=Math.max(31,Math.min(height-31-(rows-1)*gap,cy-(rows-1)*gap/2));
  return Array.from({length:count},(_,i)=>({x:startX+i%cols*gap,y:startY+Math.floor(i/cols)*gap}));
 }
 const centerY=Math.min(Math.max(cy,Math.min(height/2,r+size/2+8)),Math.max(height/2,height-r-size/2-8));
 return Array.from({length:count},(_,i)=>{const sweep=Math.min(138,(count-1)*38+38),a=(count===1?180:180-sweep/2+i*sweep/(count-1))*Math.PI/180;
  const x=Math.max(size/2+4,Math.min(width-size/2-4,cx-13+r*Math.cos(a)));
  const y=Math.max(size/2+4,Math.min(height-size/2-4,centerY+r*Math.sin(a)));
  return {x,y};
 });
}
export function bindTabs(root=document){
 const $=id=>root.getElementById(id),layout=root.querySelector('.lab-layout'),rail=root.querySelector('.tool-rail'),stage=$('stage'),main=root.querySelector('.lab-tabs');
 const content=rail.querySelector('.rail-content'),originalNav=rail.querySelector('.lab-nav'),learn=$('learn-tab'),learnPane=$('pane-learn'),dial=$('menu-dial'),toggle=$('panel-toggle'),peek=$('menu-peek');
 const layers=main.querySelector('[data-tab="layers"]'),view=main.querySelector('[data-tab="settings"]');
 const isArm=!!$('skeletal');let active=null,anchor=null,choices=[],precision=null;
 const make=(tag='button')=>root.createElement(tag);
 const button=(label,icon)=>{const b=make();b.type='button';b.innerHTML=svg(icon)+'<span></span>';b.querySelector('span').textContent=label;b.setAttribute('aria-label',label);return b;};
 const body=button('Lichaam','body');body.id='glass-body';body.className='glass-primary';main.prepend(body);
 const prepare=(b,label,icon)=>{b.innerHTML=svg(icon)+'<span class="tab-text"></span>';b.querySelector('span').textContent=label;b.setAttribute('aria-label',label);b.classList.add('glass-primary');};
 prepare(layers,'Lagen','layers');prepare(view,'Beeld','view');prepare(dial,'Afstellen','dial');main.insertBefore(dial,learn);
 prepare(learn,'Info','info');learn.setAttribute('aria-label','Naam en functie');main.append(body,layers,view,dial,learn);
 for(const b of [toggle,peek]){b.replaceChildren();const img=make('img');img.src='/assets/eai-logo.svg';img.alt='';b.append(img);b.setAttribute('aria-label',b===toggle?'Menu sluiten':'Menu openen');}
 const wheel=make('div');wheel.className='glass-wheel';wheel.hidden=true;wheel.setAttribute('role','group');rail.append(wheel);
 const primary=[body,layers,view,dial,learn],technical=$('data'),technicalParent=technical?.parentElement;
 for(const legacy of [originalNav,content,rail.querySelector('.rail-subhead'),$('side')])if(legacy){legacy.hidden=true;legacy.setAttribute('inert','');}
 for(const [id,label] of [['start','Camera'],['demo','Demo'],['freeze','Freeze'],['stage-stop','Stop']]){const b=$(id),t=make('span');t.textContent=label;b?.append(t);}
 const hidden=(x)=>layout.dataset.menuHidden==='true';
 const action=(key,label,icon,run,state=()=>false,disabled=()=>false)=>({key,label,icon,run,state,disabled});
 const cb=(id,label,icon='select')=>action(id,label,icon,()=>$(id).click(),()=>$(id).checked,()=>$(id).disabled);
 const source=(selector,label,icon)=>action(selector,label,icon,()=>{root.querySelector(selector)?.click();close();},()=>root.querySelector(selector)?.getAttribute('aria-pressed')==='true'||root.querySelector(selector)?.classList.contains('on'),()=>!root.querySelector(selector)||root.querySelector(selector).disabled);
 function selectValues(id,title){
  const input=$(id);if(!input||input.disabled)return;
  show(title,[...input.options].map(opt=>action(id+':'+opt.value,opt.textContent.trim(),'select',()=>{input.value=opt.value;input.dispatchEvent(new Event('change',{bubbles:true}));close();},()=>input.value===opt.value,()=>opt.disabled)));
 }
 const selectOption=(id,label,icon='select')=>action(id,label,icon,()=>selectValues(id,label),()=>false,()=>!$(id)||$(id).disabled||(id==='camera'&&layout.dataset.cameraMode!=='idle'));
 const range=(id,label,def,percent=false)=>action(id,label,'dial',()=>showPrecision(id,label,def,percent));
 const group=(key,label,items)=>action(key,label,'more',()=>show(label,items()));
 function setHidden(value,focus=true){
  layout.dataset.menuHidden=String(value);peek.hidden=!value;toggle.hidden=value;toggle.setAttribute('aria-expanded',String(!value));
  if(value){close(false);if(focus)peek.focus({preventScroll:true});}else if(focus)body.focus({preventScroll:true});
 }
 function close(focus=false){
  if(learnPane.parentElement!==content)content.append(learnPane);if(technical&&technicalParent&&technical.parentElement!==technicalParent)technicalParent.append(technical);
  learnPane.hidden=true;wheel.replaceChildren();wheel.hidden=true;layout.dataset.collapsed='true';precision=null;choices=[];
  for(const b of primary){b.setAttribute('aria-pressed','false');}
  const a=anchor;active=null;anchor=null;if(focus&&a&&!a.hidden)a.focus({preventScroll:true});
 }
 function position(){
  if(wheel.hidden||!anchor)return;const railBox=rail.getBoundingClientRect(),ar=anchor.getBoundingClientRect(),cx=ar.left+ar.width/2,cy=ar.top+ar.height/2;
  if(precision||active==='info'||active==='frozen'){
   const elem=wheel.firstElementChild;if(!elem)return;
   const box=elem.getBoundingClientRect(),w=box.width,h=box.height;
   elem.style.setProperty('left',Math.max(8,railBox.left-w-12)-railBox.left+'px','important');
   elem.style.setProperty('top',Math.max(8,Math.min(innerHeight-h-8,cy-h/2))-railBox.top+'px','important');return;
  }
  const pos=wheelPositions(choices.length,railBox.width>85?railBox.left-10:cx,cy,innerWidth,innerHeight);
  [...wheel.children].forEach((b,i)=>{b.style.left=pos[i].x-railBox.left-27+'px';b.style.top=pos[i].y-railBox.top-27+'px';});
 }
 function refresh(){[...wheel.querySelectorAll('[data-wheel-key]')].forEach((b,i)=>{const a=choices[i];if(!a)return;b.disabled=!!a.disabled();b.setAttribute('aria-pressed',String(!!a.state()));});}
 content.addEventListener('change',()=>refresh());
 function show(title,items){
  // At most six round choices; secondary pages explicitly replace the wheel.
  precision=null;choices=items;wheel.hidden=false;wheel.replaceChildren();wheel.setAttribute('aria-label',title);layout.dataset.collapsed='false';
  const shortLabels={'Alle gekozen lagen':'Alles','Opperarmbeen':'Opperarm','Alleen linkerhelft':'Links','Alleen rechterhelft':'Rechts','Alleen bovenkant':'Boven','Alleen onderkant':'Onder','Volledig hoofd':'Geheel','Verkenlens (volgt je vingertop)':'Lens','Arm + hand':'Arm/hand','Bloedvaten':'Vaten','Naam en functie':'Info','Helderheid anatomie':'Helderheid','Achterzijde':'Achter','Selfiecamera':'Selfie'};
  items.forEach(item=>{const b=button(item.label,item.icon);b.querySelector('span').textContent=shortLabels[item.label]||item.label;b.className='glass-choice';b.dataset.wheelKey=item.key;b.setAttribute('aria-pressed',String(!!item.state()));b.disabled=!!item.disabled();b.addEventListener('click',()=>{item.run();refresh();position();});wheel.append(b);});
  position();refresh();
 }
 function open(key,b,items){
  if(active===key){close(true);return;}close();layout.dataset.menuHidden='false';peek.hidden=true;toggle.hidden=false;anchor=b;active=key;b.setAttribute('aria-pressed','true');show(b.getAttribute('aria-label'),items());
 }
 function showPrecision(id,label,def,percent){
  const input=$(id);if(!input||input.disabled)return;precision=id;wheel.hidden=false;wheel.replaceChildren();
  const panel=make('div');panel.className='glass-precision';panel.dataset.adjust=id;
  const labelEl=make('span');labelEl.className='glass-value-label';labelEl.textContent=label;
  const value=make();value.type='button';value.className='glass-value';value.setAttribute('role','slider');value.setAttribute('aria-label',label);
  const dec=make();dec.type='button';dec.className='glass-round';dec.textContent='−';dec.setAttribute('aria-label',label+' verlagen');
  const inc=make();inc.type='button';inc.className='glass-round';inc.textContent='+';inc.setAttribute('aria-label',label+' verhogen');
  const reset=make();reset.type='button';reset.className='glass-reset';reset.textContent='Reset';
  const update=()=>{value.textContent=percent?Math.round(Number(input.value)*100)+'%':Number(input.value).toFixed(1);value.setAttribute('aria-valuemin',input.min);value.setAttribute('aria-valuemax',input.max);value.setAttribute('aria-valuenow',input.value);value.setAttribute('aria-valuetext',value.textContent);};
  const notify=()=>{input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));update();};
  const step=n=>{if(n>0)input.stepUp(n);else input.stepDown(-n);notify();};
  dec.onclick=()=>step(-1);inc.onclick=()=>step(1);reset.onclick=()=>{input.value=String(def);notify();};
  value.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();step(['ArrowUp','ArrowRight'].includes(e.key)?1:-1);}if(e.key==='Home'){input.value=input.min;notify();}if(e.key==='End'){input.value=input.max;notify();}});
  let last=null;
  value.addEventListener('pointerdown',e=>{last={x:e.clientX,y:e.clientY};value.setPointerCapture?.(e.pointerId);});
  value.addEventListener('pointermove',e=>{if(!last)return;const dx=e.clientX-last.x,dy=last.y-e.clientY,d=Math.abs(dx)>Math.abs(dy)?dx:dy;if(Math.abs(d)>=7){step(Math.trunc(d/7));last={x:e.clientX,y:e.clientY};}});
  const clear=()=>{last=null;};value.addEventListener('pointerup',clear);value.addEventListener('pointercancel',clear);value.addEventListener('lostpointercapture',clear);
  value.addEventListener('wheel',e=>{e.preventDefault();if(e.deltaY)step(e.deltaY<0?1:-1);},{passive:false});
  panel.append(labelEl,dec,value,inc,reset);wheel.append(panel);update();position();value.focus({preventScroll:true});
 }
 const bodyItems=()=>{
  const parts=[...originalNav.children].map((node,i)=>action('body-'+i,i===0?'Hoofd':'Arm + hand',i===0?'body':'bone',()=>{if(node.tagName==='A')node.click();else close();},()=>node.getAttribute('aria-current')==='page'));
  // Anatomical side belongs to the selected body part, not image/camera settings.
  if(isArm)for(const [value,name] of [['l','Links'],['r','Rechts']])parts.push(action('side:'+value,name,'side',()=>{
   const side=$('side');side.value=value;side.dispatchEvent(new Event('change',{bubbles:true}));refresh();
  },()=>$('side').value===value,()=>layout.dataset.cameraMode==='frozen'));
  return parts;
 };
 const headLayers=()=>[cb('L_skull','Schedel','bone'),cb('L_brain','Hersenen','brain'),cb('L_muscles','Spieren','muscle'),cb('L_eyes','Ogen','view'),cb('L_hands','Handbotten','hand'),group('layers-more','Meer',()=>[cb('L_outline','Contour','body'),cb('labels','Namen','info'),group('presets','Presets',()=>[...root.querySelectorAll('[data-preset]')].map(b=>source('[data-preset="'+b.dataset.preset+'"]',b.textContent,'layers')))])];
 const armLayers=()=>[cb('skeletal','Botten','bone'),cb('muscular','Spieren','muscle'),cb('cardiovascular','Bloedvaten','vessel'),cb('nervous','Zenuwen','nerve'),selectOption('structure','Bot kiezen','bone')];
 function showTechnical(){const c=$('showdata');if(c.checked){c.click();close();return;}c.click();active='info';wheel.replaceChildren();const p=make('div');p.className='glass-info-text';const h=make('h2');h.textContent='Trackinggegevens';p.append(h,technical);wheel.append(p);position();}
 function showInfo(){
  active='info';wheel.replaceChildren();const p=make('div');p.className='glass-info-text';const h=make('h2');h.textContent='Over het model';const t=make('p');t.textContent='Algemeen anatomisch referentiemodel. Geen medische scan of meting. Camerabeelden blijven op dit toestel.';
  const a=make('a');a.href='./NOTICE.md';a.textContent='Bronnen en licenties ↗';p.append(h,t,a);wheel.append(p);position();
 }
 const infoItem=()=>action('about','Over model','info',showInfo);
 const headView=()=>[source('[data-style="xray"]','Röntgen','view'),source('[data-style="solid"]','Dekkend','view'),range('opacity','Doorzichtigheid',.7,true),range('real','Camera',1,true),selectOption('reveal','Uitsnede','view'),group('view-more','Meer',()=>[range('feather','Zachte rand',.45,true),range('bright','Helderheid',.85,true),range('cut','Doorsnede',.5,true),action('showdata','Gegevens','info',showTechnical,()=>!!$('showdata')?.checked),infoItem()])];
 const armView=()=>[selectOption('camera','Camera','camera'),range('opacity','Doorzichtigheid',.8,true),infoItem()];
 const fitItems=()=>[range('fs','Schaal',1,true),range('fw','Breedte',1,true),range('fh','Hoogte',1,true),range('fd','Diepte',1,true),group('position','Positie',()=>[range('fx','Links/rechts',0),range('fy','Omhoog/omlaag',0),range('fz','Voor/achter',0)]),action('fit-reset','Reset','reset',()=>{$('fitreset').click();close();})];
 function openFrozen(){
  close();layout.dataset.menuHidden='false';peek.hidden=true;toggle.hidden=false;anchor=$('start');active='frozen';learn.setAttribute('aria-pressed','true');wheel.hidden=false;layout.dataset.collapsed='false';
  learnPane.hidden=false;wheel.append(learnPane);position();
 }
 body.onclick=()=>open('body',body,bodyItems);layers.onclick=()=>open('layers',layers,isArm?armLayers:headLayers);view.onclick=()=>open('view',view,isArm?armView:headView);dial.onclick=()=>open('fit',dial,fitItems);if(isArm){dial.disabled=true;dial.title='Arm en hand worden automatisch uitgelijnd';dial.setAttribute('aria-label','Afstellen: automatische uitlijning');}learn.onclick=()=>active==='frozen'?close(true):openFrozen();
 toggle.onclick=()=>setHidden(true);peek.onclick=()=>setHidden(false);
 stage.addEventListener('pointerdown',e=>{if(e.target.closest('button,a,input'))return;if(!wheel.hidden)close();else if(!hidden())setHidden(true);});
 root.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!wheel.hidden){close(true);e.preventDefault();}else if(!hidden()){setHidden(true);e.preventDefault();}}});
 $('stage-stop')?.addEventListener('click',()=>{close();setHidden(false);});
 $('status-details')?.addEventListener('toggle',e=>{if(e.target.open&&e.target.dataset.state==='bad'&&hidden())setHidden(false,false);});
 $('start')?.addEventListener('click',()=>close());
 $('demo')?.addEventListener('click',()=>close());
 let idleTimer;
 function wakeRail(){
  layout.dataset.railDim='false';clearTimeout(idleTimer);
  if(matchMedia('(hover:hover) and (pointer:fine)').matches)idleTimer=setTimeout(()=>{
   if(['live','demo'].includes(layout.dataset.cameraMode)&&wheel.hidden&&!rail.matches(':hover')&&!rail.querySelector(':focus-visible'))layout.dataset.railDim='true';
  },2500);
 }
 layout.addEventListener('pointermove',wakeRail,{passive:true});
 layout.addEventListener('pointerdown',wakeRail,{passive:true});
 rail.addEventListener('focusin',wakeRail);rail.addEventListener('focusout',wakeRail);rail.addEventListener('pointerleave',wakeRail);
 new MutationObserver(wakeRail).observe(layout,{attributes:true,attributeFilter:['data-camera-mode','data-collapsed']});
 window.addEventListener('resize',position);
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(position).observe(rail);
 function showFrozenInfo(show){learn.hidden=!show;const text=$('start')?.querySelector('span');if(text)text.textContent=show?'Verder':'Camera';if(show)openFrozen();else if(active==='frozen')close();}
 close();layout.classList.add('glass-rail');layout.dataset.cameraMode='idle';layout.dataset.menuHidden='false';peek.hidden=true;toggle.hidden=false;
 return {showFrozenInfo};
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
 const link=root.getElementById('lesson-atlas');link.href=href;link.textContent='Atlas ↗';
}

// Pixel-space robust affine scale/translation; preserve rotation and cap
// anisotropy to avoid reshaping the generic anatomy to a noisy landmark.
export function fitFaceProjection(pairs,w,h){
 if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0)return null;
 const points=pairs.filter(({p,q})=>[...p,...q].every(Number.isFinite));
 if(points.length<5)return null;
 const weight=id=>[33,263,133,362,168,1,2].includes(id)?2:[61,291,152].includes(id)?.65:1;
 let weights=points.map(a=>weight(a.id)),result;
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
  weights=points.map((a,i)=>weight(a.id)*Math.min(1,limit/Math.max(residuals[i],1e-9)));
 }
 return Object.values(result).every(Number.isFinite)?result:null;
}

