import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyFront,hasReadableFrontText,readFrontCue} from './front-label.mjs';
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

test('Neutral toont uitsluitend een naam bij leesbare variantaanduiding',()=>{
  for(const [text,label] of [
    ['Neutral 0%\nColour Wash','Neutral Kleur'],
    ['Neutral Vloeibaar Wasmiddel Kleur','Neutral Kleur'],
    ['Neutral White Wash','Neutral Wit'],
    ['Neutral Vloeibaar Wasmiddel Wit','Neutral Wit']
  ]){
    const value=classifyFront({text,confidence:91});
    assert.deepEqual(value,{kind:'family',label,questions:[]});
    assert.ok(Object.isFrozen(value)&&Object.isFrozen(value.questions));
  }
});
test('neutral is geen variantbewijs bij één woord, tegenstrijdige tekst of afwijkende verpakking',()=>{
  for(const text of ['Neutral', 'Neutral Vloeibaar Wasmiddel', 'NeutraI Colour Wash',
    'Neutral Colour White Wash', 'Neutral White Wash Colour',
    'Neutral Colour Wash White Wash', 'Neutral Robijn Colour Wash', 'Neutral Colour Wash navulling',
    'Neutral White Wash wasverzachter','Neutral Colour Wash 500 mg']){
    assert.equal(classifyFront({text,confidence:99}).kind,'unknown',text);
  }
  assert.equal(classifyFront({text:'Neutral Colour Wash',confidence:64.9}).kind,'unknown');
});


test('leesbare tekst bewijst geen variant en sluit barcodes zonder woorden uit',()=>{
  assert.equal(hasReadableFrontText({text:'Proefmerk Appelsap',confidence:91}),true);
  assert.equal(classifyFront({text:'Proefmerk Appelsap',confidence:91}).kind,'unknown');
  for(const [text,confidence] of [['08710447487990',98],['Il I 1 I',98],['Sap Sap',99],['Proefmerk Appelsap',64],['x'.repeat(401),99]]){
    assert.equal(hasReadableFrontText({text,confidence}),false);
  }
});

test('onbevestigde cue is beperkt tot een letterlijk gelezen drankaanduiding',()=>{
  const read=(text,confidence=98)=>readFrontCue({text,confidence});
  assert.equal(read('Testmerk Appelsap 330 ml'),'appelsap');
  for(const sample of ['Appelsap','Appelsap smaak','Geen appelsap','Testmerk appel sap',
    'Geneesmiddel met appelsap','Testmerk appelsap 500 mg','Merknaam Druivensap'])assert.equal(read(sample),null,sample);
  assert.equal(read('Testmerk Appelsap',84),null);
});
