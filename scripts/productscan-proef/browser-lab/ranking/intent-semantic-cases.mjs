// Families for fitting and verification are disjoint. Two source-allowed
// questions per product; no free answer and no guess if either source is absent.
export const panels={calibration:[
 {q:['Hoe spoel ik de kan schoon?','Wanneer moet ik het filter vervangen?'],k:[/spoel|schoon/i,/filter|vervang/i],x:[
 ['Hoe haal ik de restjes uit het reservoir?',0],['Hoe lang gaat dat inzetstuk mee?',1],['Wat kost een nieuwe kan?',null],['Ik vraag niet naar het filter.',null],['Kan ik schoonmaken én het filter vervangen?',null],['',null]]},
 {q:['Hoe hoog is de standaard?','Hoeveel gewicht kan de standaard dragen?'],k:[/hoog|centimeter/i,/gewicht|kilo|dragen/i],x:[
 ['Past hij rechtop onder mijn lage plank?',0],['Kan hier een zware pot op?',1],['Waar is dit gemaakt?',null],['Geen vraag over massa.',null],['Hoe hoog en hoeveel kilo kan erop?',null],['Gewicht?',null,false]]}
],holdout:[
 {q:['Hoeveel druppels gebruik ik?','Is dit alleen voor handwas?'],k:[/druppel|veel|dosering/i,/handwas|machine/i],x:[
 ['Wat is de hoeveelheid die er per keer in moet?',0],['Kan dit ook in mijn wasmachine?',1],['Is de fles navulbaar?',null],['Niet hoeveel druppels, ik kijk alleen even.',null],['Handwas of machine én wat moet erin?',null],['',null]]},
 {q:['Kan de doos tegen hitte?','Hoe bewaar ik de geopende doos?'],k:[/warm|hitte|heet/i,/bewaar|kast|berg/i],x:[
 ['Kan ik hem naast de radiator zetten?',0],['Waar laat ik hem zodra de verpakking open is?',1],['Is dit gemaakt van karton?',null],['Ik vraag niets over de opbergplek.',null],['Ik wil de opbergplek en de maximale temperatuur weten.',null],['Mag het naast de kachel?',null,false]]},
 {q:['Welke batterij past in dit lichtje?','Is het lichtje buiten te gebruiken?'],k:[/batterij|accu|stroom/i,/buiten|regen|tuin/i],x:[
 ['Wat voor cellen moeten erin?',0],['Kan het op mijn overdekte balkon?',1],['Kan ik het licht dimmen?',null],['Geen vraag over stroom.',null],['Welke batterij zit erin en kan het in de tuin?',null],['Welke batterij past erin?',null,false]]}
]};
export const stop=s=>!s.trim()||/\b(?:niet|geen|niets)\s+(?:naar|over|vraag|hoeveel)\b|\bvraag\s+niets\b|(?:^|[\s,])(?:en|én)(?=$|[\s,])/i.test(s);
