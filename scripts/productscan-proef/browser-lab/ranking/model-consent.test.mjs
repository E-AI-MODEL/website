import test from 'node:test';
import assert from 'node:assert/strict';
import {createLocalModelSession} from './model-consent.mjs';
const m=()=>({rank:async ids=>ids.reverse()});
test('geen download of inferentie voor toestemming; warme cache vereist alleen inschakelen',async()=>{
  let reads=0,downloads=0;
  const session=createLocalModelSession({prepareCached:async()=>{reads++;return m();},downloadAndPrepare:async()=>{downloads++;return m();}});
  assert.equal(await session.rank(['a','b']),null);
  assert.equal(await session.downloadFromClick(),'uit');
  assert.deepEqual([reads,downloads],[0,0]);
  assert.equal(await session.enableFromClick(),'gereed');
  assert.deepEqual(await session.rank(['a','b']),['b','a']);
  assert.deepEqual([reads,downloads],[1,0]);
});
test('lege cache vraagt nieuwe, expliciete download; dubbel tikken start niet dubbel',async()=>{
  let downloads=0;
  const session=createLocalModelSession({prepareCached:async()=>null,downloadAndPrepare:async()=>{downloads++;return m();}});
  assert.equal(await session.enableFromClick(),'download-nodig');
  assert.equal(await session.enableFromClick(),'download-nodig');
  assert.equal(downloads,0);
  const a=session.downloadFromClick(),b=session.downloadFromClick();
  assert.equal(a,b);
  assert.equal(await a,'gereed');
  assert.equal(downloads,1);
});
test('weigering, verloren cache of fout veroorzaakt nooit automatisch een herdownload',async()=>{
  let downloads=0;
  const session=createLocalModelSession({prepareCached:async()=>null,downloadAndPrepare:async()=>{downloads++;throw Error('quota');}});
  assert.equal(await session.enableFromClick(),'download-nodig');
  assert.equal(await session.downloadFromClick(),'mislukt');
  assert.equal(await session.enableFromClick(),'mislukt');
  session.disable();
  assert.equal(await session.enableFromClick(),'download-nodig');
  assert.equal(downloads,1);
});
test('stop tijdens download breekt af en laat laat teruggekomen model niet toe',async()=>{
  let finish,signal,disposed=0;
  const session=createLocalModelSession({prepareCached:async()=>null,downloadAndPrepare:(o)=>{signal=o.signal;return new Promise(f=>{finish=f;});},dispose:()=>{disposed++;}});
  await session.enableFromClick();
  const work=session.downloadFromClick();await Promise.resolve();
  session.disable();
  assert.equal(signal.aborted,true);
  finish(m());
  assert.equal(await work,'uit');
  assert.equal(await session.rank(['a']),null);
  assert.equal(disposed,1);
});
test('een rangschikking die pas na uitzetten terugkomt wordt weggegooid',async()=>{
  let finish;
  const session=createLocalModelSession({prepareCached:async()=>({rank:()=>new Promise(f=>{finish=f;})}),downloadAndPrepare:async()=>m()});
  await session.enableFromClick();
  const work=session.rank(['a','b']);
  session.disable();finish(['b','a']);
  assert.equal(await work,null);
});
test('opnieuw inschakelen brengt een eerdere rangschikking niet terug',async()=>{
  let finish;
  const same={rank:()=>new Promise(f=>{finish=f;})};
  const session=createLocalModelSession({prepareCached:async()=>same,downloadAndPrepare:async()=>same});
  await session.enableFromClick();
  const work=session.rank(['a']);
  session.disable();await session.enableFromClick();finish(['a']);
  assert.equal(await work,null);
});
