"""Separate AIP-pinned source sensitivity analysis, not exact IRSA replay.
Uses the original WP5a reconstruction and WP5b bootstrap/curve routines.
The original strict star_diagnostics.py entry point and hash gate remain intact.
"""
import argparse, json, math, sys, platform
from pathlib import Path
import numpy as np
from star_diagnostics import ROOT, R, A, U, I, Recovery, TARGETS, SOURCE_HASHES
from star_diagnostics import need, quant, curve, paired_curves, paired_boot, labels, tests
from astropy import units as u

AIP_HASH="91ec00ba850c0246ec3c1e885716d908764849f67246f471b46cb96c704310ea"
IRSA_HASH=SOURCE_HASHES["irsa_exact_id_upload"][1]
AIP_ENDPOINT="https://gaia.aip.de/tap/async"
AIP_RESULT=AIP_ENDPOINT+"/7650fd2e-ba06-4e4f-8279-435fe23b3be9/results/result"
AIP_EXPECTED_UNITS={k:"" for k in I.FIELDS}
AIP_EXPECTED_UNITS.update({k:"deg" for k in ("ra","dec","l","b")})
AIP_EXPECTED_UNITS.update({k:"mas" for k in ("parallax","parallax_error")})
AIP_EXPECTED_UNITS.update({k:"mas / yr" for k in ("pmra","pmdec","pmra_error","pmdec_error")})
AIP_EXPECTED_UNITS.update({k:"km / s" for k in ("radial_velocity","radial_velocity_error")})

def canonical(actual):
    return A.sha(json.dumps([actual[k] for k in sorted(actual,key=int)],sort_keys=True,separators=(",",":")).encode())

def verify_units(actual):
    need(set(actual)==set(AIP_EXPECTED_UNITS),"astrometry unit fields differ")
    for k,want in AIP_EXPECTED_UNITS.items():
        # Require identical physical scale, not just dimensional equivalence.
        need(u.Unit(actual[k]).is_equivalent(u.Unit(want)) and u.Unit(actual[k]).to(u.Unit(want))==1,"astrometry unit/scale mismatch: "+k)

def retrieve(ids):
    rec={"kind":"aip_pinned_result_reuse","url":AIP_RESULT,"expected_rows":len(ids),"status":"failed"}
    try:
        raw,final,status=U.read_url(AIP_RESULT,limit=20_000_000,timeout=60)
        U.same_host(final,AIP_ENDPOINT)
        rec.update(http_status=status,response_sha256=A.sha(raw),bytes=len(raw))
        rows,units=A.decode(raw,{k:k for k in I.FIELDS})
        actual=A.index(rows)
        need(set(actual)==set(ids),"AIP result membership differs")
        verify_units(units)
        rec.update(status="success",rows=len(actual),units=units,canonical_rows_sha256=canonical(actual))
        return actual
    except Exception as exc:
        rec["error"]=type(exc).__name__+": "+str(exc)[:500]
    finally:
        U.LOG.append(rec)
    # If old job expired, obtain the same full AIP table; never switch provider
    # or accept a different value hash in this candidate experiment.
    actual=Recovery.acquire_one(ids,I,A,U,AIP_ENDPOINT,"5m")
    if actual is not None:
        rec=U.LOG[-1]
        need(rec.get("status")=="success","AIP full response metadata absent")
        verify_units(rec["units"])
    return actual

def contrast(bins):
    good=[b for b in bins if b["n"]>=5 and "R" in b and "vc" in b]
    if any(x["R"]>=y["R"] for x,y in zip(good,good[1:])):return None
    vals=[]
    for t in TARGETS:
        v=None
        for x,y in zip(good,good[1:]):
            if x["edges"][1]==y["edges"][0] and x["R"]<=t<=y["R"]:
                v=float(np.interp(t,[x["R"],y["R"]],[x["vc"],y["vc"]]));break
        vals.append(v)
    return float(np.mean(vals[2:])-np.mean(vals[:2])) if all(v is not None for v in vals) else None

def reference_stages(ref):
    sk=ref["skowron_comparison"]
    o=sk["fixed_optical_membership"]["optical"]["bins"]
    pairs=sk["same_stars_same_optical_bin_membership"]
    fixed=[];shifted=[]
    for b,d in zip(o,pairs):
        need(b["edges"]==d["edges"] and b["n"]==d["n"],"fixed bin membership count")
        c=dict(b);e=dict(b)
        if "vc" in b:
            c["vc"]+=d["delta_vc"];e["vc"]=c["vc"];e["R"]+=d["delta_mean_R"]
        fixed.append(c);shifted.append(e)
    return {
     "primary_optical":contrast(ref["cases"]["primary"]["bins"]),
     "matched_optical":contrast(o),
     "IR_fixed_bins_optical_R":contrast(fixed),
     "IR_fixed_bins_IR_mean_R":contrast(shifted),
     "IR_rebinned":contrast(sk["fixed_optical_membership"]["IR"]["bins"]),
     "IR_reselected":contrast(sk["IR_reselected"]["bins"])}

