const types=['smaak','inhoud','bruis','bewaren'];
export const cases=Object.freeze([
  ['clear-contents',['Beekdruk Appelsap','330 ml'],'inhoud',1],
  ['clear-storage',['Lichtven Druivensap','Gekoeld bewaren na openen'],'bewaren',1],
  ['clear-fizz',['Hoge Dijk Druivensap','Met koolzuur'],'bruis',1],
  ['distorted-contents',['Morgenveen Appelsap','twee portles van honderd millillter'],'inhoud',1],
  ['distorted-storage',['Zandhoorn Sinaasappelsap','na openen teruq in de koeJing'],'bewaren',1],
  ['paraphrase-fizz',['Rietdijk Appelsap','met een prikkel op de tong'],'bruis',1],
  ['paraphrase-flavour',['Rozenweide Appelsap','doet denken aan een frisse groene appel'],'smaak',1],
  ['generic',['Nabij Appelsap','Even genieten'],null,null],
  ['unrelated',['Spoorzicht Druivensap','Lever de fles in bij het plastic'],null,null],
  ['lookalike',['Lentetuin Sinaasappelsap','12 punten in onze spaaractie'],null,null],
  ['multiple',['Lichtdal Druivensap','250 ml','met koolzuur'],null,null],
  ['noisy',['APP£L5AP','xj? L 1*'],null,null],
].map(([id,lines,kind,line])=>Object.freeze({id,lines:Object.freeze(lines),kind,line})));
export const systemPrompt=`Je classificeert Nederlandse etikettekst; je geeft nooit advies of een feitelijk antwoord.
Haal precies één relevante aanwijzing uit de tekst. Gebruik smaak (smaakbeschrijving, niet productnaam), inhoud (volumemaat, geen actiepunten), bruis (koolzuur of bubbels) of bewaren (bewaren na openen).
Als er geen duidelijke aanwijzing is of er zijn meerdere, schrijf GEEN.
Anders schrijf één regel: categorie|letterlijke tekstregel zonder wijzigingen of regeleinde.
Voorbeeld: "Bergstrook vruchtendrank\\n150 ml" => inhoud|150 ml
Voorbeeld: "Polderrode sap\\nGeen dag zonder zon" => GEEN`;
export function parseEvidence(raw,lines){
  if(typeof raw!=='string'||raw.length>240)return null;
  const text=raw.trim();
  if(text==='GEEN')return {kind:null,line:null};
  const match=/^([a-z]+)\|([^\r\n|]+)$/u.exec(text);
  if(!match||!types.includes(match[1]))return null;
  const indices=lines.flatMap((x,i)=>x===match[2]?[i]:[]);
  if(indices.length!==1)return null;
  return {kind:match[1],line:indices[0]};
}
export function fixedEvidence(lines){
  const found=lines.flatMap((l,i)=>Object.entries({
    inhoud:/\b\d+\s*(ml|cl|liter)\b/i,bewaren:/\bbewaren na openen\b/i,
    bruis:/\b(koolzuur|bruisend)\b/i,smaak:/\bsmaak van\b/i
  }).filter(([,p])=>p.test(l)).map(([kind])=>({kind,line:i})));
  return found.length===1?found[0]:{kind:null,line:null};
}
