import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const base=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const manifest={
  "fixture": [
    "wp1/fixture.json",
    "8c7b4d457a9525eb7cf65121f2a2d9a478d06967"
  ],
  "model": [
    "wp4e/results/results.json",
    "1d83e9f88fb04b6523e22650f3c91723f4dc3f49"
  ],
  "aip": [
    "wp5b/aip-candidate-results/aip-reconstruction.json",
    "5ed6476fb2eb5503198d33706af2eb1a5c6cb752"
  ],
  "irsa": [
    "wp5a/irsa-results/summary.json",
    "e0636a63ef61d819399c63caa1f0d9ed29dd5171"
  ],
  "diag": [
    "wp5b/aip-candidate-results/summary.json",
    "1cb216f2161ad490ac7171fdbc61c974b78a353e"
  ],
  "bootstrap": [
    "wp5b/aip-candidate-results/bootstrap-draws.json",
    "b8c96f2d770997ff993e75c8e0bd193ec7aa499c"
  ],
  "mock": [
    "wp6a/run-results/results.json",
    "e21f160fe7113586617dc904b55a2b84e87cbe9b"
  ],
  "orbit": [
    "wp6b/run-results/results.json",
    "1e6444fb3e1734a83a62848748d782fe61afdf8d"
  ],
  "df": [
    "wp6c/run-results/results.json",
    "82f7eb55bde1768b79706612819f562be2373441"
  ],
  "fire": [
    "wp6d/comparison.json",
    "5b3779a651c1061074eeb63c069b93c51d3fab83"
  ],
  "au": [
    "wp6d/au6-science-summary.json",
    "463ac73283b9f6989d16c0c6d31aa9cf1f093784"
  ],
  "parent": [
    "wp6d/au6-parent-results/results.json",
    "cbd779749976624426d6e1a1d4a345697a795214"
  ]
};
function analyze(d) {
  const anchors=[7.49,8.48,9.50,15.21,15.88], low=[10.52,11.42], high=[13.50,14.46], targets=[...low,...high], all=[7.49,8.48,9.50,10.52,11.42,12.50,13.50,14.46,15.21,15.88];
  const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
  const delta=a=>(a[2]+a[3]-a[0]-a[1])/2;
  const ok=x=>typeof x==="number"&&Number.isFinite(x);
  function need(x,msg){if(!x)throw Error(msg)}
  function interp(b,r,key) {
    for(let i=0;i<b.length;i++){const a=b[i];if(ok(a.R)&&ok(a[key])&&Math.abs(a.R-r)<1e-10)return a[key];}
    for(let i=0;i<b.length-1;i++){const a=b[i],c=b[i+1];if(!ok(a.R)||!ok(c.R)||!ok(a[key])||!ok(c[key]))continue;
      if(a.edges&&c.edges&&a.edges[1]!==c.edges[0])continue;
      if(a.R<r&&r<c.R)return a[key]+(c[key]-a[key])*(r-a.R)/(c.R-a.R);
    }return null;
  }
  function fit(xs,ys,degree) {
    const n=degree+1, z=xs.map(x=>(x-12)/4), a=Array.from({length:n},(_,i)=>Array.from({length:n+1},(_,j)=>j===n?z.reduce((s,x,k)=>s+x**i*ys[k],0):z.reduce((s,x)=>s+x**(i+j),0)));
    for(let i=0;i<n;i++){let p=i;for(let j=i+1;j<n;j++)if(Math.abs(a[j][i])>Math.abs(a[p][i]))p=j;[a[i],a[p]]=[a[p],a[i]];need(Math.abs(a[i][i])>1e-12,"singular fit");const v=a[i][i];for(let j=i;j<=n;j++)a[i][j]/=v;for(let j=0;j<n;j++)if(j!==i){const q=a[j][i];for(let k=i;k<=n;k++)a[j][k]-=q*a[i][k]}}
    const coef=a.map(row=>row[n]);return {coef,predict:x=>coef.reduce((s,c,i)=>s+c*((x-12)/4)**i,0)};
  }
  function metrics(b,key) {
    const ys=targets.map(r=>interp(b,r,key));const result={raw:ys.every(ok)?delta(ys):null,linear:null,quadratic:null,all_linear:null,anchor_slope:null,dip_residual:null,bump_residual:null,leave_one_anchor_range:null};
    if(result.raw===null)return result;
    const y=anchors.map(r=>interp(b,r,key));
    if(y.every(ok)){
      const l=fit(anchors,y,1),q=fit(anchors,y,2),res=ys.map((v,i)=>v-l.predict(targets[i]));
      result.linear=delta(res);result.quadratic=delta(ys.map((v,i)=>v-q.predict(targets[i])));result.anchor_slope=l.coef[1]/4;
      result.dip_residual=mean(res.slice(0,2));result.bump_residual=mean(res.slice(2));
      const loo=anchors.map((_,i)=>{const a=anchors.filter((_,j)=>i!==j),v=y.filter((_,j)=>i!==j),f=fit(a,v,1);return delta(ys.map((u,j)=>u-f.predict(targets[j])))});
      result.leave_one_anchor_range=[Math.min(...loo),Math.max(...loo)];
    }
    const ya=all.map(r=>interp(b,r,key));if(ya.every(ok)){const f=fit(all,ya,1);result.all_linear=delta(ys.map((v,i)=>v-f.predict(targets[i])))}
    return result;
  }
  const exact=all.map(R=>({R,vc:237-2*R}));
  const tests={affine_null:Math.abs(metrics(exact,"vc").linear),quadratic_null:Math.abs(metrics(all.map(R=>({R,vc:220-2*R+.3*(R-12)**2})),"vc").quadratic),raw_slope_error:Math.abs(metrics(exact,"vc").raw+6.02),no_gap_bridge:interp([{R:8.5,vc:200,edges:[8,9]},{edges:[9,10]},{R:10.5,vc:210,edges:[10,11]}],9.5,"vc")===null,no_extrapolation:interp(exact,18,"vc")===null};
  need(tests.affine_null<1e-10&&tests.quadratic_null<1e-10&&tests.raw_slope_error<1e-10&&tests.no_gap_bridge&&tests.no_extrapolation,"fixture failure");
  const rows=[];let replayN=0,maxReplay=0;
  function add(family,name,b,key="vc",refkey=null,archived=null){
    if(!Array.isArray(b))throw Error("missing bins "+family+" "+name);
    const m=metrics(b,key),ref=refkey?metrics(b,refkey):null;
    const row={family,name,estimate:m,reference:ref,bias:ref?Object.fromEntries(["raw","linear","quadratic","all_linear"].map(k=>[k,m[k]===null||ref[k]===null?null:m[k]-ref[k]])):null};
    if(ok(archived)){need(ok(m.raw),"archived supported contrast now missing "+family+" "+name);const er=Math.abs(m.raw-archived);need(er<1e-6,"raw replay mismatch "+family+" "+name+" "+er);replayN++;maxReplay=Math.max(maxReplay,er)}
    if(ref&&ok(row.bias.linear)){
      const residual=b.map(x=>({...x,residual_check:ok(x[key])&&ok(x[refkey])?x[key]-x[refkey]:null}));
      need(Math.abs(metrics(residual,"residual_check").linear-row.bias.linear)<1e-9,"linearity failure "+name);
    }
    rows.push(row);return row;
  }
  const feng=d.fixture.feng2026.map(x=>({R:x[0],vc:x[1],sd:(x[2]+x[3])/2}));
  const published=add("publication","Feng2026",feng,"vc",null,5.31);
  for(const rec of d.model.records.filter(x=>x.dataset==="feng2026")){
    need(rec.radius_kpc.length===feng.length&&rec.radius_kpc.every((x,i)=>Math.abs(x-feng[i].R)<1e-9),"model radius mismatch");
    for(const [name,v] of Object.entries(rec.models))add("model",rec.scenario+"/"+name,rec.radius_kpc.map((R,i)=>({R,vc:v.posterior_mean[i],observed:rec.observed_kms[i]})),"vc","observed",v.dip_bump_contrast.posterior_mean_kms);
  }
  for(const [label,o] of [["AIP",d.aip],["IRSA",d.irsa]])for(const [name,v] of Object.entries(o.cases))add(label,name,v.bins);
  for(const [name,v] of Object.entries(d.diag.baseline))add("distance",name,v.bins,"vc",null,v.contrast);
  for(const [name,v] of Object.entries(d.diag.azimuth_primary_optical))add("sector",name,v.bins,"vc",null,v.contrast);
  for(const name of ["combined_RV","SOS_average_RV"]){const v=d.diag.RV_same_stars[name];add("rv",name,v.bins,"vc",null,v.contrast)}
  for(const [name,v] of Object.entries(d.mock.scenarios)){
    add("mock",name+"/full",v.full.bins,"vc","truth_vc",v.full.contrast);
    for(const [sec,x] of Object.entries(v.sectors))add("mock",name+"/"+sec,x.bins,"vc","truth_vc",x.contrast);
  }
  function visit(o,path,callback){if(!o||typeof o!=="object")return;if(Array.isArray(o.bins)&&o.bins.some(b=>Object.hasOwn(b,"vc"))){callback(o,path);return}if(!Array.isArray(o))for(const [k,v] of Object.entries(o))visit(v,path+"/"+k,callback)}
  for(const [eps,run] of Object.entries(d.orbit.runs))for(const [t,snap] of Object.entries(run.snapshots))for(const level of ["fine","coarse"])visit(snap[level],eps+"/"+t+"/"+level,(v,path)=>add("orbit",path,v.bins,"vc","background_truth",v.contrast));
  for(const [name,v] of Object.entries(d.df.equilibrium_quadrature))for(const key of ["correct_gradient","frozen_assumptions","correct_density_only","correct_dispersion_only"])add("stationary",name+"/"+key,v.rings.map(x=>({...x,R:x.R_kpc})),key,"true_vc",v.contrast?.[key]);
  for(const g of d.fire.models)for(const age of g.cases){
    add("FIRE",g.model+"/"+age.name+"/all",age.all.bins,"vc","reference",age.all.contrast);
    for(const [idx,v] of Object.entries(age.wedges))add("FIRE",g.model+"/"+age.name+"/wedge"+v.orientation,v.bins,"vc","reference",v.contrast);
  }
  for(const [age,v] of Object.entries(d.au.cases)){
    add("Auriga",age+"/all",v.all.bins,"vc","reference",v.all.c);
    for(const [name,g] of Object.entries(v.wedges))add("Auriga",age+"/wedge"+name,g.bins,"vc","reference",g.c);
  }
  for(const [age,v] of Object.entries(d.parent.cases))for(const [group,g] of Object.entries(v.groups))for(const variant of ["baseline","parent_gate_row_weighted","equal_parent_within_bin"]){const x=g[variant];add("parent",age+"/"+group+"/"+variant,x.bins,"vc","reference",x.contrast)}
  function uncertainty(b,sdkey){
    const w=b.map((_,i)=>metrics(b.map((x,j)=>({...x,vc:j===i?1:0})),"vc").linear);
    need(w.every(ok)&&Math.abs(w.reduce((s,x)=>s+x,0))<1e-10&&Math.abs(w.reduce((s,x,i)=>s+x*b[i].R,0))<1e-10,"contrast weight invariance");
    const a=w.map((x,i)=>x*b[i][sdkey]);need(a.every(ok),"missing marginal dispersions");
    const scenarios={};for(const L of [0,1,3,5]){const v=a.reduce((s,x,i)=>s+a.reduce((t,y,j)=>t+x*y*(L===0?(i===j?1:0):Math.exp(-Math.abs(b[i].R-b[j].R)/L)),0),0);scenarios["radial_L_"+L]=Math.sqrt(Math.max(0,v))}
    scenarios.common_rho_0_5=Math.sqrt(.5*a.reduce((s,x)=>s+x*x,0)+.5*a.reduce((s,x)=>s+x,0)**2);
    return {estimate:metrics(b,"vc").linear,weights:w,bin_radii:b.map(x=>x.R),marginal_sd:b.map(x=>x[sdkey]),conditional_sd:scenarios,arbitrary_covariance_sd_upper_bound:a.reduce((s,x)=>s+Math.abs(x),0),scope:"Fixed mean radii and given marginal bootstrap dispersions; hypothetical radial correlation, not measured covariance, spatial resampling, or total uncertainty."};
  }
  const unc={AIP:uncertainty(d.aip.cases.primary.bins,"bootstrap_sd"),Feng:uncertainty(feng,"sd")};
  const boot=d.bootstrap;
  const scope={original_draws:boot.length,draws_contain_only_contrasts_not_curves:boot.every(x=>!Object.hasOwn(x,"bins")&&!Object.hasOwn(x,"curves")&&Object.hasOwn(x,"contrast")),raw_catalogues_archived:d.aip.raw_catalogue_archived,spatial_bootstrap_executed:false};
  const counts={};for(const r of rows){const c=counts[r.family]??={total:0,raw:0,linear:0,quadratic:0};c.total++;for(const k of ["raw","linear","quadratic"])if(ok(r.estimate[k]))c[k]++}
  return {method:{status:"post-hoc sensitivity following manuscript review",anchors,low,high,all,definition:"C=mean outer minus mean inner; C_linear=C applied to residual after unweighted affine fit to five sideband radii. C_quadratic and C_all_linear are sensitivities. Linear interpolation only with contiguous supported bins. No extrapolation. Apply identical operator at matched bin radii to reference and reconstructed curves.",units:"km/s; radii kpc"},tests:{...tests,original_contrasts_reproduced:replayN,max_original_replay_abs_error:maxReplay},counts,rows,uncertainty:unc,bootstrap_scope:scope};
}
const d={};for(const [k,[p,sha]] of Object.entries(manifest)){const b=fs.readFileSync(path.join(base,p));const h=crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');if(h!==sha)throw Error('source blob mismatch: '+p);d[k]=JSON.parse(b);}
process.stdout.write(JSON.stringify(analyze(d),null,2)+'\n');
