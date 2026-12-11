import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {aggregate} from './ocr-runner.mjs';

const sample=()=>({
  version:'158.0.8127.0',unexpected:[],
  result:['inhoud','bruis','bewaren','smaak','geen-bruis','niet-bruisend','alcohol','onduidelijk']
    .flatMap((id,i)=>['scherp','klein','schuin','glans','afsnijding'].map(scene=>({
      id,scene,expected:['hoeveelheid','bruis','bewaren','smaak'][i]??'exclude',
      read:'RAW_TEXT',actual:{allowed:i===0||i===4,model:'hoeveelheid',reverse:'bruis',rule:null}
    })))
});
test('vers resultaat bevat exacte proefomvang, inhoudelijke fouten en hash maar geen ruwe tekst',()=>{
  const text=JSON.stringify(sample());
  const r=aggregate(text);
  assert.equal(r.observations,40);
  assert.equal(r.correctModel,5);
  assert.equal(r.correctRules,0);
  assert.equal(r.negativePasses,5);
  assert.equal(r.orderChanges,10);
  assert.equal(r.rawSha256,createHash('sha256').update(text).digest('hex'));
  assert.ok(!JSON.stringify(r).includes('RAW_TEXT'));
});
test('onvolledige, dubbele en afwijkende browserresultaten leveren geen bewijs op',()=>{
  for(const mutate of [s=>s.result.pop(),s=>s.result[1]=s.result[0],s=>s.unexpected=['/other']]){
    const s=sample();
    mutate(s);
    assert.throws(()=>aggregate(JSON.stringify(s)));
  }
});
