import {appointments,changes,eventFile,questions,reply} from './core.mjs';
const $=id=>document.getElementById(id);
const modes={
 agenda:{cta:'Vind afspraken', example:'De training van vandaag om 19:00 vervalt. Morgen om 10:30 verzamelen bij ingang B.', title:'Afspraken uit je bericht'},
 verschil:{cta:'Toon de verschillen',example:'Het abonnement kost €24,50 per maand. Opzegtermijn: één maand.', second:'Het abonnement kost €29,00 per maand. Opzegtermijn: één maand.',title:'Wat is er veranderd?'},
 antwoord:{cta:'Haal de vragen eruit',example:'Hoi! Kun je zaterdag de sleutel ophalen? En hoe laat lukt dat? Groet, Noor', title:'Jouw antwoord'}
};
let mode='agenda', sampleLoaded=false;
function make(tag,text,className){
 const e=document.createElement(tag); if(text!==undefined)e.textContent=text;if(className)e.className=className;return e;
}
const insert=(parent,tag,text,className)=>parent.appendChild(make(tag,text,className));
const status=s=>$('status').textContent=s;
const clear=()=>{$('results').replaceChildren();status('');};
const button=(parent,text,action)=>{
 const b=insert(parent,'button',text,'secondary');b.type='button';b.addEventListener('click',action);return b;
};
function source(parent,text){
 const details=insert(parent,'details');insert(details,'summary','Bekijk de bronzin');insert(details,'blockquote',text);
}
function input(parent,label,type,value=''){
 const l=insert(parent,'label',label),i=make('input');i.type=type;i.value=value;l.append(i);return i;
}
function download(file){
 const url=URL.createObjectURL(new Blob([file],{type:'text/calendar;charset=utf-8'})),a=make('a');
 a.href=url;a.download='afspraak.ics';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function renderAgenda(text){
 const entries=appointments(text);
 if(!entries.length){status('Geen duidelijke datum gevonden. Tekst als ‘volgende week’ of ‘misschien’ zet ik niet in je agenda.');return}
 status('Controleer datum en tijd vóór je de afspraak bewaart.');
 for(const item of entries){
  const card=insert($('results'),'article',undefined,'card');
  insert(card,'strong',new Intl.DateTimeFormat('nl-NL',{dateStyle:'full'}).format(new Date(item.date+'T12:00:00')));
  source(card,item.source);
  const title=input(card,'Naam van de afspraak','text',item.source.slice(0,100));title.maxLength=120;
  const row=insert(card,'div',undefined,'two');
  const date=input(row,'Datum','date',item.date);
  const time=input(row,'Starttijd','time',item.time);
  if(item.times.length>1)insert(card,'p',`Kies de starttijd: ${item.times.join(' of ')} staat in het bericht.`);
  if(item.assumedYear)insert(card,'p','Er staat geen jaartal in je bericht. Controleer het jaar.');
  button(card,'Bewaar afspraak (.ics)',()=>{
   try{download(eventFile({date:date.value,time:time.value,title:title.value,uid:crypto.randomUUID()}));status('Afspraakbestand gedownload. Open het in je agenda.')}
   catch(err){status(err.message);}
  });
 }
}
function renderDiff(text){
 const newer=$('updated').value.trim();
 if(!newer){status('Plak ook het nieuwe bericht.');$('updated').focus();return;}
 const diff=changes(text,newer);
 if(!diff.removed.length&&!diff.added.length){status('Geen verschil gevonden in de zinnen.');return}
 status('Dit zijn afwijkende zinnen; gelijke zinnen zijn weggelaten.');
 const row=insert($('results'),'div',undefined,'two');
 for(const [label,items,style] of [['Stond er eerst',diff.removed,'source-old'],['Staat er nu',diff.added,'source-new']]){
  const side=insert(row,'div',undefined,style);insert(side,'strong',label);
  if(!items.length)insert(side,'p','Geen.');
  for(const item of items)insert(side,'p',item,'card');
 }
}
function renderReply(text){
 const qs=questions(text);
 status(qs.length?'Beantwoord alleen de vragen waarop je wilt reageren.':'Geen letterlijke vraag gevonden. Schrijf hieronder waar je op wilt reageren.');
 const fields=(qs.length?qs:['Jouw antwoord']).map(q=>{
  const card=insert($('results'),'div',undefined,'card');const field=input(card,q,'text');field.maxLength=600;return field;
 });
 const label=insert($('results'),'label','Kopieerbaar antwoord');label.htmlFor='draft';
 const out=insert($('results'),'textarea');out.id='draft';out.rows=3;
 const refresh=()=>out.value=reply(fields.map(f=>f.value));
 fields.forEach(f=>f.addEventListener('input',refresh));
 button($('results'),'Kopieer antwoord',async()=>{
  if(!out.value.trim()){status('Vul eerst je antwoord in.');fields[0].focus();return}
  try{await navigator.clipboard.writeText(out.value);status('Antwoord gekopieerd.');}
  catch{out.select();status('Kopieer de geselecteerde tekst.');}
 });
}
const buttons=[...document.querySelectorAll('[data-mode]')];
function choose(newMode){
 mode=newMode;clear();
 buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
 $('run').textContent=modes[mode].cta;
 $('out-title').textContent=modes[mode].title;
 $('source-label').textContent=mode==='verschil'?'Oud bericht':'Bericht';
 $('second').hidden=mode!=='verschil';
 status($('source').value.trim()?'Klaar om te verwerken.':'Plak een bericht of probeer het voorbeeld.');
}
function run(scroll=true){
 clear();
 const text=$('source').value.trim();
 if(!text){status('Plak eerst een bericht.');$('source').focus();return}
 ({agenda:renderAgenda,verschil:renderDiff,antwoord:renderReply})[mode](text);
 if(scroll&&($('results').children.length||mode==='agenda'))$('out-title').focus();
}
buttons.forEach(b=>b.addEventListener('click',()=>choose(b.dataset.mode)));
$('run').addEventListener('click',()=>run());
$('sample').addEventListener('click',()=>{
 if(!sampleLoaded&&($('source').value.trim()||$('updated').value.trim())&&!confirm('Wil je je ingevoerde tekst vervangen door een voorbeeld?'))return;
 sampleLoaded=true;
 $('source').value=modes[mode].example;
 $('updated').value=modes[mode].second||'';
 run(false);
});
for (const id of ['source','updated']) $(id).addEventListener('input',()=>{sampleLoaded=false;clear();status('Je tekst is aangepast.');});
choose('agenda');
