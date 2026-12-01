import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {fileURLToPath} from "node:url";
import {resolve,dirname} from "node:path";
const sources={
  "wp5a/irsa-results/summary.json": "e0636a63ef61d819399c63caa1f0d9ed29dd5171",
  "wp4e/results/summary.json": "14e789447b8fe41d63fbf064a6cdd0538becfc85",
  "wp5a/contrast-diagnostic.json": "74d4cb4ee3370ddbf9e394e630d04c9c5ecdb54f"
};
function analyze(j,w,previous){
 const need=(x,msg)=>{if(!x)throw Error(msg)};
 const mean=x=>x.reduce((a,b)=>a+b,0)/x.length;
 const close=(a,b)=>Math.abs(a-b)<1e-8;
 const targets=[10.52,11.42,13.50,14.46];
 function evalCurve(bins,field="vc"){
  const b=bins.filter(x=>x.n>=5&&Number.isFinite(x.R)&&Number.isFinite(x[field]));
  need(b.every((x,i)=>i===0||x.R>b[i-1].R),"nonmonotone R");
  const values=targets.map(R=>{
   for(let i=1;i<b.length;i++){let x=b[i-1],y=b[i];if(x.R<=R&&R<=y.R&&x.edges[1]===y.edges[0])return x[field]+(y[field]-x[field])*(R-x.R)/(y.R-x.R)}
   throw Error("missing supported interpolation at "+R)
  });
  return {values,contrast:mean(values.slice(2))-mean(values.slice(0,2))}
 }
 const fake=[{edges:[10,11],n:5,R:10,vc:10},{edges:[11,12],n:5,R:12,vc:12},{edges:[12,13],n:5,R:14,vc:14},{edges:[13,14],n:5,R:16,vc:16}];
 need(close(evalCurve(fake).contrast,3.01),"linear test");
 need(close(evalCurve(fake).contrast,evalCurve(fake.map(x=>({...x,vc:x.vc+100}))).contrast),"offset invariance");
 let rejected=false;try{evalCurve(fake.slice(0,2))}catch(e){rejected=true}need(rejected,"extrapolation accepted");
 need(j.status==="candidate_reconstruction_completed"&&j.gaia_join_complete&&j.IR_status==="candidate_comparison_completed","invalid parent");
 const primary=j.cases.primary.bins,s=j.skowron_comparison,opt=s.fixed_optical_membership.optical.bins,ir=s.fixed_optical_membership.IR.bins,sel=s.IR_reselected.bins,pairs=s.same_stars_same_optical_bin_membership;
 need(s.IR_pass_both+s.optical_only_with_IR_distance===s.matched_fixed_optical_sample&&s.IR_pass_both+s.IR_only===s.matched_IR_reselected_sample,"membership counts");
 need(opt.length===pairs.length&&opt.every((b,i)=>b.edges.join()===pairs[i].edges.join()&&b.n===pairs[i].n),"fixed bin mismatch");
 const fixed=pairs.map((v,i)=>({...opt[i],vc:opt[i].vc+v.delta_vc}));
 const shifted=fixed.map((b,i)=>({...b,R:b.R+pairs[i].delta_mean_R}));
 const definitions=[["primary_optical",primary],["matched_optical",opt],["IR_same_stars_same_optical_bins_optical_R",fixed],["IR_same_stars_same_optical_bins_IR_mean_R",shifted],["IR_same_stars_rebinned",ir],["IR_reselected",sel]];
 const stages=definitions.map(([stage,bins])=>({stage,...evalCurve(bins)}));
 stages.forEach((v,i)=>{v.change_from_previous=i?v.contrast-stages[i-1].contrast:null});
 need(close(stages[0].contrast,previous.cases.find(x=>x.scenario==="primary").contrast)&&close(stages[1].contrast,previous.matched_optical_contrast)&&close(stages[4].contrast,previous.matched_ir_contrast)&&close(stages[5].contrast,previous.reselected_ir_contrast),"published diagnostic mismatch");
 const noCorrection=["mean_vphi","rms_vphi","vc"].map(field=>({field,...evalCurve(primary,field)}));
 const model=w.feng_contrast.filter(x=>["primary_log","primary_linear"].includes(x.scenario)).flatMap(x=>Object.entries(x.models).map(([m,v])=>({prior:x.scenario,model:m,contrast:v.posterior_mean_kms,model_minus_reconstruction:v.posterior_mean_kms-stages[0].contrast})));
 const cases=Object.entries(j.cases).map(([scenario,x])=>({scenario,...evalCurve(x.bins),membership:x.selected_id_sha256}));
 need(cases.length===20&&cases.every(x=>close(x.contrast,previous.cases.find(y=>y.scenario===x.scenario).contrast)),"scenario replay mismatch");
 const distinct=new Set(cases.map(x=>x.membership)).size;
 const coverage=[["primary",j.cases.primary.counts.after_vz,primary],["matched_optical",s.matched_fixed_optical_sample,opt],["matched_IR",s.matched_fixed_optical_sample,ir],["reselected_IR",s.matched_IR_reselected_sample,sel]].map(([stage,total,b])=>({stage,total,in_6_18:b.reduce((n,x)=>n+x.n,0),outside_6_18:total-b.reduce((n,x)=>n+x.n,0),bins_with_at_least_5:b.filter(x=>x.n>=5).length}));
 return {status:"aggregate_diagnostic_executed",preflight:["linear","constant_offset_invariance","no_extrapolation","membership_counts","fixed_bin_alignment","20_scenario_replay","prior_contrast_replay"],targets_kpc:targets,stages,net_change:stages.at(-1).contrast-stages[0].contrast,mean_and_Jeans:noCorrection,scenario_count:cases.length,unique_selected_membership_hashes:distinct,scenario_range:[Math.min(...cases.map(x=>x.contrast)),Math.max(...cases.map(x=>x.contrast))],scenarios:cases.map(({membership,...x})=>x),model_contrast:model,model_gap_range:[Math.min(...model.map(x=>-x.model_minus_reconstruction)),Math.max(...model.map(x=>-x.model_minus_reconstruction))],coverage,ratio:s.distance_ratio_IR_to_optical,bin_deltas:pairs,limitations:["All contrasts are post-hoc diagnostics on reused data, not independent confirmations.","Fixed-bin stage at optical R is a counterfactual diagnostic, not a physical rotation curve.","Path-dependent bookkeeping, not a causal or variance decomposition; the IR mean R stage changes interpolation weights.","No star-level uncertainty, paired bootstrap, or quality-tail audit in archived aggregates; no model refit."]};
}
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const inputs=Object.entries(sources).map(([p,sha])=>{const b=readFileSync(resolve(root,p));const h=createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex");if(h!==sha)throw Error("source hash differs: "+p);return JSON.parse(b);});
console.log(JSON.stringify({source:{"baseline":"f89c58f61d1fd9cc50093f95788755b15e97c216","blobs":{"wp5a/irsa-results/summary.json":"e0636a63ef61d819399c63caa1f0d9ed29dd5171","wp4e/results/summary.json":"14e789447b8fe41d63fbf064a6cdd0538becfc85","wp5a/contrast-diagnostic.json":"74d4cb4ee3370ddbf9e394e630d04c9c5ecdb54f"}},...analyze(...inputs)},null,2));
