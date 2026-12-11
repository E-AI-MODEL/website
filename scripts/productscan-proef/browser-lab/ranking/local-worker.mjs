let model, currentRoute;
const abs = path => new URL(path, import.meta.url).href;
self.onmessage = async ({data:{route,system,user,grammar}}) => {
  const started=performance.now();
  try {
    if (!['minicpm5','granite-NL'].includes(route)) throw Error('Onbekend model');
    if (!model) {
      const {Wllama}=await import('./node_modules/@wllama/wllama/esm/index.js');
      model=new Wllama({default:abs('node_modules/@wllama/wllama/esm/wasm/wllama.wasm')},{suppressNativeLog:true});
      const opts={n_threads:1,n_gpu_layers:0,n_ctx:768};
      const url=abs('models/'+route+'.gguf');
      if (route==='granite-NL') await model.loadModel([await (await fetch(url)).blob()],opts);
      else await model.loadModelFromUrl(url,{...opts,useCache:true,connections:1,retries:0});
      currentRoute=route;
    }
    if(currentRoute!==route) throw Error('Gebruik een aparte worker per model');
    const ready=performance.now();
    if (grammar !== undefined && (typeof grammar !== 'string' || grammar.length > 200)) throw Error('Ongeldige uitvoergrammatica');
    const opts={max_tokens:grammar?12:24,temperature:0,top_k:1,...(grammar?{grammar}:{})};
    const result=route==='granite-NL'? await model.createChatCompletion({messages:[{role:'system',content:system},{role:'user',content:user}],...opts}) :
      await model.createCompletion({prompt:'<|im_start|>system\n'+system+'<|im_end|>\n<|im_start|>user\n'+user+'<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n',...opts});
    const text=result.choices?.[0]?.text??result.choices?.[0]?.message?.content??'';
    self.postMessage({text,loadMs:Math.round(ready-started),inferMs:Math.round(performance.now()-ready)});
  } catch(e) {self.postMessage({error:String(e)});}
};
