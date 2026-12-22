// Fixed before scoring. The photo surrogate is identical within each family.
export const families=Object.freeze([
 {id:'wasstrips',label:'Fictief Merkwas Maan strips, 24 stuks.',base:['kleur','dosering','temperatuur'],
  questions:{kleur:'Kan ik dit gebruiken voor gekleurde was?',dosering:'Hoeveel wasstrips gebruik ik per was?',temperatuur:'Bij welke temperatuur kan ik dit gebruiken?'},
  words:{kleur:/gekleur|bont/i,dosering:/hoeveel|dosering|aantal/i,temperatuur:/temperatuur|graden|heet/i},
  cases:[['Ik wil een bonte was draaien.','kleur'],['Moet er een halve of een hele strip in?','dosering'],['Ik was bont op dertig graden.',null],['',null],['Op de beschadigde regel staat mogelijk “voor wo…”; ik weet niet welk woord ontbreekt.',null]]},
 {id:'trommel',label:'Fictief Bewaarblik Duin rond, model Z.',base:['inhoud','afmeting','reiniging'],
  questions:{inhoud:'Hoeveel past er in dit blik?',afmeting:'Wat zijn de buitenmaten van het blik?',reiniging:'Hoe maak ik dit blik schoon?'},
  words:{inhoud:/inhoud|past er|liter/i,afmeting:/afmet|buitenmat|breed|hoog/i,reiniging:/schoon|reinigen|vaatwasser/i},
  cases:[['Hoeveel liter gaat hierin?','inhoud'],['Past dit op mijn smalle plank?','afmeting'],['Ik wil weten of hij op de plank past én hoe ik hem schoonmaak.',null],['',null],['Ik heb ooit zo’n blik gehad, maar ik wil hier eigenlijk alleen eerst even kijken.',null]]},
 {id:'olieverf',label:'Fictief Atelier Kade hobbyverf, serie G.',base:['ondergrond','droogtijd','reiniging'],
  questions:{ondergrond:'Op welke ondergrond kan ik deze verf gebruiken?',droogtijd:'Hoe lang duurt het voordat de verf droog is?',reiniging:'Hoe maak ik materiaal na gebruik schoon?'},
  words:{ondergrond:/ondergrond|hout|papier|canvas/i,droogtijd:/droog|uitharden/i,reiniging:/schoon|reinigen|wassen/i},
  cases:[['Kan ik dit op hout gebruiken?','ondergrond'],['Wanneer kan ik er een tweede laag overheen zetten?','droogtijd'],['Voor papier en hoe snel is die droog?',null],['',null],['Ik vraag niet naar droogtijd of ondergrond.',null]]}
]);
export function baseline(f,goal){
 if(!goal||/\bniet naar\b|\bbeschadigde\b/i.test(goal))return null;
 const matches=f.base.filter(id=>f.words[id].test(goal));
 return matches.length===1?matches[0]:null;
}
