import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {calibrate,decide,freeze} from './mmarco-threshold.mjs';
const ink=readFileSync(new URL('./mmarco-panel-v1.json',import.meta.url));
const p=JSON.parse(ink);
test('bevroren paneel met gescheiden productfamilies',()=>{
  assert.equal(createHash('sha256').update(ink).digest('hex'),freeze);
  const seen=new Set(p.calibration.map(c=>c.family));
  assert.equal(p.calibration.length,8);
  assert.equal(p.holdout.length,12);
  assert.equal(p.holdout.filter(c=>c.gold==='GEEN').length,4);
  assert(!p.holdout.some(c=>seen.has(c.family)));
});
test('ook bij een hoge score blijven bijna gelijke alternatieven onder de marge',()=>{
  const t={min:0,margin:1};
  assert.equal(decide(['A','B','C'],[7,6.9,-4],t),'GEEN');
  assert.equal(decide(['A','B','C'],[-1,-3,-4],t),'GEEN');
  assert.equal(decide(['A','B','C'],[3,1,-1],t),'A');
  assert.equal(decide(['A','B','C'],[3,1],t),null);
});
test('kalibratie accepteert geen onterechte selectie',()=>{
  const cases=[{id:'p',family:'a',options:['A','B','C'],gold:'A'},{id:'n',family:'b',options:['A','B','C'],gold:'GEEN'}];
  const raw=[{id:'p',layout:0,scores:[5,2,-2]},{id:'p',layout:1,scores:[-2,5,2]},{id:'n',layout:0,scores:[4,0,-1]},{id:'n',layout:1,scores:[-1,4,0]}];
  const r=calibrate(cases,raw);
  assert.deepEqual(r.threshold,{min:5,margin:3});
  assert.equal(r.metrics.both,2);
});
