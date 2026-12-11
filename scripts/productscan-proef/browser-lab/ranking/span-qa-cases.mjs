export const groups={
 calibration:[
 ['ovenwant','Tot welke temperatuur is de want bruikbaar?','Hittebestendig tot 220 graden. Blauw.','220 graden',/\d+\s*graden/i],
 ['ovenwant','Tot welke temperatuur is de want bruikbaar?','Katoen met een blauwe rand.',null,/\d+\s*graden/i],
 ['snoeischaar','Hoe dik mogen de takken maximaal zijn?','Schaar voor takken tot 18 mm. Messing sluiting.','18 mm',/\d+\s*mm/i],
 ['snoeischaar','Hoe dik mogen de takken maximaal zijn?','Lengte handvat: 140 mm. Maximale takdikte niet vermeld.',null,/\d+\s*mm/i],
 ['viltstift','Hoeveel stiften bevat de doos?','Een doos met 12 stiften. Watervaste inkt.','12 stiften',/\d+\s*stiften/i],
 ['viltstift','Hoeveel stiften bevat de doos?','Met watervaste inkt, zonder vermelding van het aantal.',null,/\d+\s*stiften/i]
 ],
 holdout:[
 ['brillendoos','Van welk materiaal is de voering?','Binnenkant bekleed met fluweel. Harde buitenkant.','fluweel',/fluweel|vilt/i],
 ['brillendoos','Van welk materiaal is de voering?','Stevige behuizing van aluminium. Voor smalle monturen.',null,/fluweel|vilt/i],
 ['brillendoos','Van welk materiaal is de voering?','Vilt aan de buitenzijde. De voering is niet gespecificeerd.',null,/fluweel|vilt/i],
 ['gieter','Hoeveel water kan er in de gieter?','De kan kan met 4 liter worden gevuld. Lange tuit.','4 liter',/\d+\s*l(?:iter)?\b/i],
 ['gieter','Hoeveel water kan er in de gieter?','Lengte tuit 25 centimeter. De inhoud staat niet op het etiket.',null,/\d+\s*l(?:iter)?\b/i],
 ['gieter','Hoeveel water kan er in de gieter?','Afgebeeld met een emmer van 8 liter. Inhoud gieter onbekend.',null,/\d+\s*l(?:iter)?\b/i],
 ['strandmat','Hoe lang is de mat als je hem uitrolt?','Uitgerold meet de mat 180 cm in de lengterichting. Breedte 90 cm.','180 cm',/\d+\s*cm/i],
 ['strandmat','Hoe lang is de mat als je hem uitrolt?','Hoogte van de rugsteun 45 cm.',null,/\d+\s*cm/i],
 ['strandmat','Hoe lang is de mat als je hem uitrolt?','Opgevouwen 35 cm lang. Uitgerolde lengte onbekend.',null,/\d+\s*cm/i],
 ['oplaadlamp','Hoe lang duurt volledig opladen?','Vol na 90 minuten opladen. Lichtsterkte 40 lumen.','90 minuten',/\d+\s*(?:minuten|uur)/i],
 ['oplaadlamp','Hoe lang duurt volledig opladen?','Brandt 6 uur op een volle batterij.',null,/\d+\s*(?:minuten|uur)/i],
 ['oplaadlamp','Hoe lang duurt volledig opladen?','Vermelde gebruiksduur 3 uur. Laadtijd staat niet op de doos.',null,/\d+\s*(?:minuten|uur)/i]
 ]};
