import {test} from 'node:test';
import assert from 'node:assert/strict';
import {panels,stop} from './intent-semantic-cases.mjs';
test('geen intentie, ontkenning en beide schrijfwijzen voor twee vragen blijven neutraal',()=>{
  for(const s of ['','Ik vraag niets over de opbergplek.','Handwas én dosering?','Handwas en dosering?','Handwas, én dosering?'])
    assert.equal(stop(s),true,s);
  assert.equal(stop('Kan ik hem naast de radiator zetten?'),false);
});
test('kalibratie en gereserveerde productfamilies hebben geen gezamenlijke voorbeelden',()=>{
  const keys=gs=>new Set(gs.flatMap(g=>g.x.concat(g.q.map(q=>[q])).map(x=>x[0]).filter(Boolean)));
  const base=keys(panels.calibration);
  assert.ok([...keys(panels.holdout)].every(x=>!base.has(x)));
  assert.equal(panels.holdout.flatMap(g=>g.x).length,18);
});
