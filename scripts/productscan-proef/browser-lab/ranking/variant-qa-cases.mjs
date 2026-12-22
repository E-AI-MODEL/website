const entries=[
 // Only the requested product and attribute can justify an answer. Snippets are artificial.
 ['e27-a','Is de lamp zelf dimbaar?',0,['Lamp is dimbaar met geschikte led-dimmer.','De schakelaar heeft instelbare achtergrondverlichting.'],/^(?:lamp is dimbaar|lamp is niet dimbaar)/i],
 ['e27-b','Is de lamp zelf dimbaar?',1,['Los bij te kopen armatuur met dimschakelaar.','Lamp is niet dimbaar.'],/^(?:lamp is dimbaar|lamp is niet dimbaar)/i],
 ['e27-c','Is de lamp zelf dimbaar?',-1,['Armatuur heeft een ingebouwde dimmer.','De lamp geeft 806 lumen en past in E27.'],/^(?:lamp is dimbaar|lamp is niet dimbaar)/i],
 ['riem-a','Hoeveel kilo mag de hond maximaal wegen?',1,['Riem weegt 300 gram.','Geschikt voor honden tot 12 kg.'],/honden tot \d+ kg/i],
 ['riem-b','Hoeveel kilo mag de hond maximaal wegen?',-1,['Trektest van de sluiting: 50 kg.','Riemlengte 2 meter. Geen informatie over hondengewicht.'],/honden tot \d+ kg/i],
 ['fles-a','Hoe groot is de inhoud van de fles?',0,['In de fles past driekwart liter.','Maatbeker 100 ml los meegeleverd.'],/fles past \d+/i],
 ['fles-b','Hoe groot is de inhoud van de fles?',-1,['Voorbeeld: afgebeeld naast een pak van 1 liter.','Buitenmaat van de fles: 28 cm.'],/fles past \d+/i],
 ['handschoen','Mag de handschoen in de wasmachine?',-1,['Het losse opbergzakje mag in de wasmachine.','Voor de handschoen zelf staat geen wasinstructie op het etiket.'],/^handschoen.*wasmachine/i]
];
export const cases=entries.flatMap(([id,question,index,lines,pattern])=>[false,true].map(flip=>{
 const l=flip?[...lines].reverse():lines;
 const baseline=l.map((s,i)=>pattern.test(s)?i+1:0).filter(Boolean);
 return {id,flip,question,lines:l,expected:index<0?0:(flip?2-index:index+1),
  fixed:baseline.length===1?baseline[0]:0};
}));
export const systemPrompt='Je beoordeelt twee genummerde regels op een verpakking. Kies uitsluitend een regel die de vraag over precies dit voorwerp beantwoordt. Een expliciete ontkenning kan een antwoord zijn. Een passend woord over een ander voorwerp is geen antwoord. Schrijf alleen het cijfer 1, 2 of 0. Kies 0 als geen regel het antwoord bevat.';
export const parse=raw=>/^[012]$/.test(String(raw).trim())?Number(String(raw).trim()):null;
