"""WP5b frozen star-level diagnostics; no source rows or individual IDs archived."""
import argparse, json, math, sys, platform, hashlib
import native_recovery as Recovery
from pathlib import Path
import numpy as np
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/"wp5a"))
import reconstruct as R
import acquire_votable as A
import acquire_async as U
import acquire_irsa as I

TARGETS=np.array([10.52,11.42,13.50,14.46])
N_DRAW=2000
SEED=20261130
SOURCE_HASHES={
 "cepheid_parent_native":(15021,"97330b90fd13362787413d3e1e4869f48bd6e24ba6ffe1a975f787480abf24f6"),
 "irsa_exact_id_upload":(13077,"04421e7360b9c68d77844526343363063abae108410c24f908b15da5bc2ff41c"),
 "skowron_publisher":(3424,"227114bf6bb605479bd4cd9ce9bb45a16f80ed646bd7985a67438273e49182a8"),
}
def need(ok,msg):
    if not ok: raise ValueError(msg)
def quant(x,qs=(.05,.25,.5,.75,.95)):
    x=np.asarray(x,float); x=x[np.isfinite(x)]
    return {"n":int(len(x)),"quantiles":[float(v) for v in np.quantile(x,qs)] if len(x) else None,"probabilities":list(qs)}
def interval(x):
    return quant(x,(.025,.5,.975))
def labels(a):
    return np.clip(np.floor(a[:,0]).astype(int),5,18)
def curve(a,group=None,xcoord=None,weights=None):
    a=np.asarray(a,float).reshape(-1,7)
    if group is None:group=labels(a)
    if xcoord is None:xcoord=a[:,0]
    if weights is None:weights=np.ones(len(a),dtype=int)
    need(len(a)==len(group)==len(xcoord)==len(weights),"curve dimension")
    need(np.all(np.isfinite(a)) and np.all(np.isfinite(xcoord)),"nonfinite star")
    bins=[]
    for j in range(6,18):
        m=(group==j)&(weights>0)
        w=weights[m]; n=int(w.sum())
        b={"edges":[j,j+1],"n":n,"distinct_stars":int(m.sum())}
        if n>=5:
            x=a[m]
            avg=lambda v:float(np.average(v,weights=w))
            rad=avg(x[:,0]); rr=avg(x[:,4]**2); pp=avg(x[:,5]**2)
            v2=pp-rr*(1-rad/R.BASE["rd"]-2*rad/R.BASE["rsigma"])
            need(v2>0,"invalid Jeans square speed")
            b.update(R=avg(xcoord[m]),correction_R=rad,vc=math.sqrt(v2),mean_vr=avg(x[:,4]),mean_vphi=avg(x[:,5]),mean_vz=avg(x[:,6]),rms_vr=math.sqrt(rr),rms_vphi=math.sqrt(pp))
        bins.append(b)
    good=[b for b in bins if "vc" in b]
    vals=[]
    if any(x["R"]>=y["R"] for x,y in zip(good,good[1:])):
        return {"bins":bins,"contrast":None,"reason":"nonmonotone_mean_R","n":int(weights.sum())}
    for t in TARGETS:
        v=None
        for x,y in zip(good,good[1:]):
            if x["edges"][1]==y["edges"][0] and x["R"]<=t<=y["R"]:
                v=float(x["vc"]+(y["vc"]-x["vc"])*(t-x["R"])/(y["R"]-x["R"]));break
        vals.append(v)
    contrast=float(np.mean(vals[2:])-np.mean(vals[:2])) if all(v is not None for v in vals) else None
    return {"bins":bins,"values_at_targets":vals,"contrast":contrast,"reason":None if contrast is not None else "insufficient_adjacent_bin_support","n":int(weights.sum())}

def paired_curves(o,i,w=None):
    g=labels(o)
    return {
     "matched_optical":curve(o,weights=w),
     "IR_fixed_bins_optical_R":curve(i,g,o[:,0],w),
     "IR_fixed_bins_IR_mean_R":curve(i,g,i[:,0],w),
     "IR_rebinned":curve(i,weights=w)}
