const months='januari februari maart april mei juni juli augustus september oktober november december'.split(' ');
const pad=n=>String(n).padStart(2,'0');
export const iso=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
const dateRe=new RegExp(String.raw`\b(?:(\d{1,2})\s+(${months.join('|')})(?:\s+(\d{4}))?|(\d{4})-(\d{2})-(\d{2})|(?:morgen|vandaag))\b`,'giu');
export function appointments(text, now=new Date()){
 return text.split(/\n+|(?<=[.!?;])\s+/u).flatMap(source=>{
  if (/\b(?:vervalt|geannuleerd|afgelast|onder voorbehoud|misschien|gaat niet door|lukt niet|niet om|niet op|in plaats van)\b/i.test(source)) return [];
  const dates=[...source.matchAll(dateRe)];
  if(dates.length!==1) return [];
  const [literal,day,month,year,iy,im,id]=dates[0];
  let d;
  if(iy) d=new Date(+iy,+im-1,+id);
  else if(month) d=new Date(+(year||now.getFullYear()), months.indexOf(month.toLowerCase()),+day);
  else d=new Date(now.getFullYear(),now.getMonth(),now.getDate()+(literal.toLowerCase()==='morgen'?1:0));
  if(!Number.isFinite(d.getTime()) || (id && iso(d)!==literal) || (day && (d.getDate()!==+day||d.getMonth()!==months.indexOf(month.toLowerCase())))) return [];
  const times=[...source.matchAll(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/g)].map(([,h,m])=>pad(h)+':'+m);
  if (!times.length && !/\b(?:afspraak|vergadering|training|wedstrijd|spreekuur|verzamelen|start|begint)\b/i.test(source)) return [];
  return [{date:iso(d),time:times.length===1?times[0]:'', times, source:source.trim(),assumedYear:!!month&&!year}];
 }).slice(0,12);
}
const escapeText=s=>s.replace(/[\\;,\r\n]/g,c=>({'\r':'','\n':'\\n'}[c]??'\\'+c));
function fold(s){
 let current='', bytes=0, lines=[];
 const encoder=new TextEncoder();
 for(const char of s){
  const n=encoder.encode(char).length;
  if(bytes+n>75){lines.push(current);current=' ';bytes=1}
  current+=char;bytes+=n;
 }
 return [...lines,current].join('\r\n');
}
export function eventFile({date,time,title,uid,now=new Date()}){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)||!title.trim()||!/^[a-z\d-]+$/i.test(uid)) throw Error('Vul titel, datum en tijd in.');
 const stamp=now.toISOString().replace(/[-:]|\.\d{3}/g,'');
 return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Berichtklaar//NL','BEGIN:VEVENT','UID:'+uid+'@berichtklaar','DTSTAMP:'+stamp,'DTSTART:'+date.replaceAll('-','')+'T'+time.replace(':','')+'00','SUMMARY:'+escapeText(title.trim().slice(0,120)),'END:VEVENT','END:VCALENDAR',''].map(fold).join('\r\n');
}
const pieces=s=>s.trim().split(/\n+|(?<=[.!?;])\s+(?=[\p{Lu}\d€])/u).map(x=>x.trim()).filter(Boolean);
const norm=s=>s.toLocaleLowerCase('nl').replace(/\s+/g,' ').trim();
export function changes(before,after){
 const a=pieces(before),b=pieces(after);
 const remove=(left,right)=>{const bag=new Map();right.forEach(x=>bag.set(norm(x),(bag.get(norm(x))||0)+1));
  return left.filter(x=>{const key=norm(x),n=bag.get(key)||0;if(n)bag.set(key,n-1);return !n;});};
 return {removed:remove(a,b), added:remove(b,a)};
}
export const questions=text=>pieces(text).flatMap(x=>x.match(/[^?]+\?/gu)||[]).map(s=>s.trim()).slice(0,12);
export const reply=items=>items.map(s=>s.trim()).filter(Boolean).join('\n\n');
