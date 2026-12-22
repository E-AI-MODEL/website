import test from 'node:test';
import assert from 'node:assert/strict';
import {pair} from './paired-runner.mjs';
import {cases} from '../browser-lab/ranking/label-frames.mjs';
const seed=()=>['scherp','klein'].flatMap(scene=>cases.map(([id,name,detail,expected],i)=>({
  id,scene,expected,frameSha256:i.toString(16).repeat(64),read:name+' '+detail,
  transcript:name+' '+detail,actual:{allowed:expected!=='exclude',rule:expected,model:expected}
})));
const raw=r=>JSON.stringify({result:r,version:'158.0.8127.0',unexpected:[]});
test('exacte beeldparen krijgen een gezamenlijke score zonder uitgelezen tekst',()=>{
  const p=pair(raw(seed()),raw(seed()));
  assert.equal(p.observations,16);
  assert.equal(p.byScene.scherp.ocr.exact,8);
  assert.equal(p.byScene.klein.vision.exact,8);
  assert.ok(!JSON.stringify(p).includes('Appelsap'));
});
test('één gewijzigd frame of ontbrekend geval stopt de vergelijking',()=>{
  const changed=seed();
  changed[0].frameSha256='f'.repeat(64);
  assert.throws(()=>pair(raw(seed()),raw(changed)),/Beeldpaar ontbreekt of wijkt af/);
  assert.throws(()=>pair(raw(seed()),raw(seed().slice(1))));
});