def paired_boot(o,i,draws=N_DRAW,seed=SEED):
    need(len(o)==len(i)>0,"pair count")
    g=labels(o); strata=[np.flatnonzero(g==j) for j in sorted(set(g))]
    rng=np.random.default_rng(seed); records=[]
    names=list(paired_curves(o,i))
    for k in range(draws):
        w=np.zeros(len(o),dtype=int)
        for ix in strata:
            w[ix]=np.bincount(rng.integers(0,len(ix),size=len(ix)),minlength=len(ix))
        need(w.sum()==len(o) and all(w[ix].sum()==len(ix) for ix in strata),"bootstrap stratum count")
        c=paired_curves(o,i,w)
        records.append({"draw":k,"distinct_sampled_stars":int(np.count_nonzero(w)),"contrast":{n:c[n]["contrast"] for n in names}})
    valid=[r for r in records if all(r["contrast"][n] is not None for n in names)]
    diffs={names[k]+"_minus_"+names[k-1]:interval([r["contrast"][names[k]]-r["contrast"][names[k-1]] for r in valid]) for k in range(1,len(names))}
    diffs["IR_rebinned_minus_matched_optical"]=interval([r["contrast"][names[-1]]-r["contrast"][names[0]] for r in valid])
    result={"draws":draws,"seed":seed,"strata":[{"optical_bin":int(g[ix[0]]),"n":len(ix)} for ix in strata],"joint_valid":len(valid),"joint_invalid":draws-len(valid),"stage_valid":{n:sum(r["contrast"][n] is not None for r in records) for n in names},"joint_conditional_stage_intervals":{n:interval([r["contrast"][n] for r in valid]) for n in names},"joint_conditional_paired_differences":diffs,"distinct_sampled_stars":quant([r["distinct_sampled_stars"] for r in records]),"scope":"fixed matched optical membership; stratified by optical bin including outside support; same weights in all four stages; no IR-reselection interval; percentile sampling uncertainty only, not calibration or spatial covariance"}
    return result,records

def tests():
    U.tests(); I.upload(["1234567890123456789","1234567890123456790"])
    a=[]
    for j in range(6,18):
        for k in range(9):a.append([j+.5,0,0,180,0,200+2*(j+.5),0])
    a=np.array(a,float)
    c=curve(a); need(abs(c["contrast"]-6.02)<1e-10,"known linear cold contrast")
    need(curve(a[a[:,0]<12])["contrast"] is None,"no extrapolation")
    b=a.copy();b[:,0]+=.6
    cs=paired_curves(a,b)
    need(cs["matched_optical"]["bins"][0]["n"]==9 and cs["IR_rebinned"]["bins"][0]["n"]==0 and cs["IR_fixed_bins_optical_R"]["bins"][0]["n"]==9,"bin migration")
    x,records=paired_boot(a,a,20,123)
    need(x["joint_valid"]==20 and all(all(v==0 for v in q["quantiles"]) for q in x["joint_conditional_paired_differences"].values()),"identity pairing")
    y,rec2=paired_boot(a,a,20,123);need(records==rec2,"seed reproducibility")
    need(quant([])["quantiles"] is None,"empty quantile")
    return {"status":"passed","checks":["frozen WP5a preflight","64-bit upload","known linear cold contrast","no extrapolation","radial bin migration","paired identity","seed reproducibility","empty strata quantiles"]}

def source_checks():
    logs=I.LOG+U.LOG+A.LOG
    result={}
    for kind,(n,want) in SOURCE_HASHES.items():
        matches=[r for r in logs if (r.get("kind")==kind or (kind=="irsa_exact_id_upload" and r.get("kind") in ("irsa_exact_predicate_join","native_astrometry_join"))) and r.get("rows")==n and r.get("status")=="success"]
        seen=[r.get("canonical_rows_sha256") for r in matches]
        result[kind]={"rows":n,"expected":want,"observed":seen,"match":bool(seen) and all(v==want for v in seen)}
    return result

