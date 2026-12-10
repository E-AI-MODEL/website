import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planQuestions,questionOrder,getAnswer} from './product-route.mjs';

const opts={now:Date.parse('2026-12-10T00:00:00Z'),hosts:['fabrikant.example']};
const gtin='9501234567891';
const obs={gtin,label:'Voorbeeld Kleur 20'};
const record={gtin,label:obs.label,category:'wasmiddel',source:{
  state:'approved',expiresAt:opts.now+10000,url:'https://fabrikant.example/etiket',sha256:'f'.repeat(64),
  sections:{veiligheid:'Synthetische sectie V.',kleurwas:'Synthetische sectie K.',temperatuur:'Synthetische sectie T.'},
}};
const withCopy=mutate=>{const x=structuredClone(record);mutate(x);return x;};
const run=(o=obs,r=[record],p=opts)=>planQuestions(o,r,p);
test('matched label and code, answers come only from the same approved label',()=>{
  const result=run();
  assert.equal(result.route,'wasmiddel');
  assert.deepEqual(questionOrder(result,['temperatuur','veiligheid']),['veiligheid','temperatuur','kleurwas']);
  assert.deepEqual(getAnswer(result,'temperatuur'),{text:'Synthetische sectie T.',url:record.source.url,sha256:record.source.sha256});
  assert.equal(getAnswer(result,'hoeveelheid'),null);
});
test('unknown, duplicate or wrong GTIN/variant does not produce product questions',()=>{
  for(const result of [run({...obs,label:'Voorbeeld Wit 20'}),run({...obs,gtin:'9501234567899'}),run(obs,[]),run(obs,[record,record]),run({...obs,label:''})]) assert.equal(result.route,'onbekend');
});
test('medicine signal never falls back to household, even with valid barcode',()=>{
  for(const result of [run({...obs,medicineSignal:true}),run({...obs,rvg:'33451'}),run(obs,[withCopy(x=>x.category='geneesmiddel')])]) {
    assert.equal(result.route,'geneesmiddel');
    assert.deepEqual(questionOrder(result,['hoeveelheid']),[]);
    assert.equal(getAnswer(result,'hoeveelheid'),null);
  }
});
test('no product answer from pending, stale, unsafe or incomplete source',()=>{
  for(const change of [
    x=>x.source.state='pending',x=>x.source.expiresAt=opts.now,x=>x.source.url='https://other.example/x',
    x=>x.source.url='https://fabrikant.example/x?data=1',x=>x.source.sha256='not-a-hash',
    x=>delete x.source.sections.veiligheid,x=>x.source.sections.veiligheid='  '
  ]) assert.equal(run(obs,[withCopy(change)]).route,'onbekend');
});
test('model cannot add content, route or fake a plan',()=>{
  const one=run();
  assert.deepEqual(questionOrder(one,['malicious answer','kleurwas','kleurwas']),['veiligheid','kleurwas','temperatuur']);
  assert.deepEqual(questionOrder(one,{route:'geneesmiddel',text:'free response'}),one.questions);
  assert.deepEqual(questionOrder({...one},['kleurwas']),[]);
  assert.equal(getAnswer({...one},'kleurwas'),null);
});
