(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const player = createWrappedPlayer();
  const labels = {cover:'Opening',number:'Groot cijfer',ranking:'Ranglijst',strip:'Filmrol',photo:'Fotomoment',quote:'Quote',metrics:'Cijfertegels',timeline:'Tijdlijn'};
  const palette = {citrus:'#def579',violet:'#d8b8ff',coral:'#ffa48a',ink:'#A8C5FF',petrol:'#91E1CC',gold:'#F1CD88'};
  const looks = {classic:'Klassiek',year:'Jaaroverzicht',event:'Evenement',project:'Projectresultaten'};
  const transitions = {preset:'Volgens sjabloon',glide:'Zijwaarts',fade:'Vervagen',lift:'Omhoog',wipe:'Gordijn',none:'Geen overgang'};
  const motions = {rise:'Omhoog',snap:'Kort en krachtig',focus:'Uitlichten',steps:'Stap voor stap',none:'Geen beweging'};
  const scene = (kind,kicker,title,body='',value='',items=[],seconds=6) => ({kind,kicker,title,body,value,items,seconds,image:''});
  const cue = (transition,motion,s,transitionSeconds=.52) => ({...s,transition,motion,transitionSeconds});
  const templates = [
    {title:'Jaaroverzicht', description:'Laat cijfers oplopen. Voeg een top drie en een foto toe.', theme:'ink', look:'year', transition:'preset', scenes:[
      cue('glide','snap',scene('cover','Muziekvereniging De Kade','Het jaar dat de zaal vol zat','','2026')),
      cue('lift','snap',scene('number','Van repetitielokaal naar podium','Optredens dit jaar','','12')),
      cue('wipe','steps',scene('metrics','Dit jaar','Van repetitie tot toegift','','',['38 | Repetities','7 | Eerste optredens','4 | Volle zalen'],7)),
      cue('glide','steps',scene('ranking','Publieksfavorieten','De drie meest aangevraagde nummers','','',['September','Dancing in the Moonlight','Lovely Day'])),
      cue('fade','focus',scene('photo','Zaterdagavond','De laatste toegift')),
      cue('lift','snap',scene('quote','Tot volgend jaar','Bedankt voor het meezingen.'))]},
    {title:'Een evenement', description:'Open met een titelkaart, geef foto’s de ruimte en eindig met een filmrol.', theme:'petrol', look:'event', transition:'preset', scenes:[
      cue('fade','focus',scene('cover','Zomeravond aan de Kade','De vrijdag waarop de kade danste','Vrijdag 18 september · De Kade'),.75),
      cue('fade','focus',scene('photo','De afsluiter','Het laatste nummer werd een toegift'),.75),
      cue('lift','snap',scene('number','','Bezoekers op vrijdagavond','','240')),
      cue('wipe','steps',scene('strip','Achter de schermen','Dank voor alle hulp','','',['De opbouwploeg','Het programmateam','De vrijwilligers','De artiesten'],10),.65),
      cue('fade','focus',scene('quote','Zomeravond aan de Kade','Volgend jaar weer?','Bedankt dat je erbij was.'),.85)]},
    {title:'Projectresultaten', description:'Laat mijlpalen na elkaar verschijnen en zet de resultaten naast elkaar.', theme:'gold', look:'project', transition:'preset', scenes:[
      cue('wipe','steps',scene('cover','Repaircafé De Brug','Een tweede ronde voor kapotte spullen','Een werktafel, zes vrijwilligers en een zaterdag.','01')),
      cue('wipe','steps',scene('timeline','Van plan naar praktijk','Drie zaterdagen in het buurthuis','','',['7 februari | Eerste werktafel','14 februari | Tweede ploeg erbij','21 februari | Ook fietsen repareren'],8),.64),
      cue('glide','steps',scene('metrics','Sinds de opening','Wat het repaircafé opleverde','','',['48 | Apparaten gerepareerd','6 | Vrijwilligers','3 | Open zaterdagen'],7)),
      cue('fade','focus',scene('photo','De eerste zaterdag','De rij begon buiten')),
      cue('wipe','steps',scene('quote','Volgende maand','Er komt een tweede werktafel.'))]}
  ];
  const imagePattern = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
  const audioPattern = /^data:audio\/(?:mpeg|mp4|wav|x-wav|ogg|webm|aac);base64,[A-Za-z0-9+/]+={0,2}$/;
  const text = (value, limit) => typeof value === 'string' ? value.trim().slice(0,limit) : '';
  const own = (map, key) => typeof key === 'string' && Object.hasOwn(map,key);
  const maxItems = kind => ({ranking:5,strip:28,metrics:4,timeline:4}[kind]||0);
  const itemLength = kind => ['timeline','metrics'].includes(kind)?84:60;
  const clone = obj => JSON.parse(JSON.stringify(obj));
  const LIMIT = 18 * 1024 * 1024;
  // Embed the same stylesheet revision in exported HTML that the editor uses.
  const HTML_CSS = document.querySelector('link[rel="stylesheet"][href^="player.css"]').href;
  let project, active = 0, dirty = false, preview, statusTimer;
  let mediaVersion = new Map(), pendingDownload = false;
  function notice(msg) { $('status').textContent=msg; clearTimeout(statusTimer); if (msg) statusTimer=setTimeout(()=>{$('status').textContent='';},7000); }
  function clean(raw) {
    if (!raw || raw.format !== 'byowrapped-1' || !Array.isArray(raw.scenes) || !raw.scenes.length || raw.scenes.length > 30) throw Error('Dit is geen BYO Wrapped-project met 1 tot 30 scènes.');
    function asset(value,pattern,max) {
      if (!value) return '';
      if (typeof value !== 'string' || value.length > max || !pattern.test(value)) throw Error('Dit project bevat een te groot of onbekend mediabestand.');
      return value;
    }
    const p = {
      format:'byowrapped-1', title:text(raw.title,70)||'Mijn Wrapped',
      theme:own(palette,raw.theme)?raw.theme:'citrus',
      accent:typeof raw.accent==='string' && /^#[\da-f]{6}$/i.test(raw.accent)?raw.accent:'',
      transition:own(transitions,raw.transition)?raw.transition:'glide',
      look:own(looks,raw.look)?raw.look:'classic',
      animate:raw.animate!==false&&!(raw.animate==null&&raw.transition==='none'),
      logo:asset(raw.logo,imagePattern,2800000), music:asset(raw.music,audioPattern,11200000),
      scenes:raw.scenes.map(s => {
        if (!s || !own(labels,s.kind)) throw Error('Dit project bevat een onbekende scène.');
        return {...scene(s.kind,text(s.kicker,42),text(s.title,70),text(s.body,160),text(s.value,12),
          Array.isArray(s.items) ? s.items.slice(0,maxItems(s.kind)).map(i=>text(i,itemLength(s.kind))).filter(Boolean) : [],
          typeof s.seconds==='number' && Number.isFinite(s.seconds) ? Math.round(Math.max(2,Math.min(60,s.seconds))) : 6),
          image:asset(s.image,imagePattern,2800000),
          transition:own(transitions,s.transition)&&s.transition!=='preset'?s.transition:'glide',
          motion:own(motions,s.motion)?s.motion:'rise',
          transitionSeconds:typeof s.transitionSeconds==='number'&&Number.isFinite(s.transitionSeconds)?Math.min(1.5,Math.max(.15,s.transitionSeconds)):.52};
      })
    };
    if (JSON.stringify(p).length > LIMIT) throw Error('Je project is groter dan 18 MB. Verklein een foto of kies een korter muziekbestand.');
    return p;
  }
  function node(tag, val) { const n=document.createElement(tag); if (val!=null) n.textContent=val; return n; }
  function option(select,value,title) { const o=node('option',title); o.value=value;select.append(o); }
  for(const [kind,name] of Object.entries(labels)){option($('kind'),kind,name);option($('add-kind'),kind,name);}
  $('add-kind').value='number';
  for(const [id,title] of [['ink','Inktblauw'],['petrol','Donker petrol'],['gold','Grafiet met goud']]) option($('theme'),id,title);
  const positionRow = $('remove').parentElement;
  const duplicate=node('button','Dupliceer scène');duplicate.type='button';
  positionRow.insertBefore(duplicate,$('remove'));
  const lookLabel=node('label','Vormgeving'),lookSelect=node('select');
  for(const [id,title] of Object.entries(looks)) option(lookSelect,id,title);
  lookLabel.append(lookSelect);$('theme').parentElement.before(lookLabel);
  const ts=$('transition');
  ts.replaceChildren();
  for(const [id,title] of Object.entries(transitions)) option(ts,id,title);
  ts.setAttribute('aria-label','Overgangen voor de hele presentatie');
  const animateLabel=node('label','Animaties aan'),animateCheck=node('input');animateCheck.type='checkbox';
  animateLabel.className='check-label';animateLabel.prepend(animateCheck);ts.parentElement.after(animateLabel);
  let lastFocus;
  function start(next) {
    project=clean(next); dirty=false; active=0; mediaVersion = new Map();
    $('welcome').hidden=true;$('studio').hidden=false;draw();window.scrollTo(0,0);
    $('studio-title').setAttribute('tabindex','-1');$('studio-title').focus({preventScroll:true});
  }
  for(const t of templates){
    const button=node('button');button.type='button';button.className='template';
    const stage=node('span');stage.style.display='block';stage.dataset.still='true';stage.setAttribute('aria-hidden','true');
    const config={...t,format:'byowrapped-1'};
    player.render(stage,config,0);
    const desc=node('span',t.description);desc.className='desc';
    button.append(stage,node('strong',t.title),desc);
    button.onclick=()=>{if(!dirty||confirm('Een nieuw sjabloon openen? Bewaar je huidige project eerst als je het wilt houden.'))start(config);};
    $('templates').append(button);
  }
  const current = () => project.scenes[active];
  function drawList() {
    const list=$('scene-list');list.replaceChildren();
    project.scenes.forEach((s,i)=>{
      const li=node('li'),b=node('button'), number=node('span',String(i+1)), title=node('span',s.title||labels[s.kind]);
      number.className='scene-number';number.setAttribute('aria-hidden','true');title.className='scene-name';
      b.append(number,title);
      b.type='button';if(i===active)b.setAttribute('aria-current','true');
      b.onclick=()=>{active=i;draw();$('scene-list').children[i].firstChild.focus();};
      li.append(b);list.append(li);
    });
  }
  const paint = () => player.render($('still'),project,active);
  function update(key,value) { current()[key]=value;dirty=true;paint();if(key==='title') {
    $('scene-list').children[active].querySelector('.scene-name').textContent=value||labels[current().kind];
  }}
  function field(key,label,max,area=false) {
    const wrap=node('label',label),inp=node(area?'textarea':'input');
    if(area) inp.rows=3;
    inp.maxLength=max;inp.value=current()[key];
    inp.oninput=()=>update(key,inp.value);
    wrap.append(inp);$('scene-fields').append(wrap);
  }
  function draw() {
    $('studio-title').textContent=project.title||'Mijn Wrapped';
    drawList();paint();
    const s=current(), f=$('scene-fields');
    f.replaceChildren();$('kind').value=s.kind;$('seconds').value=s.seconds;
    field('kicker','Bovenregel',42);field('title','Kop',70);
    if (s.kind==='number') field('value','Cijfer of score',12);
    if (s.kind==='cover'&&project.look==='year') field('value','Jaartal',12);
    if (maxItems(s.kind)) {
      const max=maxItems(s.kind), chars=itemLength(s.kind);
      const label=node('label',({timeline:'Eén mijlpaal per regel: datum | gebeurtenis',metrics:'Eén tegel per regel: cijfer | tekst'}[s.kind]||'Eén regel per item')+' (max. '+max+')');
      const area=node('textarea');area.rows=4;area.maxLength=(max+1)*(chars+1);area.value=s.items.join('\n');
      area.oninput=()=>update('items',area.value.split(/\r?\n/).map(x=>text(x,chars)).filter(Boolean).slice(0,max));
      label.append(area);f.append(label);
    } else field('body',s.kind==='quote'?'Onderschrift of afzender':'Onderschrift',160,true);
    if(s.kind==='photo'){
      const label=node('label','Foto (jpg, png of webp)'), input=node('input');input.type='file';input.accept='image/png,image/jpeg,image/webp';
      input.onchange=e=>chooseMedia(e,s,'image',false);label.append(input);f.append(label);
      if(s.image){const rem=node('button','Verwijder foto');rem.type='button';rem.onclick=()=>{markMedia(s);update('image','');draw();};f.append(rem);}
    }
    const controls=node('div');controls.className='scene-motion';
    const control=(name,choices,selected,change)=>{
      const label=node('label',name), select=node('select');
      for(const [id,title] of Object.entries(choices)) option(select,id,title);
      select.value=selected;select.onchange=()=>change(select.value);
      label.append(select);controls.append(label);return select;
    };
    const effect=control('Overgang naar deze scène',Object.fromEntries(Object.entries(transitions).filter(([id])=>id!=='preset')),s.transition,v=>{update('transition',v);draw();});
    effect.disabled=project.transition!=='preset';
    if(effect.disabled) effect.title='Kies bij Overgang voor de hele presentatie: Volgens sjabloon.';
    const motion=control('Animatie in deze scène',motions,s.motion,v=>update('motion',v));motion.disabled=!project.animate;
    const timeLabel=node('label','Duur overgang (sec.)'),timeInput=node('input');
    timeInput.type='number';timeInput.min='.15';timeInput.max='1.5';timeInput.step='.01';
    timeInput.value=s.transitionSeconds;timeInput.disabled=effect.disabled||s.transition==='none';
    timeInput.onchange=()=>{if(Number.isFinite(timeInput.valueAsNumber))update('transitionSeconds',Math.min(1.5,Math.max(.15,timeInput.valueAsNumber)));timeInput.value=current().transitionSeconds;};
    timeLabel.append(timeInput);controls.append(timeLabel);f.append(controls);
    lookSelect.value=project.look;animateCheck.checked=project.animate;
    duplicate.disabled=project.scenes.length>=30;
    $('project-title').value=project.title;$('theme').value=project.theme;$('accent').value=project.accent||palette[project.theme];
    $('transition').value=project.transition;$('up').disabled=active===0;$('down').disabled=active===project.scenes.length-1;
    $('remove').disabled=project.scenes.length===1;
    $('add').disabled=project.scenes.length>=30;
    $('clear-logo').disabled=!project.logo;$('clear-music').disabled=!project.music;
    $('media-state').textContent=[project.logo?'Logo toegevoegd':'Geen logo',project.music?'muziek toegevoegd':'geen muziek'].join(' · ');
  }
  $('kind').onchange=e=>{current().kind=e.target.value;dirty=true;draw();};
  $('seconds').onchange=e=>{const v=e.target.valueAsNumber;if(Number.isFinite(v))update('seconds',Math.max(2,Math.min(60,Math.round(v))));e.target.value=current().seconds;};
  $('project-title').oninput=e=>{project.title=e.target.value;dirty=true;$('studio-title').textContent=project.title||'Mijn Wrapped';};
  $('theme').onchange=e=>{project.theme=e.target.value;project.accent='';$('accent').value=palette[project.theme];dirty=true;paint();};
  $('accent').oninput=e=>{project.accent=e.target.value;dirty=true;paint();};
  $('reset-accent').onclick=()=>{project.accent='';$('accent').value=palette[project.theme];dirty=true;paint();};
  $('transition').onchange=e=>{project.transition=e.target.value;dirty=true;draw();};
  lookSelect.onchange=()=>{project.look=lookSelect.value;dirty=true;draw();};
  animateCheck.onchange=()=>{project.animate=animateCheck.checked;dirty=true;draw();};
  duplicate.onclick=()=>{
    if(project.scenes.length>=30)return;
    const candidate={...project,scenes:[...project.scenes]};
    candidate.scenes.splice(active+1,0,clone(current()));
    try{project=clean(candidate);}catch(e){return notice(e.message);}
    active++;dirty=true;draw();$('scene-list').children[active].firstChild.focus();
  };
  $('back').onclick=()=>{$('studio').hidden=true;$('welcome').hidden=false;$('resume').hidden=false;window.scrollTo(0,0);$('resume').focus();};
  $('resume').onclick=()=>{$('welcome').hidden=true;$('studio').hidden=false;window.scrollTo(0,0);$('studio-title').focus();};
  $('add').onclick=()=>{
    if(project.scenes.length>=30)return;
    const k=$('add-kind').value;project.scenes.splice(++active,0,cue('glide','rise',scene(k,'',labels[k])));dirty=true;draw();
    $('scene-fields').querySelectorAll('input')[1]?.focus();
  };
  function reorder(step) {
    const n=active+step;if(n<0||n>=project.scenes.length)return;
    [project.scenes[active],project.scenes[n]]=[project.scenes[n],project.scenes[active]];
    active=n;dirty=true;draw();
    if(document.activeElement===document.body)$('scene-list').children[n].firstChild.focus();
  }
  $('up').onclick=()=>reorder(-1);$('down').onclick=()=>reorder(1);
  $('remove').onclick=()=>{
    if(project.scenes.length===1||!confirm('Deze scène verwijderen?'))return;
    project.scenes.splice(active,1);active=Math.min(active,project.scenes.length-1);dirty=true;draw();
    $('scene-list').children[active].firstChild.focus();
  };
  const assets = (file) => new Promise((resolve,reject)=>{
    const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('Dit bestand kon niet worden gelezen.'));r.readAsDataURL(file);
  });
  function markMedia(target,key='image') {
    const slot = mediaVersion.get(target)||{};
    const version=(slot[key]||0)+1;slot[key]=version;mediaVersion.set(target,slot);return version;
  }
  async function chooseMedia(event,target,key,music){
    const file=event.target.files?.[0];event.target.value='';if(!file)return;
    const owner=project, version=markMedia(target,key);
    if(file.size>(music?8:2)*1024*1024)return notice(music?'Kies een muziekbestand van maximaal 8 MB.':'Kies een afbeelding van maximaal 2 MB.');
    try{
      const data=await assets(file);
      if(project!==owner||mediaVersion.get(target)?.[key]!==version||target!==project&&!project.scenes.includes(target))return;
      if(!(music?audioPattern:imagePattern).test(data))throw Error(music?'Gebruik bijvoorbeeld mp3, m4a of wav.':'Gebruik jpg, png of webp.');
      const before=target[key];target[key]=data;
      try{clean(project);}catch(error){target[key]=before;throw error;}
      dirty=true;draw();notice(music?'Muziek toegevoegd.':'Afbeelding toegevoegd.');
    }catch(error){notice(error.message);}
  }
  $('logo').onchange=e=>chooseMedia(e,project,'logo',false);
  $('music').onchange=e=>chooseMedia(e,project,'music',true);
  $('clear-logo').onclick=()=>{markMedia(project,'logo');project.logo='';dirty=true;draw();};
  $('clear-music').onclick=()=>{markMedia(project,'music');project.music='';dirty=true;draw();};
  $('open-project').onclick=()=>$('project-file').click();
  $('project-file').onchange=async e=>{
    const f=e.target.files?.[0];e.target.value='';if(!f)return;
    if(f.size>LIMIT)return notice('Kies een BYO Wrapped-project van maximaal 18 MB.');
    try{
      const loaded=clean(JSON.parse(await f.text()));
      if(dirty&&!confirm('Dit project openen en je huidige wijzigingen sluiten?'))return;
      start(loaded);notice('Project geopend.');
    }catch(error){notice(error instanceof SyntaxError?'Kies een eerder opgeslagen BYO Wrapped-project (.json).':error.message);}
  };
  $('preview').onclick=()=>{
    lastFocus=document.activeElement;
    preview=player.mount($('player'),clean(project),{index:0});
    $('screen').showModal();$('player').focus();preview.play();
  };
  $('close-screen').onclick=()=>$('screen').close();
  $('screen').addEventListener('close',()=>{preview?.close();preview=null;lastFocus?.focus();});
  const slug = value => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,64)||'mijn-wrapped';
  function download(name,contents,type) {
    const href=URL.createObjectURL(new Blob([contents],{type})),a=node('a');
    a.href=href;a.download=name;document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(href),60000);
  }
  $('save').onclick=()=>{try{const p=clean(project);download(slug(p.title)+'.wrapped.json',JSON.stringify(p),'application/json');dirty=false;notice('Projectbestand gedownload.');}catch(e){notice(e.message);}};
  const css = fetch(HTML_CSS).then(r=>{if(!r.ok)throw Error('Stijl kon niet worden geladen.');return r.text();}).catch(()=>null);
  const safeJson = value => JSON.stringify(value).replace(/[<&\u2028\u2029]/g,c=>({'<':'\\u003c','&':'\\u0026','\u2028':'\\u2028','\u2029':'\\u2029'})[c]);
  $('export').onclick=async()=>{
    if(pendingDownload)return;
    try{
      pendingDownload=true;$('export').disabled=true;
      const p=clean(project);p.scenes.forEach(s=>{if(s.kind!=='photo')s.image='';});
      const style=await css;if(!style)throw Error('De stijl is niet geladen. Herlaad de editor en probeer opnieuw.');
      const content='<!doctype html><html lang="nl"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \x27none\x27; script-src \x27unsafe-inline\x27; style-src \x27unsafe-inline\x27; img-src data:; media-src data:"><title>Wrapped</title><style>'+style+'body{margin:0;min-height:100dvh;background:#10110e;display:grid;place-items:center}#presentation{width:min(100vw,calc((100dvh - 100px)*16/9))}</style><main id="presentation" aria-label="Wrapped-presentatie"></main><script>const project='+safeJson(p)+';document.title=project.title;('+createWrappedPlayer.toString()+')().mount(document.getElementById("presentation"),project);</'+'script></html>';
      download(slug(p.title)+'.html',content,'text/html;charset=utf-8');
      notice('HTML gedownload. Open het bestand in je browser om te presenteren.');
    }catch(e){notice(e.message);}finally{pendingDownload=false;$('export').disabled=false;}
  };
  window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue=true;}});
})();
