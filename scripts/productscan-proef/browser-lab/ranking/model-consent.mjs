// Lifecycle for one pinned local model revision. The runtime adapter owns I/O;
// prepareCached must not fetch, and downloadAndPrepare runs only after a click.
export function createLocalModelSession({prepareCached,downloadAndPrepare,dispose=()=>{}}) {
  if(typeof prepareCached!=='function'||typeof downloadAndPrepare!=='function') {
    throw new TypeError('Lokale modeladapters vereist');
  }
  let state='uit', model=null, task=null, controller=null, epoch=0;
  const release=value=>{try {Promise.resolve(dispose(value)).catch(()=>{});} catch {}};
  function begin(action) {
    const run=new AbortController();
    controller=run;
    state='bezig';
    task=Promise.resolve().then(async()=>{
      if(run.signal.aborted)return 'uit';
      const value=await action({signal:run.signal});
      if(controller!==run||run.signal.aborted){if(value)release(value);return 'uit';}
      if(!value){state='download-nodig';return state;}
      if(typeof value.rank!=='function'){release(value);throw new TypeError('Geen model');}
      model=value;
      state='gereed';
      return state;
    }).catch(()=>{
      if(controller!==run||run.signal.aborted)return 'uit';
      state='mislukt';
      return state;
    }).finally(()=>{if(controller===run){task=null;controller=null;}});
    return task;
  }
  return Object.freeze({
    status:()=>state,
    enableFromClick() {
      if(task)return task;
      if(state!=='uit')return Promise.resolve(state);
      return begin(prepareCached);
    },
    downloadFromClick() {
      if(task)return task;
      if(state!=='download-nodig'&&state!=='mislukt')return Promise.resolve(state);
      return begin(downloadAndPrepare);
    },
    async rank(ids) {
      if(!model||state!=='gereed')return null;
      const current=model, generation=epoch;
      try {
        const output=await current.rank([...ids]);
        return current===model&&generation===epoch?output:null;
      } catch{return null;}
    },
    disable() {
      epoch++;
      controller?.abort();
      controller=null;task=null;
      const old=model;model=null;state='uit';
      if(old)release(old);
    },
  });
}
