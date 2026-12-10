import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyFront} from './front-label.mjs';
test('exacte voornaam geeft alleen vraag-ID’s; geen variant, antwoord of bron',()=>{
  const front=classifyFront({text:'Robijn\nColor\nwasmiddel',confidence:91});
  assert.deepEqual(front,{kind:'family',label:'Robijn Color',questions:['kleurwas','temperatuur']});
  assert.ok(Object.isFrozen(front.questions));
});
test('gokwerk, lage OCR-zekerheid, lookalikes, variantconflicten en geneesmiddelen blijven dicht',()=>{
  for(const text of ['Robjn Color','Alleen Color','Robijn Color Morgenfris','Robijn Color wasverzachter','Robijn Color wit','Robijn Color Paracetamol','Robijn Color 500 mg','Robijn was Color']){
    assert.equal(classifyFront({text,confidence:95}).kind,'unknown',text);
  }
  assert.equal(classifyFront({text:'Robijn Color',confidence:64.9}).kind,'unknown');
});
