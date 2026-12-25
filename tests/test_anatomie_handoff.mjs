import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
const script=readFileSync(new URL('../content/anatomie/atlas-links.js',import.meta.url),'utf8');
function execute(search, {ready=false, existingInput='', ids=['Malleus','Mandible']}={}) {
  const clicks=[]; const inputs=[]; let interval=()=>{}; let cancelled=false; let userInput;
  const input={value:existingInput,dispatchEvent:event=>inputs.push([event.type,input.value]),addEventListener:(_type,listener)=>{userInput=listener},removeEventListener:()=>{userInput=undefined}};
  const results={querySelectorAll:()=>ids.map(id=>({dataset:{part:id},click:()=>clicks.push(id)}))};
  const sandbox={location:{search},window:{__EAI_ANATOMY_UI_READY:ready}, URLSearchParams,Map,Array,Event,Date,
    document:{getElementById:id=>id==='searchInput'?input:results}, setInterval:fn=>{interval=fn;return 1},clearInterval:()=>{cancelled=true;interval=()=>{}}};
  runInNewContext(script,sandbox);
  return {clicks,inputs,input,ready(){sandbox.window.__EAI_ANATOMY_UI_READY=true},tick(){interval()},isCancelled(){return cancelled},userInput(){userInput?.({isTrusted:true})}};
}
let h=execute('?structure=mandible');h.tick();assert.equal(h.inputs.length,0);h.ready();h.tick();assert.deepEqual(h.inputs,[['input','onderkaak']]);h.tick();assert.deepEqual(h.clicks,['Mandible']);h.tick();assert.deepEqual(h.clicks,['Mandible']);assert(h.isCancelled());
for(const query of ['?structure=unknown','?structure=Mandible','?structure=mandible&structure=mandible','']){h=execute(query,{ready:true});h.tick();assert.deepEqual(h.clicks,[]);assert.deepEqual(h.inputs,[]);}
h=execute('?structure=mandible',{ready:true,ids:['Mandible_wrong','Other']});h.tick();assert.deepEqual(h.clicks,[]);
h=execute('?structure=mandible',{ready:true,existingInput:'dijbeen'});h.tick();assert.deepEqual(h.clicks,[]);assert.equal(h.input.value,'dijbeen');
h=execute('?structure=mandible');h.userInput();h.ready();h.tick();assert.deepEqual(h.clicks,[]);
for(const [part,query] of [['Humerus','opperarmbeen'],['Radius','spaakbeen'],['Ulna','ellepijp']])for(const side of ['r','l']){h=execute('?structure='+part.toLowerCase()+'-'+side,{ready:true,ids:[part+'.'+(side==='r'?'l':'r'),part+'.'+side]});h.tick();assert.deepEqual(h.inputs,[['input',query]]);assert.deepEqual(h.clicks,[part+'.'+side]);}
console.log('Allowlisted exact handoff: readiness, unsupported, duplicate, fuzzy mismatch, existing and active user input: PASS');