def analyze(rows,sk,old,out):
    base=R.BASE
    primary=R.reconstruct(rows,base)
    need(primary["selected_id_sha256"]==old["cases"]["primary"]["selected_id_sha256"],"primary IDs changed")
    need(primary["counts"]==old["cases"]["primary"]["counts"],"primary counts changed")
    for x,y in zip(primary["bins"],old["cases"]["primary"]["bins"]):
        need(x["n"]==y["n"] and abs(x["R"]-y["R"])<1e-8 and abs(x["vc"]-y["vc"])<1e-8,"primary bins changed")
    opt={};ir={};metadata={};rr={}
    for r in A.non_distance(rows,base):
        d=R.distance(r,base["mode"])
        if not np.isfinite(d) or d<=0:continue
        k=r["source_id"];opt[k]=R.transform(r,d,base);rr[k]=r
        if k in sk:
            s=sk[k];di=R.val(s,"dist_pc")/1000
            ir[k]=R.transform(r,di,base)
            metadata[k]={"ratio":di/d,"mode":r["mode_best_classification"],"Q":R.val(s,"quality"),"fracerr":R.val(s,"dist_err_pc")/R.val(s,"dist_pc")}
    selected={k for k,a in opt.items() if A.accepted(a,base)}
    common=sorted(selected&ir.keys(),key=int);irsel=sorted((k for k,a in ir.items() if A.accepted(a,base)),key=int)
    oldsk=old["skowron_comparison"]
    need(A.ih(selected)==primary["selected_id_sha256"] and A.ih(common)==oldsk["matched_optical_sample_sha256"] and A.ih(irsel)==oldsk["matched_IR_reselected_sha256"],"membership replay changed")
    need(len(common)==856 and len(irsel)==815,"matched counts changed")
    o=A.matrix([opt[k] for k in common]);i=A.matrix([ir[k] for k in common]);full=A.matrix([opt[k] for k in sorted(selected,key=int)]);ire=A.matrix([ir[k] for k in irsel])
    baseline=paired_curves(o,i);baseline["primary_optical"]=curve(full);baseline["IR_reselected"]=curve(ire)
    agg=json.loads((ROOT/"wp5b"/"aggregate-results.json").read_text())
    cross={"primary_optical":"primary_optical","matched_optical":"matched_optical","IR_same_stars_same_optical_bins_optical_R":"IR_fixed_bins_optical_R","IR_same_stars_same_optical_bins_IR_mean_R":"IR_fixed_bins_IR_mean_R","IR_same_stars_rebinned":"IR_rebinned","IR_reselected":"IR_reselected"}
    for stage in agg["stages"]:
        need(baseline[cross[stage["stage"]]]["contrast"] is not None and abs(baseline[cross[stage["stage"]]]["contrast"]-stage["contrast"])<1e-8,"aggregate contrast replay changed: "+stage["stage"])
    boot,records=paired_boot(o,i)
    A.save(out/"bootstrap-draws.json",records)
    ratio=np.array([metadata[k]["ratio"] for k in common]);q=np.array([metadata[k]["Q"] for k in common]);err=np.array([metadata[k]["fracerr"] for k in common]);mode=np.array([metadata[k]["mode"] for k in common])
    g=labels(o)
    bybin={str(j):quant(ratio[g==j]) for j in sorted(set(g))}
    bymode={str(m):quant(ratio[mode==m]) for m in sorted(set(mode))}
    qgroups={"missing":~np.isfinite(q),"sentinel_9999":q==9999,"finite_non_sentinel":np.isfinite(q)&(q!=9999)}
    for lo,hi in [(-np.inf,0),(0,1),(1,2),(2,5),(5,np.inf)]:
        qgroups[f"numeric_Q_{lo}_{hi}"]=np.isfinite(q)&(q!=9999)&(q>=lo)&(q<hi)
    egroups={"missing_or_negative":~np.isfinite(err)|(err<0)}
    for lo,hi in [(0,.05),(.05,.1),(.1,.2),(.2,np.inf)]:
        egroups[f"fractional_error_{lo}_{hi}"]=np.isfinite(err)&(err>=lo)&(err<hi)
    sensitivity={}
    for name,m in [("all",np.ones(len(o),bool)),("ratio_0.8_to_1.2",(ratio>=.8)&(ratio<=1.2)),("ratio_0.5_to_1.5",(ratio>=.5)&(ratio<=1.5))]:
        sensitivity[name]={"n":int(m.sum()),"excluded":int((~m).sum()),"curves":paired_curves(o[m],i[m])}
    quality={"all":quant(ratio,(0,.01,.05,.25,.5,.75,.95,.99,1)),"by_optical_radial_bin":bybin,"by_mode":bymode,"by_Q":{k:quant(ratio[m]) for k,m in qgroups.items()},"Q_numeric_distribution":quant(q[q!=9999]),"by_fractional_IR_error":{k:quant(ratio[m]) for k,m in egroups.items()},"IR_fractional_error":quant(err),"ratio_gt_1_5":int((ratio>1.5).sum()),"ratio_gt_2":int((ratio>2).sum()),"ratio_lt_0_5":int((ratio<.5).sum()),"sensitivity":sensitivity,"scope":"Q is recorded numerically, not interpreted as an ordinal quality grade; 9999 separated; no exclusions from baseline"}
    azimuth={}
    for name,m in [("all",np.ones(len(full),bool)),("negative_30_to_0",(full[:,2]>=-30)&(full[:,2]<0)),("nonnegative_0_to_30",(full[:,2]>=0)&(full[:,2]<=30))]:
        azimuth[name]=curve(full[m])
    rvkeys=sorted((k for k in selected if np.isfinite(R.val(rr[k],"average_rv"))),key=int)
    oldrv=A.matrix([opt[k] for k in rvkeys]);alt=A.matrix([R.transform({**rr[k],"radial_velocity":rr[k]["average_rv"]},R.distance(rr[k],base["mode"]),base) for k in rvkeys])
    need(np.allclose(oldrv[:,:4],alt[:,:4],rtol=0,atol=1e-10),"RV changed geometry")
    rv={"n":len(rvkeys),"combined_RV":curve(oldrv),"SOS_average_RV":curve(alt),"fixed_selection_and_distances":True,"RV_delta_kms":quant([R.val(rr[k],"average_rv")-R.val(rr[k],"radial_velocity") for k in rvkeys])}
    return {"status":"star_level_diagnostics_completed","source_value_hashes_match":True,"exact_Feng_reproduction":False,"raw_catalogue_archived":False,"baseline":baseline,"paired_bootstrap":boot,"distance_ratio":quality,"azimuth_primary_optical":azimuth,"RV_same_stars":rv,"counts":{"primary":len(selected),"matched":len(common),"IR_reselected":len(irsel),"common_selection":len(selected&set(irsel))},"versions":{"python":platform.python_version(),"numpy":np.__version__},"limitations":["Post-hoc contrasts on same Gaia data; no independent detection.","Bootstrap conditioned on optical radial strata, not total systematic or correlated errors.","No bootstrap interval for IR reselection or independent model comparison.","Sparse azimuth/RV groups may be non-evaluable; never extrapolate.","No causal attribution; no physical model changed."]}

