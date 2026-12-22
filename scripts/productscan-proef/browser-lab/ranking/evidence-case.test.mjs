import test from 'node:test';
import assert from 'node:assert/strict';
import {parseEvidence,cases,fixedEvidence} from './evidence-case.mjs';

test('proefmodel mag alleen één bekende categorie en letterlijke regel teruggeven',()=>{
 const lines=cases[0].lines;
 assert.deepEqual(parseEvidence('inhoud|330 ml',lines),{kind:'inhoud',line:1});
 assert.deepEqual(parseEvidence('GEEN',lines),{kind:null,line:null});
 assert.equal(parseEvidence('inhoud|350 ml',lines),null);
 assert.equal(parseEvidence('schatting|330 ml',lines),null);
 assert.equal(parseEvidence('inhoud|330 ml\nDat is een advies.',lines),null);
 assert.equal(parseEvidence('inhoud|330 ml',['330 ml','330 ml']),null);
});
test('twee toepasselijke regels leiden niet tot een voorgekozen vraag',()=>{
 assert.deepEqual(fixedEvidence(cases.find(x=>x.id==='multiple').lines),{kind:null,line:null});
});
