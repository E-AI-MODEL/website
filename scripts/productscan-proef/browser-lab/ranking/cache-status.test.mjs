import test from 'node:test';
import assert from 'node:assert/strict';
import {createLocalModelSession,ModelStorageError} from './model-consent.mjs';
test('storage quota never triggers an automatic download or rank',async()=>{
 let downloads=0;
 const model=createLocalModelSession({prepareCached:async()=>null,downloadAndPrepare:async()=>{
   if(++downloads===1)throw new ModelStorageError({name:'QuotaExceededError'});
   return {rank:ids=>ids};
 }});
 assert.equal(await model.enableFromClick(),'download-nodig');
 assert.equal(await model.downloadFromClick(),'opslag-vol');
 assert.equal(await model.enableFromClick(),'opslag-vol');
 assert.equal(await model.rank(['vraag1','vraag2']),null);
 assert.equal(downloads,1);
 assert.equal(await model.downloadFromClick(),'gereed');
 assert.equal(downloads,2);
});
test('cache unavailable is not incorrectly called an out-of-space error',async()=>{
 const model=createLocalModelSession({prepareCached:async()=>{throw new ModelStorageError({name:'InvalidStateError'});},downloadAndPrepare:async()=>null});
 assert.equal(await model.enableFromClick(),'opslag-niet-beschikbaar');
 assert.equal(await model.rank(['vraag1','vraag2']),null);
 model.disable();
 assert.equal(model.status(),'uit');
});
test('no change to ordinary model failure',async()=>{
 const model=createLocalModelSession({prepareCached:async()=>{throw Error('bad model');},downloadAndPrepare:async()=>null});
 assert.equal(await model.enableFromClick(),'mislukt');
});
