import test from 'node:test';
import assert from 'node:assert/strict';
import {appointments,changes,eventFile,questions,reply} from './core.mjs';
const now=new Date(2026,11,10,9);
test('geen afspraak voor een afgelaste training',()=>assert.deepEqual(
 appointments('Vandaag om 19:00 vervalt. Morgen om 10:30 ingang B.',now).map(x=>[x.date,x.time]),[['2026-12-11','10:30']]));
test('verzin geen datum of tijd',()=>{
 for (const s of ['31 februari om 10:00','2026-02-31 om 10:00','Misschien morgen om 19:30','Morgen lukt niet.','Morgen ga ik verder met dit stuk.'])
  assert.deepEqual(appointments(s,now),[]);
 assert.equal(appointments('Morgen om 10:30 verzamelen en 11:00 starten',now)[0].time,'');
});
test('toon gewijzigde regels en laat identieke voorwaarden weg',()=>assert.deepEqual(
 changes('€24,50. Opzegtermijn: één maand.','€29,00. Opzegtermijn: één maand.'),
 {removed:['€24,50.'],added:['€29,00.']}));
test('antwoord bevat uitsluitend ingevulde punten',()=>{
 assert.deepEqual(questions('Wanneer? Hoe laat? Doei.'),['Wanneer?','Hoe laat?']);
 assert.equal(reply(['Ik kan zaterdag.','', 'Rond 11 uur.']),'Ik kan zaterdag.\n\nRond 11 uur.');
});
test('agenda-export bevat bevestigde datum en tijd, en ontsnapt tekstvelden',()=>{
 const result=eventFile({date:'2026-12-11',time:'10:30',title:'Afspraak; bij B',uid:'test',now});
 assert.match(result,/DTSTART:20261211T103000/);
 assert.match(result,/SUMMARY:Afspraak\\; bij B/);
 assert.throws(()=>eventFile({date:'2026-12-11',time:'24:00',title:'Afspraak',uid:'test',now}));
});
