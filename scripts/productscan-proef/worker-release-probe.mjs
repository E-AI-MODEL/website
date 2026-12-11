import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';

if(!process.argv[2]||!process.argv[3]) throw Error('Gebruik: node worker-release-probe.mjs EAIWORK_CHECKOUT PRODUCTSCAN_PACK_JSON');
const basis=resolve(process.argv[2]);
const core=await import(pathToFileURL(resolve(basis,'packages/core/src/index.ts')));
const gateway=await import(pathToFileURL(resolve(basis,'packages/gateway/src/gateway.ts')));
const pack=JSON.parse(readFileSync(process.argv[3],'utf8'));
assert.deepEqual(core.lintPack(pack),[]);
const atoms=Object.fromEntries(pack.atoms.map(a=>[a.id,a]));
const approval=atoms['a.scan.approval'];
const opens=[],closes=[],seen=[];
const provider={id:'model:local-test-double',openSession(){
 const i=opens.length+1;opens.push(i);
 return {answer:async capsule=>{seen.push({i,capsule});return {yes:1,invented:99};},close(){closes.push(i);}};
}};
const allowed={
 's.scan.source':['Synthetische bundel; geen echte verkooptekst of foto.'],
 's.scan.ocr.model':['Desktopsimulatie; telefoon niet uitgevoerd.'],
 's.scan.vision.model':['Desktopsimulatie; telefoon niet uitgevoerd.'],
 's.scan.model':['Brongebonden vragen gemeten; geen publicatiebesluit.']
};
let reads=[];
const broker={read(handle){reads.push(handle);assert.ok(Object.hasOwn(allowed,handle));return allowed[handle];}};
const state={
 'a.scan.ocr.model':{value:'yes',evidence:[],flags:[],lowered:[]},
 'a.scan.vision.model':{value:'no',evidence:[],flags:[],lowered:[]},
 'a.outside.private':{value:'DO-NOT-EXPOSE',evidence:[],flags:[],lowered:[]}
};
for(const [id,handle] of [['a.scan.source','s.scan.source'],['a.scan.ocr.model','s.scan.ocr.model'],['a.scan.vision.model','s.scan.vision.model'],['a.scan.model','s.scan.model']]){
 reads=[];
 const result=await gateway.executeAtomWorker(provider,atoms[id],state,broker);
 assert.equal(result.value,'yes');
 assert.equal(Object.hasOwn(result.probabilities,'invented'),false);
 assert.deepEqual(reads,[handle]);
 const capsule=seen.at(-1).capsule;
 assert.deepEqual(Object.keys(capsule).sort(),['context','inputs','options','question']);
 assert.deepEqual(capsule.context,allowed[handle]);
 assert.deepEqual(capsule.inputs,id==='a.scan.model'?{ocr_route:'yes',beeld_route:'no'}:{});
 for(const forbidden of [id,handle,'DO-NOT-EXPOSE',pack.pack]) assert.ok(!JSON.stringify(capsule).includes(forbidden));
}
assert.deepEqual(opens,[1,2,3,4]);assert.deepEqual(closes,opens);

const grants=approval.depends_on;
const run=(badId,badValue,badStatus,approve='yes')=>{
 const state=Object.fromEntries(grants.map(id=>[id,{value:id===badId?badValue:'yes'}]));
 state[approval.id]={value:approve};
 const statuses=Object.fromEntries(grants.map(id=>[id,{status:id===badId?badStatus:'checked'}]));
 return core.runRules(pack.rules,state,statuses);
};
let scenarios=0;
for(const id of grants){
 const target='R-release-'+id.slice('a.scan.'.length);
 for(const [value,status] of [['no','proven'],['unknown','unknown'],['yes','claim'],['yes','observed'],[undefined,'checked']]){
   const flags=run(id,value,status);
   assert.ok(flags.some(f=>f.rule===target&&f.flag==='critical'),id+' '+value+' '+status+' moet de vrijgave blokkeren');
   scenarios++;
 }
}
assert.deepEqual(run(),[]);
assert.deepEqual(run(grants[0],'no','proven','no'),[]);
console.log(JSON.stringify({pack:pack.version,localCapsules:seen.length,blockedCases:scenarios,controls:2,productionWorkersStarted:0}));
