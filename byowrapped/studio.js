(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const player = createWrappedPlayer();
  const labels = {cover:'Opening',number:'Groot cijfer',ranking:'Ranglijst',strip:'Filmrol',photo:'Fotomoment',quote:'Quote'};
  const palette = {citrus:'#def579',violet:'#d8b8ff',coral:'#ffa48a'};
  const scene = (kind,kicker,title,body='',value='',items=[],seconds=6) => ({kind,kicker,title,body,value,items,seconds,image:''});
  const templates = [
    {title:'Jaaroverzicht', description:'Voor de jaarafsluiting: je jaar in cijfers, foto’s en hoogtepunten.', theme:'citrus', scenes:[
      scene('cover','Muziekvereniging De Kade','Het jaar dat de zaal vol zat'),
      scene('number','Van repetitielokaal naar podium','Optredens dit jaar','','12'),
      scene('ranking','Publieksfavorieten','De drie meest aangevraagde nummers','','',['September','Dancing in the Moonlight','Lovely Day']),
      scene('strip','Licht, geluid en alles ertussenin','Dank aan de mensen achter de show','','',['De band','De lichtploeg','Het geluidsteam','De fotoploeg','De vrijwilligers'],11),
      scene('photo','Zaterdagavond','De laatste toegift'),
      scene('quote','Tot volgend jaar','Bedankt voor het meezingen.')]},
    {title:'Een evenement', description:'Speel de dag nog één keer af: de opkomst, de beste foto’s en de mensen achter de schermen.', theme:'violet', scenes:[
      scene('cover','Zomeravond aan de Kade','De vrijdag waarop de kade danste'),
      scene('number','','Bezoekers op vrijdagavond','','240'),
      scene('photo','De afsluiter','Het laatste nummer werd een toegift'),
      scene('strip','Achter de schermen','Dank voor alle hulp','','',['De opbouwploeg','Het programmateam','De vrijwilligers','De artiesten'],10),
      scene('quote','Zomeravond aan de Kade','Volgend jaar weer?','Bedankt dat je erbij was.')]},
    {title:'Projectresultaten', description:'Laat zien wat je team heeft gemaakt en wat het in de praktijk oplevert.', theme:'coral', scenes:[
      scene('cover','Repaircafé De Brug','Een tweede ronde voor kapotte spullen'),
      scene('ranking','In de werkplaats','Dit kregen we het vaakst weer aan de praat','','',['Fietslampen','Koffiezetapparaten','Stofzuigers']),
      scene('number','Sinds de opening','Apparaten gerepareerd','','48'),
      scene('photo','De eerste zaterdag','De rij begon buiten'),
      scene('quote','Volgende maand','Er komt een tweede werktafel.')]}
  ];
  const imagePattern = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
  const audioPattern = /^data:audio\/(?:mpeg|mp4|wav|x-wav|ogg|webm|aac);base64,[A-Za-z0-9+/]+={0,2}$/;
  const text = (value, limit) => typeof value === 'string' ? value.trim().slice(0,limit) : '';
  const own = (map, key) => typeof key === 'string' && Object.hasOwn(map,key);
  const clone = obj => JSON.parse(JSON.stringify(obj));
  const LIMIT = 18 * 1024 * 1024;
  const HTML_CSS = new URL('player.css', document.baseURI);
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
      transition:['glide','fade','none'].includes(raw.transition)?raw.transition:'glide',
      logo:asset(raw.logo,imagePattern,2800000), music:asset(raw.music,audioPattern,11200000),
      scenes:raw.scenes.map(s => {
        if (!s || !own(labels,s.kind)) throw Error('Dit project bevat een onbekende scène.');
        return {...scene(s.kind,text(s.kicker,42),text(s.title,70),text(s.body,160),text(s.value,12),
          Array.isArray(s.items) ? s.items.slice(0,s.kind==='ranking'?5:10).map(i=>text(i,45)).filter(Boolean) : [],
          typeof s.seconds==='number' && Number.isFinite(s.seconds) ? Math.round(Math.max(2,Math.min(60,s.seconds))) : 6),
          image:asset(s.image,imagePattern,2800000)};
      })
    };
    if (JSON.stringify(p).length > LIMIT) throw Error('Je project is groter dan 18 MB. Verklein een foto of kies een korter muziekbestand.');
    return p;
  }
  function node(tag, val) { const n=document.createElement(tag); if (val!=null) n.textContent=val; return n; }
  function option(select,value,title) { const o=node('option',title); o.value=value;select.append(o); }
  for(const [kind,name] of Object.entries(labels)){option($('kind'),kind,name);option($('add-kind'),kind,name);}
  $('add-kind').value='number';
  let lastFocus;
  function start(next) {
    project=clean(next); dirty=false; active=0; mediaVersion = new Map();
    $('welcome').hidden=true;$('studio').hidden=false;draw();window.scrollTo(0,0);
    $('studio-title').setAttribute('tabindex','-1');$('studio-title').focus({preventScroll:true});
  }
  for(const t of templates){
    const button=node('button');button.type='button';button.className='template';
    const stage=node('span');stage.style.display='block';stage.dataset.still='true';stage.setAttribute('aria-hidden','true');
    const config={...t,format:'byowrapped-1',transition:'glide'};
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
    if (s.kind==='ranking'||s.kind==='strip') {
      const max=s.kind==='ranking'?5:10;
      const label=node('label','Eén regel per item (max. '+max+')');
      const area=node('textarea');area.rows=4;area.maxLength=(max+1)*46;area.value=s.items.join('\n');
      area.oninput=()=>update('items',area.value.split(/\r?\n/).map(x=>text(x,45)).filter(Boolean).slice(0,max));
      label.append(area);f.append(label);
    } else field('body',s.kind==='quote'?'Onderschrift of afzender':'Onderschrift',160,true);
    if(s.kind==='photo'){
      const label=node('label','Foto (jpg, png of webp)'), input=node('input');input.type='file';input.accept='image/png,image/jpeg,image/webp';
      input.onchange=e=>chooseMedia(e,s,'image',false);label.append(input);f.append(label);
      if(s.image){const rem=node('button','Verwijder foto');rem.type='button';rem.onclick=()=>{markMedia(s);update('image','');draw();};f.append(rem);}
    }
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
  $('transition').onchange=e=>{project.transition=e.target.value;dirty=true;paint();};
  $('back').onclick=()=>{$('studio').hidden=true;$('welcome').hidden=false;$('resume').hidden=false;window.scrollTo(0,0);$('resume').focus();};
  $('resume').onclick=()=>{$('welcome').hidden=true;$('studio').hidden=false;window.scrollTo(0,0);$('studio-title').focus();};
  $('add').onclick=()=>{
    if(project.scenes.length>=30)return;
    const k=$('add-kind').value;project.scenes.splice(++active,0,scene(k,'',labels[k]));dirty=true;draw();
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
      const content='<!doctype html><html lang="nl"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \x27none\x27; script-src \x27unsafe-inline\x27; style-src \x27unsafe-inline\x27; img-src data:; media-src data:"><title>Wrapped</title><style>'+style+'body{margin:0;min-height:100dvh;background:#10110e;display:grid;place-items:center}#presentation{width:min(100vw,calc((100dvh - 60px)*16/9))}</style><main id="presentation" aria-label="Wrapped-presentatie"></main><script>const project='+safeJson(p)+';document.title=project.title;('+createWrappedPlayer.toString()+')().mount(document.getElementById("presentation"),project);</'+'script></html>';
      download(slug(p.title)+'.html',content,'text/html;charset=utf-8');
      notice('HTML gedownload. Open het bestand in je browser om te presenteren.');
    }catch(e){notice(e.message);}finally{pendingDownload=false;$('export').disabled=false;}
  };
  window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue=true;}});
})();
