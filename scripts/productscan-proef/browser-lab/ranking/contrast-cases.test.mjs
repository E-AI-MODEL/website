import test from 'node:test';
import assert from 'node:assert/strict';
import {topics,holdout} from './contrast-cases.mjs';
test('every topic has three positive and three contrast examples',()=>{
 const examples=Object.values(topics).flatMap(({positive,negative})=>{
  assert.equal(positive.length,3); assert.equal(negative.length,3);
  return [...positive,...negative];
 });
 assert.equal(new Set(examples).size,examples.length);
 assert.ok(holdout.every(row=>!examples.includes(row[2])));
});
test('all topics have two positive and two negative unseen phrasings',()=>{
 for(const a of Object.keys(topics)){
  const rows=holdout.filter(row=>row[0]===a);
  assert.equal(rows.filter(row=>row[3]===a).length,2);
  assert.equal(rows.filter(row=>row[3]===null).length,2);
  assert.ok(rows.every(row=>row[1]!==a&&Object.hasOwn(topics,row[1])));
 }
 assert.equal(new Set(holdout.map(row=>row[2])).size,holdout.length);
});
