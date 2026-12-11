import {createVerifiedQuestionModel} from './mmarco-consent-adapter.mjs';
export const revision='ef4006e4379d06c1d1d78e95315d32cd06785e63';
export const assetPrefix='/productscan-nli-proef/'+revision+'/';
export const cacheName='productscan-nli-proef:'+revision;
export const assets=Object.freeze({
  'config.json':[1061,'6fa26b4513097fd276f824ee3eedb695eff1f96b992d2df5fcff85b6a33990a0'],
  'tokenizer_config.json':[492,'64c74bfe22b045501100885982d45e3280d33fd17e8ea576cdca4988e10a6ad9'],
  'tokenizer.json':[16316151,'e23095eb61ba944c7be3a5d3e8ec19e37ce7ced0daa03550bde03e83c21b3f8a'],
  'onnx/model_int8.onnx':[317250309,'0e00534691cac71d2a9a0319bce19df9d7c6f003acea00bef9967560584c1a77'],
});

const hypotheses=Object.freeze({
  smaak:'Deze tekst beschrijft hoe de drank smaakt.',
  hoeveelheid:'Deze tekst noemt de hoeveelheid drank in de verpakking.',
  bruis:'Deze tekst zegt of er bubbels in de drank zitten.',
  bewaren:'Deze tekst vertelt hoe je de drank na openen bewaart.'
});
function entailment(config){
  const mapping=config?.id2label;
  const entry=Object.entries(mapping??{}).find(([,v])=>v.toLowerCase()==='entailment');
  if(!entry||Object.keys(mapping).length!==3)throw Error('Geen entailment-label');
  const id=Number(entry[0]);
  if(!Number.isInteger(id)||id<0||id>2)throw Error('Ongeldig entailment-label');
  return id;
}
export function createNliQuestionModel(resolveInput,onSyntheticScores,{ephemeralFixture=false}={}){
  return createVerifiedQuestionModel(resolveInput,{assets,assetPrefix,cacheName,onSyntheticScores,
    tokenizerExport:'DebertaV2Tokenizer',configure:entailment,
    ephemeralFixtureFiles:ephemeralFixture?['onnx/model_int8.onnx']:[],
    async score({ids,resolved,tokenize,model,ort,config}){
      if(ids.some(id=>!Object.hasOwn(hypotheses,id)))return null;
      const inputs=tokenize(ids.map(()=>resolved.label),{text_pair:ids.map(id=>hypotheses[id]),
        padding:true,truncation:true,max_length:128,return_token_type_ids:true});
      const feed=Object.fromEntries(model.inputNames.map(name=>{
        const i=inputs[name];if(!i)throw Error('Onverwachte modelinvoer');
        return [name,new ort.Tensor(i.type,i.data,i.dims)];
      }));
      const output=await model.run(feed);
      const scores=output[model.outputNames[0]];
      if(scores.dims[0]!==ids.length||scores.dims[1]!==3)return null;
      return ids.map((_,i)=>{
        const row=Array.from(scores.data.slice(i*3,i*3+3));
        const max=Math.max(...row),exp=row.map(v=>Math.exp(v-max));
        return exp[config]/exp.reduce((a,b)=>a+b,0);
      });
    }
  });
}
