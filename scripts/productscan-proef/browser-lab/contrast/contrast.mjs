const output=document.querySelector('#result');
const route=new URLSearchParams(location.search).get('route');
const items=await fetch('./contrast-panel.json').then(r=>r.json());
document.querySelector('#go').onclick=async e=>{
  e.target.disabled=true;
  const results=[]; let error;
  const w=new Worker('./contrast-worker.mjs',{type:'module'});
  try {
    for(const {id,pair,label,question} of items) {
      const row=await new Promise((ok,no)=>{
        const t=setTimeout(()=>no(Error('Time-out')),110000);
        w.onmessage=e=>{clearTimeout(t);ok(e.data)};
        w.onerror=e=>{clearTimeout(t);no(Error(e.message))};
        w.postMessage({route,label,question});
      });
      results.push({id,pair,...row});
      output.textContent=JSON.stringify({results,route});
    }
  } catch(e) {error=String(e)}
  finally {w.terminate()}
  output.textContent=JSON.stringify({results,route,error});
  output.dataset.done='yes';
};
