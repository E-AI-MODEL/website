// Fixed before scoring. A topic absent from the foreground text isn't guessed.
// These labels and question/answer permissions are fictional, not a catalog.
export const panels={
 calibration:[
 {family:'opbergzak',topics:[
 ['afmeting','Afmetingen lengte breedte in centimeters',/\b(?:maat|cm|centimeter)\b/i],
 ['hergebruik','Hergebruik wasbare zak meerdere keren gebruiken',/herbruik|wasbaar/i]],
 labels:[['Zak 30 cm',0],['Hergebruik: spoel en vul opnieuw',1],['Zak met trekkoord',null],['Zak in naturel',null],['Geen maat opgegeven',null],['Wasbaar',null,false]]},
 {family:'fietsbel',topics:[
 ['montage','Bevestiging aan stuur montage klem',/montage|stuur|klem/i],
 ['geluid','Volume geluidssterkte decibel',/decibel|dB|geluid/i]],
 labels:[['Plaats rond de buis van je fietsstuur',0],['Geluidssterkte 85 dB',1],['Bel met satijnen finish',null],['Model F7',null],['Stuurmontage en geluidssterkte',null],['Geluidssterkte niet vermeld',null]]}
 ],
 holdout:[
 {family:'tuintouw',topics:[
 ['lengte','Totale lengte van de rol draad in meters',/meter|lengte/i],
 ['afbreekbaar','Biologisch afbreekbaar composteerbaar materiaal',/afbreekbaar|composteerbaar/i]],
 labels:[['Rol 12 m',0],['Kan na gebruik op de composthoop',1],['Mosgroen bindkoord',null],['Plasticvrije kartonnen wikkel',null],['Niet composteerbaar',null],['Lengte 12 meter; biologisch afbreekbaar',null]]},
 {family:'regenponcho',topics:[
 ['maat','Maat voor lange en kleine dragers',/maat|lengte/i],
 ['opvouwen','Hoe klein opbergen vouwbaar opbergzakje',/vouw|opbergzak/i]],
 labels:[['Voor dragers tussen 155 en 185 centimeter',0],['Rol op en stop terug in het etui',1],['Donkerblauwe buitenschaal',null],['Winddichte sluiting',null],['Past in eigen opbergzakje',null,false],['Geen informatie over de maat',null]]},
 {family:'hondenriem',topics:[
 ['belasting','Maximaal toegelaten gewicht van de hond',/gewicht|maximaal|kilo/i],
 ['verstellen','Lengte veranderen verstelbare draagriem',/verstel|lengte/i]],
 labels:[['Alleen honden tot 12 kg',0],['Maak langer met de schuifgesp',1],['Riem in zandkleur',null],['Haak van roestvrij staal',null],['Niet verstelbaar',null],['Maximaal 12 kilo; verstelbaar',null]]}
 ]};
export const stop=(label,eligible)=>!eligible||/\b(?:geen|niet)\b|[;]|\ben\b/i.test(label);