def delta(a,b):
    return a-b if a is not None and b is not None else None
def compare(ref,old):
    scenarios=[]
    for name,a in ref["cases"].items():
        b=old["cases"][name]
        ca,cb=contrast(a["bins"]),contrast(b["bins"])
        bins=[]
        for x,y in zip(a["bins"],b["bins"]):
            need(x["edges"]==y["edges"],"bin edges changed")
            bins.append({"edges":x["edges"],"aip_n":x["n"],"irsa_n":y["n"],"delta_R_kpc":delta(x.get("R"),y.get("R")),"delta_vc_kms":delta(x.get("vc"),y.get("vc"))})
        scenarios.append({"scenario":name,"aip_counts":a["counts"],"irsa_counts":b["counts"],"selected_membership_hash_equal":a["selected_id_sha256"]==b["selected_id_sha256"],"aip_contrast":ca,"irsa_contrast":cb,"delta_contrast_kms":delta(ca,cb),"bins":bins,"max_abs_bin_vc_delta_kms":max([abs(x["delta_vc_kms"]) for x in bins if x["delta_vc_kms"] is not None],default=None)})
    a,b=ref["skowron_comparison"],old["skowron_comparison"]
    ac,bc=reference_stages(ref),reference_stages(old)
    return {"aip_value_hash":AIP_HASH,"irsa_value_hash":IRSA_HASH,"value_hash_equal":False,"scenario_count":len(scenarios),"scenario_membership_hash_matches":sum(x["selected_membership_hash_equal"] for x in scenarios),"scenarios":scenarios,"matched_optical_hash_equal":a["matched_optical_sample_sha256"]==b["matched_optical_sample_sha256"],"IR_reselected_hash_equal":a["matched_IR_reselected_sha256"]==b["matched_IR_reselected_sha256"],"distance_ratio_aip":a["distance_ratio_IR_to_optical"],"distance_ratio_irsa":b["distance_ratio_IR_to_optical"],"six_stage_comparison":[{"stage":k,"aip":v,"irsa":bc[k],"delta_kms":delta(v,bc[k])} for k,v in ac.items()],"scope":"comparison of archived IRSA aggregate outputs and new AIP outputs; not field-by-field equivalence of star measurements or independent astronomy"}

def preflight():
    checks=tests()
    verify_units(AIP_EXPECTED_UNITS)
    altered=dict(AIP_EXPECTED_UNITS,pmra="arcsec / yr")
    try:verify_units(altered)
    except ValueError:pass
    else:raise ValueError("unit scale mismatch accepted")
    old=json.loads((ROOT/"wp5a"/"irsa-results"/"summary.json").read_text())
    known=json.loads((ROOT/"wp5b"/"aggregate-results.json").read_text())
    names=["primary_optical","matched_optical","IR_fixed_bins_optical_R","IR_fixed_bins_IR_mean_R","IR_rebinned","IR_reselected"]
    computed=reference_stages(old)
    for name,stage in zip(names,known["stages"]):need(abs(computed[name]-stage["contrast"])<1e-8,"IRSA archive independent replay failed")
    need(AIP_HASH!=IRSA_HASH,"source labels collapsed")
    checks["candidate_specific_checks"]=["unit scale rejection","six IRSA aggregate contrasts replayed","distinct pinned AIP and IRSA hashes"]
    return checks

