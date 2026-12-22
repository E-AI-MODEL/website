export const panels={
 calibration:[
 {family:'snijplank',topics:[
 ['maat','Afmeting lengte en breedte van de snijplank',/cm|centimeter/i],
 ['reinigen','Mag in de vaatwasser worden gereinigd',/vaatwasser/i]],
 labels:[['18 bij 24 cm',['maat']],['Geschikt voor de afwasmachine',['reinigen']],['18 bij 24 cm; Geschikt voor de afwasmachine',['maat','reinigen']],['Naturel bamboe',[]],['Afmetingen niet vermeld',[]],['Niet vaatwasserbestendig',[]]]},
 {family:'picknickkleed',topics:[
 ['wassen','Mag in de wasmachine worden gewassen',/machinewas|wasmachine/i],
 ['water','Waterdichte onderkant die vocht tegenhoudt',/waterdicht/i]],
 labels:[['Machinewas op 30 graden',['wassen']],['De onderzijde laat geen water door',['water']],['Machinewas op 30 graden; Waterdichte onderkant',['wassen','water']],['Geruit patroon',[]],['Waterdichtheid onbekend',[]],['Machinewas op 30 graden',[],false]]}
 ],
 holdout:[
 {family:'plantenpot',topics:[
 ['maat','Bovenmaat diameter van de plantenpot',/diameter|doorsnede/i],
 ['afvoer','Afvoergaten in de bodem voor overtollig water',/afvoergat|drainage/i]],
 labels:[['Bovenrand 22 centimeter doorsnee',['maat']],['Water loopt weg door openingen onderin',['afvoer']],['Diameter 22 cm; Twee afvoergaten',['maat','afvoer']],['Terracotta tint',[]],['Bovenmaat niet opgegeven',[]],['Zonder afvoergaten',[]],['Kleur in combinatie met een matte buitenkant',[]]]},
 {family:'handschoen',topics:[
 ['maat','Handomtrek minimale en maximale maat in centimeter',/hand(?:omtrek|maat)/i],
 ['wassen','Handwas van de handschoenen',/handwas/i]],
 labels:[['Voor een hand tussen 18 en 20 cm omtrek',['maat']],['Alleen met de hand wassen',['wassen']],['Handomtrek 18 cm; Handwas',['maat','wassen']],['Buitenlaag met grip',[]],['Handwas',[],false],['Maat niet vermeld',[]],['Vingertoppen met extra grip',[]]]},
 {family:'broodtrommel',topics:[
 ['inhoud','Hoeveel liter past in de broodtrommel',/inhoud|liter/i],
 ['vaat','Afwassen in afwasmachine of vaatwasser',/vaatwasser|afwasmachine/i]],
 labels:[['Er past 0,7 l in',['inhoud']],['Kan in het bovenste rek van de vaatwasser',['vaat']],['Inhoud 0,7 liter; Geschikt voor vaatwasser',['inhoud','vaat']],['Met twee blauwe sluitingen',[]],['Niet geschikt voor de vaatwasser',[]],['Inhoud niet opgegeven',[]],['Met vorkje en elastiek',[]]]}
 ]};
export function segments(label,eligible=true){
 if(!eligible)return [];
 return label.split(/[;\n]+/).map(s=>s.trim()).filter(s=>s&&!/\b(?:niet|geen|zonder|onbekend)\b/i.test(s));
}
