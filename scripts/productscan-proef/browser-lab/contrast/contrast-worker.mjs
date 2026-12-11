const root=new URL('./',import.meta.url);
const abs=p=>new URL(p,root).href;
let model;
self.onmessage=async({data:{route,label,question}})=>{
  const started=performance.now();
  try {
    if(!['lfm3','minicpm5','granite-NL'].includes(route))throw Error('Onbekend model');
    if(!model){
      const {Wllama}=await import('./node_modules/@wllama/wllama/esm/index.js');
      model=new Wllama({default:abs('node_modules/@wllama/wllama/esm/wasm/wllama.wasm')},{suppressNativeLog:true});
      const opts={n_threads:1,n_gpu_layers:0,n_ctx:768};
      const url=abs('models/'+route+'.gguf');
      if(route==='granite-NL') await model.loadModel([await (await fetch(url)).blob()],opts);
      else await model.loadModelFromUrl(url,{...opts,useCache:true,connections:1,retries:0});
    }
    const ready=performance.now();
    const system='Gebruik alleen het etiket. Kopieer exact de kortste volledige tekst die antwoord geeft op de vraag. Is het antwoord niet zichtbaar? Schrijf precies ONBEKEND. Schrijf niets anders.';
    const user='Etiket: «'+label+'»\nVraag: '+question;
    const opts={max_tokens:28,temperature:0,top_k:1};
    const messages=[{role:'system',content:system},{role:'user',content:user}];
    const end=route==='lfm3'?'<think></think>':'<think>\n\n</think>\n\n';
    const result=route==='granite-NL'? await model.createChatCompletion({messages,...opts}):
      await model.createCompletion({prompt:'<|im_start|>system\n'+system+'<|im_end|>\n<|im_start|>user\n'+user+'<|im_end|>\n<|im_start|>assistant\n'+end,...opts});
    const text=result.choices?.[0]?.text??result.choices?.[0]?.message?.content??'';
    self.postMessage({text,loadMs:Math.round(ready-started),inferMs:Math.round(performance.now()-ready)});
  } catch(e) {self.postMessage({error:String(e)})}
};