def analyze_aip(rows,sk,reference,out):
    base=R.BASE
    primary=reference["cases"]["primary"]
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
    oldsk=reference["skowron_comparison"]
    need(A.ih(selected)==primary["selected_id_sha256"] and A.ih(common)==oldsk["matched_optical_sample_sha256"] and A.ih(irsel)==oldsk["matched_IR_reselected_sha256"],"membership replay changed")
    need(len(selected)==primary["counts"]["after_vz"] and len(common)==oldsk["matched_fixed_optical_sample"] and len(irsel)==oldsk["matched_IR_reselected_sample"],"AIP internal matched counts changed")
    o=A.matrix([opt[k] for k in common]);i=A.matrix([ir[k] for k in common]);full=A.matrix([opt[k] for k in sorted(selected,key=int)]);ire=A.matrix([ir[k] for k in irsel])
    baseline=paired_curves(o,i);baseline["primary_optical"]=curve(full);baseline["IR_reselected"]=curve(ire)
    independent=reference_stages(reference)
    for name,value in independent.items():
        got=baseline[name]["contrast"]
        need((got is None and value is None) or (got is not None and value is not None and abs(got-value)<1e-8),"AIP internal aggregate contrast mismatch: "+name)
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
    return {"status":"aip_candidate_diagnostics_completed","source_value_hashes_match":False,"aip_source_value_hash_match":True,"exact_IRSA_replay":False,"exact_Feng_reproduction":False,"raw_catalogue_archived":False,"baseline":baseline,"paired_bootstrap":boot,"distance_ratio":quality,"azimuth_primary_optical":azimuth,"RV_same_stars":rv,"counts":{"primary":len(selected),"matched":len(common),"IR_reselected":len(irsel),"common_selection":len(selected&set(irsel))},"versions":{"python":platform.python_version(),"numpy":np.__version__},"limitations":["Post-hoc contrasts on same Gaia data; no independent detection.","Bootstrap conditioned on optical radial strata, not total systematic or correlated errors.","No bootstrap interval for IR reselection or independent model comparison.","Sparse azimuth/RV groups may be non-evaluable; never extrapolate.","No causal attribution; no physical model changed."]}


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--out",type=Path,required=True)
    args=parser.parse_args()
    out=args.out;out.mkdir(parents=True,exist_ok=False)
    summary={"status":"execution_error","raw_catalogue_archived":False,"exact_Feng_reproduction":False,"exact_IRSA_replay":False,"aip_source_value_hash_match":False}
    try:
        A.save(out/"preflight.json",preflight())
        skrows=U.publisher();dcep=I.parent()
        if skrows is None or dcep is None:
            summary["status"]="source_access_blocked";return
        for kind in ("cepheid_parent_native","skowron_publisher"):
            n,want=SOURCE_HASHES[kind]
            logs=[r for r in U.LOG+A.LOG if r.get("kind")==kind and r.get("rows")==n and r.get("status")=="success"]
            need(bool(logs) and all(r.get("canonical_rows_sha256")==want for r in logs),"changed non-astrometric source: "+kind)
        sk,stats=A.match_s(skrows);need(stats["usable_unique_positive_distances"]==3424,"Skowron row count")
        ids=sorted(A.index(dcep),key=int)
        actual=retrieve(ids)
        if actual is None:
            summary["status"]="source_access_blocked";return
        need(set(actual)==set(ids),"AIP join membership")
        h=canonical(actual)
        summary.update(aip_observed_sha256=h,aip_expected_sha256=AIP_HASH,irsa_expected_sha256=IRSA_HASH)
        if h!=AIP_HASH:
            summary["status"]="aip_pinned_value_hash_mismatch";return
        rows=U.gate([{**r,**actual[r["source_id"]]} for r in dcep])
        old=json.loads((ROOT/"wp5a"/"irsa-results"/"summary.json").read_text())
        cases={k:{"settings":v,**R.reconstruct(rows,v)} for k,v in R.SCENARIOS.items()}
        need(set(cases)==set(old["cases"]) and len(cases)==20,"scenario set changed")
        ref={"status":"aip_candidate_reconstruction_completed","exact_Feng_reproduction":False,"exact_IRSA_replay":False,"source_hash":AIP_HASH,"cases":cases,"skowron_comparison":A.distance_compare(rows,sk,cases["primary"]),"rv_model_vs_combined":R.rv_compare(rows),"raw_catalogue_archived":False}
        A.save(out/"aip-reconstruction.json",ref)
        comp=compare(ref,old)
        A.save(out/"source-sensitivity.json",comp)
        summary=analyze_aip(rows,sk,ref,out)
        summary.update(aip_observed_sha256=h,aip_expected_sha256=AIP_HASH,irsa_expected_sha256=IRSA_HASH,source="AIP Gaia DR3 (separate candidate)",original_IRSA_star_level_replay_status="open")
        summary["limitations"].append("AIP serialization/value hash differs from IRSA; archived aggregate comparison cannot establish why or prove per-star equality.")
    except Exception as exc:
        summary.update(status="execution_error",error=type(exc).__name__+": "+str(exc)[:600])
        raise
    finally:
        A.save(out/"summary.json",summary)
        A.save(out/"source-access.json",{"attempts":I.LOG+U.LOG+A.LOG,"raw_catalogue_archived":False})
        files=sorted(out.glob("*.json"))
        (out/"SHA256SUMS").write_text("".join(A.sha(f.read_bytes())+"  "+f.name+"\n" for f in files))
        print("AIP_CANDIDATE_STATUS",summary["status"],flush=True)
        if summary["status"]=="aip_candidate_diagnostics_completed":
            print("COUNTS",json.dumps(summary["counts"]),flush=True)
            print("BOOTSTRAP",json.dumps(summary["paired_bootstrap"]),flush=True)
            print("AZIMUTH",json.dumps({k:v["contrast"] for k,v in summary["azimuth_primary_optical"].items()}),flush=True)
            print("RATIO",json.dumps(summary["distance_ratio"]["all"]),flush=True)
            print("RV",json.dumps({k:summary["RV_same_stars"][k]["contrast"] for k in ("combined_RV","SOS_average_RV")}),flush=True)
if __name__=="__main__":main()
