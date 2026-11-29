import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
const local = new URL('./', import.meta.url);
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const extract = h => {
 const constants=h.match(/const G=[^\n;]+;/)?.[0];
 const defaults=h.match(/model:\{disk:[\d.]+,bulge:[\d.]+,halo:[\d.]+,sigma:[\d.]+\}/)?.[0];
 const a=h.indexOf('function nfwF('),b=h.indexOf('function recalcOmega(',a);
 assert(constants && defaults && a>=0 && b>a,'Cannot extract original functions');
 return constants+'\nconst state={'+defaults+'};\n'+h.slice(a,b);
};
const html = process.argv[2] ? fs.readFileSync(process.argv[2],'utf8') : null;
const src = html===null ? fs.readFileSync(new URL('source-extract.js',local),'utf8') : extract(html);
const expectedHash='6d6ba548fc91c8211925a165d9ae1468dbf7318adcfd1ee04907b3e0a87fdaa0';
assert.equal(sha(src),expectedHash,'Unreviewed source change: freeze new extract separately');
const fixture=JSON.parse(fs.readFileSync(new URL('fixture.json',local)));
const observed=Object.values(fixture).flatMap(s=>s.map(row=>row[0]));
const oldR=[...new Set([...Array.from({length:191},(_,i)=>1+i*.1),8.2,...observed])].sort((a,b)=>a-b);
assert.equal(oldR.length,200);
const base=[6.8,1,1.12,35];
const fixed=[['default',...base],['low_disk',2,1,1.12,35],['high_disk',9,1,1.12,35],['low_bulge',6.8,.2,1.12,35],['high_bulge',6.8,2.2,1.12,35],['low_halo',6.8,1,.2,35],['high_halo',6.8,1,2,35],['combined_low',2,.2,.2,15],['combined_high',9,2.2,2,65]];
const ranges=[[2,9],[.2,2.2],[.2,2],[15,65]];
const seed=20261129;
let state=seed>>>0;
const random=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296};
const spread=()=>[.5,1,8.2,20,...Array.from({length:44},()=>.5+19.5*random())].sort((a,b)=>a-b);
const cases=fixed.map(([id,...params])=>({id,group:'baseline',params,radii:oldR}));
for(let n=0;n<16;n++)cases.push({id:`corner_${n}`,group:'corners',params:ranges.map((r,i)=>r[(n>>i)&1]),radii:spread()});
for(let n=0;n<64;n++)cases.push({id:`random_${n}`,group:'random',params:ranges.map(([a,b])=>a+(b-a)*random()),radii:spread()});
const changes={
 original:null,
 disk_scale:['a=2.6','a=2.86'],bulge_scale:['R+.6','R+.66'],halo_norm:['nfwF(10)*R','nfwF(9)*R'],total_missing_bulge:['disk+bulge+halo','disk+halo'],period_scale:['v*KM_MYR','v*KM_MYR*1.01'],q_scale:['3.36*G*Sigma','3.50*G*Sigma'],shared_G:['G=4.30091e-6','G=4.30091e-5'],
 disk_mass_0p1pct:['state.model.disk*1e10','state.model.disk*1.001e10'],halo_scale_0p1pct:['210*Math.cbrt','210.21*Math.cbrt'],period_1ppm:['v*KM_MYR','v*KM_MYR*1.000001'],period_2ppm:['v*KM_MYR','v*KM_MYR*1.000002'],q_0p2pct:['3.36*G*Sigma','3.36672*G*Sigma'],
 interaction:['let disk=G*md','let disk=G*md*(state.model.disk>8&&state.model.halo<.4?1.01:1)']
};
const run=(src)=>{const c=vm.createContext({});vm.runInContext(src+';globalThis.api={state,vParts,orbitPeriod,toomreQ};',c);return cases.map(({id,group,params,radii})=>{const [disk,bulge,halo,sigma]=params;Object.assign(c.api.state.model,{disk,bulge,halo,sigma});return {id,group,params,rows:radii.map(r=>({r,...c.api.vParts(r),period_myr:c.api.orbitPeriod(r),q:c.api.toomreQ(r)}))}})};
const out={};for(const [name,pair] of Object.entries(changes)){if(pair)assert(src.includes(pair[0]),`Missing mutation target ${name}`);out[name]=run(pair?src.replace(...pair):src)}
console.log(JSON.stringify({source_sha256:sha(src),html_sha256:html===null?null:sha(html),source_mode:html===null?'connector_extracted':'local_html_extracted',seed,variants:out}));
