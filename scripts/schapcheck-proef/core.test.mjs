import assert from 'node:assert/strict';
import test from 'node:test';
import {parseTag,compare} from './core.mjs';
const a=parseTag('Pasta\n400 g\n€2,79\nMet klantenkaart 2 voor €4');
const b=parseTag('Pasta\n500 g\n€2,69\n€5,38/kg');
test('one pack and two packs without card',()=>{
  assert.equal(compare(a,b).winner,'b');
  assert.deepEqual(compare(a,b,{count:2}),{a:558,b:538,winner:'b',unit:'total'});
});
test('card flips the two-pack winner',()=>{
  assert.deepEqual(compare(a,b,{count:2,card:true}),{a:400,b:538,winner:'a',unit:'total'});
  assert.equal(compare(a,b,{count:2,card:null}),null);
  assert.equal(compare(a,b,{count:4,card:true}),null);
});
test('compare exact normalized unit prices',()=>{
  assert.deepEqual(compare(a,b,{basis:'unit'}),{a:698,b:538,winner:'b',unit:'kg'});
  assert.deepEqual(compare(a,b,{basis:'unit',count:2,card:true}),{a:500,b:538,winner:'a',unit:'kg'});
});
test('multipack volume and price in same line as unit price',()=>{
  const x=parseTag('Drank\n6×330 mL\n€4,50 | €2,27/l');
  assert.equal(x.quantity,1980);
  assert.equal(x.priceCents,450);
  assert.equal(compare(x,b,{basis:'unit'}),null);
});
test('ambiguous and malformed prices are not ranked',()=>{
  for(const sample of ['€2,69\n€2,79\n500 g','€2,7\n500 g','€2,\n500 g','€5,38/kg\n500 g','2,69 kg']){
    assert.equal(compare(a,parseTag(sample)),null,sample);
  }
});
test('unknown or mixed promo terms do not get a winner',()=>{
  for(const sample of ['2 voor €4 combineren toegestaan','2 voor €4 of 3 voor €5','2 voor €4 mix','2 voor €4 alleen met app','2 voor €4g','2 voor €4 bonus','2e halve prijs','2 voor 4,0']){
    assert.equal(compare(parseTag('500 g\n€2,79\n'+sample),b,{count:2,card:true}),null,sample);
  }
});
test('bare standalone amount and independent unit-price label',()=>{
  assert.deepEqual(parseTag('Pasta\n0,5 kg\n2,69\nPrijs per kg: €5,38'),b);
});
test('rounded unit prices do not hide an exact difference',()=>{
  assert.equal(compare({priceCents:100,quantity:999,unit:'g'},{priceCents:100,quantity:1000,unit:'g'},{basis:'unit'}).winner,'b');
});

test('Dutch unit words and decimal metric quantities normalize without floating-point drift',()=>{
  assert.equal(parseTag('1,005 kg\n€9,49').quantity,1005);
  assert.equal(parseTag('400 gram\n€2,79').quantity,400);
  assert.equal(parseTag('1,5 liter\n€1,79').quantity,1500);
  assert.equal(parseTag('€1,50\n0,4 liter').priceCents,150);
});

test('a bare whole euro amount may be a clipped decimal', () => {
  assert.equal(parseTag('500 g\n€3').priceCents, null);
  assert.equal(parseTag('500 g\n€3,-').priceCents, 300);
  assert.equal(parseTag('500 g\n€3,00').priceCents, 300);
});