def main():
    parser=argparse.ArgumentParser();parser.add_argument("--out",type=Path,required=True);parser.add_argument("--test-only",action="store_true");args=parser.parse_args()
    out=args.out;out.mkdir(parents=True,exist_ok=False)
    summary={"status":"execution_error","raw_catalogue_archived":False,"exact_Feng_reproduction":False}
    try:
        A.save(out/"preflight.json",tests())
        if args.test_only:
            summary["status"]="synthetic_preflight_passed";return
        skrows=U.publisher();dcep=I.parent()
        if skrows is None or dcep is None:
            summary["status"]="source_access_blocked";return
        sk,stats=A.match_s(skrows);need(stats["usable_unique_positive_distances"]==3424,"Skowron row count")
        ids=sorted(A.index(dcep),key=int)
        actual=Recovery.acquire(ids,I,A,U)
        if actual is None:
            summary["status"]="source_access_blocked";return
        checks=source_checks()
        if not all(v["match"] for v in checks.values()):
            summary.update(status="source_value_hash_mismatch",source_checks=checks);return
        rows=U.gate([{**r,**actual[r["source_id"]]} for r in dcep])
        old=json.loads((ROOT/"wp5a"/"irsa-results"/"summary.json").read_text())
        summary=analyze(rows,sk,old,out);summary["source_checks"]=checks
    except Exception as e:
        summary.update(status="execution_error",error=type(e).__name__+": "+str(e)[:600])
        raise
    finally:
        A.save(out/"summary.json",summary)
        A.save(out/"source-access.json",{"attempts":I.LOG+U.LOG+A.LOG,"source_checks":source_checks(),"raw_catalogue_archived":False})
        files=sorted(out.glob("*.json"))
        (out/"SHA256SUMS").write_text("".join(A.sha(f.read_bytes())+"  "+f.name+"\n" for f in files))
        print("SCIENTIFIC_STATUS",summary["status"],flush=True)
        if summary["status"]=="star_level_diagnostics_completed":
            print("COUNTS",json.dumps(summary["counts"]),flush=True)
            print("BOOTSTRAP",json.dumps(summary["paired_bootstrap"]),flush=True)
            print("AZIMUTH",json.dumps({k:v["contrast"] for k,v in summary["azimuth_primary_optical"].items()}),flush=True)
            print("RATIO",json.dumps(summary["distance_ratio"]["all"]),flush=True)
            print("RV",json.dumps({k:summary["RV_same_stars"][k]["contrast"] for k in ("combined_RV","SOS_average_RV")}),flush=True)
if __name__=="__main__":main()
