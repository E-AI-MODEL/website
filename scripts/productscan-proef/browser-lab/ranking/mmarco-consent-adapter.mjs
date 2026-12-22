import {createLocalModelSession,ModelStorageError} from './model-consent.mjs';

export const revision='1427fd652930e4ba29e8149678df786c240d8825';
export const assetPrefix='/productscan-modelproef/'+revision+'/';
export const cacheName='productscan-modelproef:'+revision;
export const assets=Object.freeze({
  'tokenizer_config.json':[435,'e7fbfbfa6347b4e414c1cee50d142e2c2f9a895dad68b068ae83a8b564c3837e'],
  'tokenizer.json':[17082660,'62c24cdc13d4c9952d63718d6c9fa4c287974249e16b7ade6d5a85e7bbb75626'],
  'onnx/model_int8.onnx':[118620017,'1825907d6c1a9001ff78124780bbde20a614a8c3df3b63409cf3c72c6fe5c8b4'],
});

const runtime='/node_modules/onnxruntime-web/dist/';
const label='De houder is gemaakt van roestvrij staal. Laat na afloop volledig afkoelen.';
const questions=Object.freeze({materiaal:'Van welk materiaal is de houder?',kabel:'Hoe lang is de stroomkabel?'});
const decode=bytes=>JSON.parse(new TextDecoder().decode(bytes));
async function storage(operation){
  try{return await operation();}catch(cause){throw new ModelStorageError(cause);}
}

async function verified(response,[size,sha]) {
  if(!response?.ok||response.status!==200)return null;
  const bytes=await response.arrayBuffer();
  if(bytes.byteLength!==size)return null;
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  return Array.from(digest,x=>x.toString(16).padStart(2,'0')).join('')===sha?bytes:null;
}

// De resolver levert uitsluitend lokale tekst en een vaste vraagset. Geen zoekrequests.
export function createPinnedQuestionModel(resolveInput) {
  return createVerifiedQuestionModel(resolveInput,{assets,assetPrefix,cacheName,score:scorePairs});
}

export function createVerifiedQuestionModel(resolveInput,{assets,assetPrefix,cacheName,score,onSyntheticScores,ephemeralFixtureFiles=[],tokenizerExport='XLMRobertaTokenizer',configure}) {
  if(typeof resolveInput!=='function')throw new TypeError('Lokale invoerresolver vereist');
  async function prepare({signal},allowDownload) {
    const cache=await storage(()=>caches.open(cacheName)), payload=Object.create(null);
    const files=Object.entries(assets);
    // Ontbrekende bestanden eerst vaststellen; cachemodus haalt niets op.
    if(!allowDownload)for(const [file] of files)if(!await storage(()=>cache.match(assetPrefix+file)))return null;
    for(const [file,spec] of files) {
      signal.throwIfAborted();
      const path=assetPrefix+file;
      let bytes=await verified(await storage(()=>cache.match(path)),spec);
      if(!bytes){
        if(!allowDownload)return null;
        const response=await fetch(path,{signal,credentials:'omit',cache:'no-store',redirect:'error'});
        bytes=await verified(response,spec);
        if(!bytes)throw Error('Modelbestand wijkt af');
        signal.throwIfAborted();
        if(!ephemeralFixtureFiles.includes(file))await storage(()=>cache.put(path,new Response(bytes)));
      }
      payload[file]=bytes;
    }
    signal.throwIfAborted();
    const [tokenizers,ort]=await Promise.all([
      import('/node_modules/@huggingface/transformers/dist/transformers.min.js'),
      import(runtime+'ort.wasm.min.mjs'),
    ]);
    ort.env.wasm.numThreads=1;
    ort.env.wasm.wasmPaths=location.origin+runtime;
    const Tokenizer=tokenizers[tokenizerExport];
    if(typeof Tokenizer!=='function')throw Error('Tokenizer ontbreekt');
    const config=configure?.(decode(payload['config.json']));
    const tokenize=new Tokenizer(decode(payload['tokenizer.json']),decode(payload['tokenizer_config.json']));
    signal.throwIfAborted();
    const model=await ort.InferenceSession.create(payload['onnx/model_int8.onnx'],{executionProviders:['wasm']});
    return {
      async rank(ids){
        const resolved=resolveInput();
        if(!resolved||typeof resolved.label!=='string'||!resolved.label.trim()||resolved.label.length>300||
           !resolved.questions||ids.length<2||ids.length>6||new Set(ids).size!==ids.length||
           ids.some(id=>!Object.hasOwn(resolved.questions,id)||typeof resolved.questions[id]!=='string'||resolved.questions[id].length>120))return null;
        const scores=await score({ids,resolved,tokenize,model,ort,config});
        if(!Array.isArray(scores))return null;
        if(scores.length!==ids.length||scores.some(x=>!Number.isFinite(x)))return null;
        if(onSyntheticScores)onSyntheticScores(ids.map((id,i)=>[id,scores[i]]));
        return [...ids].sort((a,b)=>scores[ids.indexOf(b)]-scores[ids.indexOf(a)]);
      },
      release:()=>model.release()
    };
  }
  return createLocalModelSession({
    prepareCached: p=>prepare(p,false),
    downloadAndPrepare:p=>prepare(p,true),
    dispose: m=>m.release()
  });
}

export const createFixtureModel=()=>createPinnedQuestionModel(()=>({label,questions}));

async function scorePairs({ids,resolved,tokenize,model,ort}) {
        const inputs=tokenize(ids.map(id=>resolved.questions[id]),{text_pair:ids.map(()=>resolved.label),padding:true,truncation:true,max_length:128});
        const feed=Object.fromEntries(model.inputNames.map(name=>{
          const i=inputs[name];if(!i)throw Error('Onverwachte modelinvoer');
          return [name,new ort.Tensor(i.type,i.data,i.dims)];
        }));
        const output=await model.run(feed);
        return Array.from(output[model.outputNames[0]].data);
}
