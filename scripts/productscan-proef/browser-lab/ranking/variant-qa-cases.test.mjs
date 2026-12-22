import test from 'node:test';
import assert from 'node:assert/strict';
import {cases,parse} from './variant-qa-cases.mjs';
test('alleen een enkel toegestaan regelnummer of expliciete onthouding',()=>{
 for(const [text,expected] of [[' 0 ',0],['1',1],['2',2],['',null],['12',null],['1. uitleg',null],['geen',null]])
  assert.equal(parse(text),expected);
});
test('omgekeerde volgorde houdt dezelfde betekenis en hetzelfde onthoudcriterium',()=>{
 assert.equal(cases.length,16);
 for(let i=0;i<cases.length;i+=2){
  const [a,b]=cases.slice(i,i+2);
  assert.equal(a.id,b.id);assert.equal(a.question,b.question);
  assert.deepEqual(a.lines,[...b.lines].reverse());
  assert.equal(b.expected,a.expected===0?0:3-a.expected);
 }
});
