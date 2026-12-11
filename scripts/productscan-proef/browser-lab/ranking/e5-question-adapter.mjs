import {createVerifiedQuestionModel} from './mmarco-consent-adapter.mjs';

export const revision='761b726dd34fb83930e26aab4e9ac3899aa1fa78';
export const assetPrefix='/productscan-e5-proef/'+revision+'/';
export const cacheName='productscan-e5-proef:'+revision;
export const assets=Object.freeze({
  // Exact bytes are set from the pinned export.
  'tokenizer_config.json':[443,'a1d6bc8734a6f635dc158508bef000f8e2e5a759c7d92f984b2c86e5ff53425b'],
  'tokenizer.json':[17082730,'0b44a9d7b51c3c62626640cda0e2c2f70fdacdc25bbbd68038369d14ebdf4c39'],
  'onnx/model_int8.onnx':[118054593,'4d24e2bc01a447951524466ef533e52944bf48509e6552810bcee1a2711cb02c'],
});

const examples=Object.freeze({
  smaak:['smaak van groene appel','zwarte druiven','fruitige smaak'],
  hoeveelheid:['inhoud van de fles','330 milliliter','een halve liter'],
  bruis:['bruisende frisdrank','met koolzuur','zonder bubbels'],
  bewaren:['gekoeld bewaren na openen','na opening in de koelkast','op kamertemperatuur bewaren']
});

function pooled(outputs,mask){
  const [count,length,width]=outputs.dims, result=[];
  if(mask.length!==count*length)throw Error('Onverwacht E5-masker');
  for(let n=0;n<count;n++){
    const row=new Float64Array(width);
    for(let i=0;i<length;i++){
      if(!mask[n*length+i])continue;
      for(let j=0;j<width;j++)row[j]+=outputs.data[(n*length+i)*width+j];
    }
    const norm=Math.hypot(...row);
    if(!norm)throw Error('Lege E5-representatie');
    result.push(row.map(x=>x/norm));
  }
  return result;
}
const similarity=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);

export function createE5QuestionModel(resolveInput,variant,onSyntheticScores){
  let passages;
  return createVerifiedQuestionModel(resolveInput,{assets,assetPrefix,cacheName,onSyntheticScores,async score({ids,resolved,tokenize,model,ort}){
    async function encode(strings){
      const inputs=tokenize(strings,{padding:true,truncation:true,max_length:128,return_token_type_ids:true});
      const feed=Object.fromEntries(model.inputNames.map(name=>{
        const i=inputs[name];if(!i)throw Error('Onverwachte modelinvoer');
        return [name,new ort.Tensor(i.type,i.data,i.dims)];
      }));
      const output=await model.run(feed);
      return pooled(output[model.outputNames[0]],inputs.attention_mask.data);
    }
    if(!ids.every(id=>Object.hasOwn(examples,id)))return null;
    const descriptions=ids.flatMap(id=>variant==='examples'?examples[id]:[resolved.questions[id]]);
    const key=JSON.stringify(descriptions);
    if(passages?.key!==key)passages={key,value:await encode(descriptions.map(s=>'passage: '+s))};
    const [label]=await encode(['query: '+resolved.label]);
    return ids.map((_,i)=>variant==='examples'
      ?Math.max(...passages.value.slice(i*3,i*3+3).map(v=>similarity(label,v)))
      :similarity(label,passages.value[i]));
  }});
}
