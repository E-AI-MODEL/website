import {parseTag,compare} from './core.mjs';
import {readTag} from './ocr.mjs';

const $ = id => document.getElementById(id);
const state = {
  a: { text:'', confidence:0, stage:'empty', seq:0 },
  b: { text:'', confidence:0, stage:'empty', seq:0 }
};
let question='one';
const euro=new Intl.NumberFormat('nl-NL',{style:'currency',currency:'EUR'});
const money=n=>euro.format(n/100);
const blank=()=>({text:'',confidence:0,stage:'empty',seq:0});

function render() {
  $('clear').hidden=Object.values(state).every(s=>s.stage==='empty');
  for(const k of ['a','b']) $('flag-'+k).textContent=state[k].stage==='read'?'✓':state[k].stage==='busy'?'…':'+';
  $('answer').hidden=true;
  const rows=Object.values(state);
  const started=rows.filter(s=>s.stage!=='empty');
  $('correction').hidden=!started.length || started.some(s=>s.stage==='busy');
  for(const k of ['a','b']) $('raw-'+k).readOnly=state[k].stage!=='read'||state[k].confidence<86;
  const err=started.find(s=>s.stage==='error');
  const busy=rows.some(s=>s.stage==='busy');
  if(busy) return $('status').textContent='Kaartje lezen…';
  if(err) return $('status').textContent='Dat kaartje kon ik niet lezen. Maak een nieuwe foto van het hele kaartje.';
  if(started.length===1) return $('status').textContent='Maak nu een foto van het andere kaartje.';
  if(!started.length) return $('status').textContent='';
  const [a,b]=rows.map(s=>parseTag(s.text));
  const unclear=rows.map((s,i)=>s.confidence<86 ? i+1 : null).filter(Boolean);
  if(unclear.length) {
    $('correction').open=true;
    const label=unclear.length===2?'Foto 1 en 2':'Foto '+unclear[0];
    return $('status').textContent=label+': maak een nieuwe foto. Zorg dat het hele bedrag zichtbaar is.';
  }
  const opts={one:{count:1},two:{count:2},card:{count:2,card:true},unit:{count:1,basis:'unit'}};
  const base=compare(a,b,opts.one);
  if(!base) {
    $('correction').open=true; return $('status').textContent='Ik kan geen zekere prijs vergelijken. Controleer de gelezen kaartjes.';
  }
  const buttons=[['one','Als ik er één neem'],['two','En als ik er twee neem?'],['card','En met klantenkaart?'],['unit','Per kilo of liter?']].filter(([key])=>{
    if(key==='card' && (!compare(a,b,opts.card) || ![a,b].some(t=>t.promo?.cardRequired&&t.promo.count===2))) return false;
    return !!compare(a,b,opts[key]);
  });
  if(!buttons.some(([k])=>k===question)) question='one';
  const next=compare(a,b,opts[question]);
  $('status').textContent='';
  $('answer').hidden=false;
  const mode={
    one:'Eén verpakking, zonder klantenkaart',
    two:'Twee verpakkingen, zonder klantenkaart',
    card:'Twee verpakkingen, met klantenkaart',
    unit:'Zonder klantenkaart, per '+(next.unit==='l'?'liter':'kilo')
  };
  $('scenario').textContent=mode[question];
  const winner=next.winner;
  $('winner').textContent=winner==='tie'?'Even duur':'Foto '+(winner==='a'?'1':'2')+' is goedkoper';
  $('sum-a').textContent=money(next.a); $('sum-b').textContent=money(next.b);
  const focused=document.activeElement?.dataset?.question;
  $('questions').replaceChildren(...buttons.filter(([key])=>key!=='one'||question!=='one').map(([key,label])=>{
    const button=document.createElement('button'); button.type='button'; button.dataset.question=key; button.textContent=label;
    button.setAttribute('aria-pressed',String(question===key));
    button.onclick=()=>{question=key;render()}; return button;
  }));
  if(focused) $('questions').querySelector('[data-question="'+focused+'"]')?.focus();
}

let queue=Promise.resolve();
async function consume(key,file,s,seq) {
  if(state[key]!==s||s.seq!==seq) return;
  try {
    const {text,confidence}=await readTag(file);
    if(state[key]!==s||s.seq!==seq) return;
    s.text=text.trim(); s.confidence=Number.isFinite(confidence)?confidence:0;
    s.stage=s.text?'read':'error'; $('raw-'+key).value=s.text;
  } catch {
    if(state[key]!==s||s.seq!==seq) return;
    s.stage='error';
  }
  render();
}
for(const [id,key] of [['first','a'],['second','b']]) $(id).onchange=e=>{
  const file=e.target.files?.[0]; e.target.value=''; if(!file) return;
  const s=state[key],seq=++s.seq;
  if(s.preview) URL.revokeObjectURL(s.preview);
  s.preview=URL.createObjectURL(file);
  const img=$('preview-'+key);
  img.hidden=false; img.src=s.preview;
  s.stage='busy'; s.text=''; s.confidence=0; $('raw-'+key).value=''; question='one';render();
  queue=queue.then(()=>consume(key,file,s,seq));
};
$('apply').onclick=()=>{
  for(const k of ['a','b']) {
    const s=state[k];
    if(s.stage==='read' && s.confidence>=86) {
      const updated=$('raw-'+k).value.trim();
      if(updated) s.text=updated;
      else $('raw-'+k).value=s.text;
    }
  }
  $('correction').open=false; render();
};
$('clear').onclick=()=>{
  for(const k of ['a','b']) {
    if(state[k].preview) URL.revokeObjectURL(state[k].preview);
    const img=$('preview-'+k); img.removeAttribute('src'); img.hidden=true;
    state[k].seq++; state[k]=blank(); $('raw-'+k).value='';
  }
  question='one'; $('correction').open=false; render(); $('first').focus();
};
render();
