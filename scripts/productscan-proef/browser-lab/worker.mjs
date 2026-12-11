const root=new URL('./',import.meta.url);
const abs=p=>new URL(p,root).href;
let model, processImage, w;
self.onmessage=async({data:d})=>{
  const started=performance.now();
  try {
    if(d.route==='qwen'||d.route==='qwen35'||d.route==='euro') {
      if(!w) {
        const {Wllama}=await import('./node_modules/@wllama/wllama/esm/index.js');
        w=new Wllama({default:abs('node_modules/@wllama/wllama/esm/wasm/wllama.wasm')},{suppressNativeLog:true});
        const url=abs(d.route==='euro'?'models/euro.gguf':d.route==='qwen35'?'models/qwen35.gguf':'models/qwen.gguf');
        const options={n_threads:1,n_gpu_layers:0,n_ctx:768};
        if(d.route==='euro') await w.loadModelFromUrl(url,{...options,useCache:true,connections:1,retries:0});
        else {
          const resp=await fetch(url);
          if(!resp.ok)throw Error('Gewichten ontbreken');
          await w.loadModel([await resp.blob()],options);
        }
      }
      const ready=performance.now();
      const p='<|im_start|>system\nGeef alleen de letter A, B of C.<|im_end|>\n<|im_start|>user\nWelke vraag past bij deze tekst op een fictief wasmiddeletiket? A: Voor welke waskleur? B: Op welke temperatuur? C: Onvoldoende gegevens. Kies A bij bonte of witte was, B bij een temperatuur en anders C.\n'+(d.legacy?'':'Voorbeelden: \'alleen wit en licht\' = A, \'wassen bij 40 °C\' = B, \'750 milliliter\' = C. Antwoord met precies één hoofdletter.\n')+'Etikettekst: '+d.text+'<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n';
      const response=d.route==='euro'?await w.createChatCompletion({messages:[
        {role:'system',content:'Geef alleen de letter A, B of C.'},
        {role:'user',content:p.split('<|im_start|>user\n')[1].split('<|im_end|>')[0]}],max_tokens:5,temperature:0,top_k:1}):
        await w.createCompletion({prompt:p,max_tokens:5,temperature:0,top_k:1});
      const text=response.choices?.[0]?.text??response.choices?.[0]?.message?.content??'';
      self.postMessage({text,loadMs:Math.round(ready-started),inferMs:Math.round(performance.now()-ready)});
    } else if(d.route==='e5') {
      const t=await import('./transformers-local.mjs');
      t.env.allowRemoteModels=false;t.env.allowLocalModels=true;
      t.env.localModelPath=abs('models/');
      t.env.backends.onnx.wasm.wasmPaths=abs('node_modules/onnxruntime-web/dist/');
      t.env.backends.onnx.wasm.numThreads=1;
      if(!model) model=await t.pipeline('feature-extraction','e5',{dtype:'q8',device:'wasm'});
      const ready=performance.now();
      const anchors=['soort wasgoed, donker of licht, gekleurde textiel, witte kleding',
        'hoe warm kan ik wassen, wastemperatuur, aantal graden Celsius',
        'alleen verpakking, inhoud, aantal doses of marketing; geen waskleur of wastemperatuur'];
      const vec=(await model(['query: '+d.text,...anchors.map(a=>'passage: '+a)],{pooling:'mean',normalize:true})).tolist();
      const scores=anchors.map((_,i)=>vec[0].reduce((sum,value,j)=>sum+value*vec[i+1][j],0));
      const text='ABC'[scores.indexOf(Math.max(...scores))];
      self.postMessage({text,scores:scores.map(x=>+x.toFixed(5)),loadMs:Math.round(ready-started),inferMs:Math.round(performance.now()-ready)});
    } else if(d.route==='vision') {
      const t=await import('./transformers-local.mjs');
      t.env.allowRemoteModels=false;t.env.allowLocalModels=true;
      t.env.localModelPath=abs('models/');
      t.env.backends.onnx.wasm.wasmPaths=abs('node_modules/onnxruntime-web/dist/');
      t.env.backends.onnx.wasm.numThreads=1;
      if(!model) {
        processImage=await t.AutoProcessor.from_pretrained('smol');
        model=await t.AutoModelForVision2Seq.from_pretrained('smol',{dtype:'q8',device:d.device});
      }
      const ready=performance.now();
      const image=await t.RawImage.fromBlob(d.image);
      const messages=[{role:'user',content:[{type:'image'},{type:'text',text:d.front?'Read the brand, variant, and the number of washes printed near the bottom. Do not guess missing details.':'Read the exact large text on this label. Copy the text only.'}]}];
      const prompt=processImage.apply_chat_template(messages,{add_generation_prompt:true});
      const inputs=await processImage(prompt,[image],{do_image_splitting:false});
      const ids=await model.generate({...inputs,max_new_tokens:d.front?40:18,do_sample:false});
      const text=processImage.batch_decode(ids.slice(null,[inputs.input_ids.dims[1],null]),{skip_special_tokens:true})[0];
      self.postMessage({text,loadMs:Math.round(ready-started),inferMs:Math.round(performance.now()-ready)});
    } else throw Error('Onbekende route');
  } catch(e) {self.postMessage({error:String(e),stack:String(e?.stack||'').split('\n').slice(0,4),elapsedMs:Math.round(performance.now()-started)});}
};
