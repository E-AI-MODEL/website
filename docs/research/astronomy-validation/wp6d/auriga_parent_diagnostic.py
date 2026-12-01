"""Post-pilot Au6 parent-weighting sensitivity, reusing verified derived checkpoints."""
import argparse, json, math
from pathlib import Path
import numpy as np
import auriga_batch_scan as B
import auriga_checkpoints as C
import auriga_full_scan as S
import auriga_pilot as A
import auriga_transport_recovery as T

HERE=Path(__file__).resolve().parent
OLD=HERE/"au6-production-results"
ORIGINAL_BLOB="bb4c1535dcd4b08c9174a131abe91b6dd24c3e38"
COLLECTION_BLOB="47b9547e39b34841996d83c360ce308ad3e752ab"
def need(ok,msg):
    if not ok:raise ValueError(msg)
def moments(a,parents):
    unique,inv,counts=np.unique(parents,return_inverse=True,return_counts=True)
    n=len(unique)
    if not n:return None
    cols=(a[:,0],a[:,4],a[:,5],a[:,6],a[:,4]**2,a[:,5]**2)
    m=np.array([np.mean(np.bincount(inv,weights=x,minlength=n)/counts) for x in cols])
    shares=counts.astype(float)/len(a)
    k=max(1,math.ceil(.01*n))
    return m,{"parents":n,"largest_parent_share":float(shares.max()),"top_1pct_parent_share":float(np.sort(shares)[-k:].sum()),"inverse_parent_share_concentration":float(1/np.sum(shares**2))}
def speed(m):
    r,vr,vp,vz,vr2,vp2=m
    base=A.F.R.BASE
    term=1-r/base["rd"]-2*r/base["rsigma"]
    value=vp2-vr2*term if base["drift"] else vp2
    need(np.isfinite(value) and value>=0,"invalid weighted Jeans moment")
    return float(np.sqrt(value))
def summarize(bins):
    good=[b for b in bins if "vc" in b]
    def ct(key):
        for t in A.F.TARGETS:
            if not any(x["edges"][1]==y["edges"][0] and x["R"]<=t<=y["R"] for x,y in zip(good,good[1:])):return None
        return A.F.contrast([b["R"] for b in good],[b[key] for b in good])
    c=ct("vc");r=ct("reference")
    return {"bins":bins,"contrast":c,"reference_contrast_same_bin_interpolation":r,"contrast_bias":c-r if c is not None and r is not None else None,"rmse_kms":float(np.sqrt(np.mean([b["residual"]**2 for b in good]))) if good else None}
def compare(a,ids,reference,original):
    baseline=A.F.group_curve(a,reference)
    need(C.encoded(baseline)==C.encoded(original),"original group curve replay differs")
    weighted=[];gated=[];concentration=[]
    for i,b in enumerate(baseline["bins"]):
        lo,hi=b["edges"]
        sel=(a[:,0]>=lo)&(a[:,0]<hi)
        x=a[sel];parent=ids[sel,2]
        w={"edges":[lo,hi],"n":len(x)}
        q=moments(x,parent)
        if q is None:
            concentration.append({**w,"parents":0})
            weighted.append(w);gated.append(w.copy());continue
        m,stats=q
        concentration.append({**w,**stats})
        w={**w,"parents":stats["parents"]}
        gate={**b,"parents":stats["parents"]}
        if stats["parents"]>=5:
            r=float(m[0]);v=speed(m)
            truth=float(np.interp(r,A.GRID,reference))
            w.update(R=r,vc=v,reference=truth,residual=v-truth,mean_vr=float(m[1]),mean_vphi=float(m[2]),mean_vz=float(m[3]),rms_vr=float(np.sqrt(m[4])),rms_vphi=float(np.sqrt(m[5])))
        else:
            gate={"edges":[lo,hi],"n":len(x),"parents":stats["parents"]}
        weighted.append(w);gated.append(gate)
    w=summarize(weighted);g=summarize(gated)
    return {"rows":len(a),"distinct_parent_ids":int(np.unique(ids[:,2]).size),"baseline":baseline,"parent_gate_row_weighted":g,"equal_parent_within_bin":w,"bias_difference_from_common_gate":w["contrast_bias"]-g["contrast_bias"] if w["contrast_bias"] is not None and g["contrast_bias"] is not None else None,"concentration":concentration}
def fixtures():
    a=np.array([[8,0,0,0,10,220,1],[9,0,0,0,-12,235,2],[8.5,0,0,0,4,228,-1]],float)
    ids=np.arange(3,dtype=np.uint64)
    m,_=moments(a,ids)
    need(abs(speed(m)-A.F.R.vc(float(a[:,0].mean()),a[:,4],a[:,5],A.F.R.BASE))<1e-12,"equal-weight frozen formula")
    x=np.concatenate((a,np.repeat(a[:1],11,axis=0)))
    parents=np.r_[ids,np.repeat(ids[:1],11)]
    m2,stats=moments(x,parents)
    need(np.allclose(m,m2,rtol=0,atol=1e-12) and stats["parents"]==3,"parent replication invariance")
    ref=np.full(len(A.GRID),230.)
    triple=np.column_stack((np.zeros(len(x),np.uint64),np.arange(len(x),dtype=np.uint64),parents))
    result=compare(x,triple,ref,A.F.group_curve(x,ref))
    need(all("vc" not in b for b in result["equal_parent_within_bin"]["bins"]),"five distinct parents gate")
    need(result["equal_parent_within_bin"]["contrast"] is None,"unsupported contrast gate")
    return {"uniform_weight_formula":True,"duplicate_parent_invariance":True,"five_parent_minimum":True,"unsupported_contrast_preserved":True}

def load_arrays(root,manifest,contract,files,plan,hashes,old,collection):
    need(C.sha_bytes(C.encoded(plan))==S.PLAN_SHA==collection["plan_sha256"],"original plan hash")
    need(collection["status"]=="all_groups_and_scientific_merge_completed" and collection["completed_groups"]==35 and not collection["issues"] and not collection["missing_groups"],"original collection incomplete")
    chosen=sorted(collection["chosen"],key=lambda x:x["group_id"])
    need([x["group_id"] for x in chosen]==list(range(35)),"checkpoint coverage")
    parts=[];records=[];total_bytes=0
    for entry in chosen:
        g=entry["group_id"];cp=root/entry["artifact"]
        audit_path=OLD/"audits"/("group-%02d-attempt-%03d"%(g,entry["attempt"]))/"results.json"
        s=json.loads(audit_path.read_text())
        need(s["status"]=="real_group_checkpoint_completed" and s["code_hashes"]==hashes and s["plan_sha256"]==S.PLAN_SHA,"original group provenance")
        meta,x=C.load_checkpoint(cp,plan,files)
        need(meta==s["checkpoint_audit"] and meta["npz_sha256"]==entry["npz_sha256"],"original checkpoint identity")
        records.extend(meta["members"]);parts.append(x);total_bytes+=meta["array_stats"]["derived_bytes"]
    need(total_bytes==collection["total_derived_bytes"]<=C.MAX_SELECTED_BYTES,"derived memory accounting")
    need([r["manifest_file_id"] for r in records]==list(range(277)) and records==old["mock"]["members"],"original complete source member coverage")
    arrays=C.concat(parts)
    need(C.validate_arrays(arrays,records)==old["checkpoint_stats"],"original selected row identity/accounting differs")
    return arrays

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--checkpoints",type=Path,required=True);parser.add_argument("--out",type=Path,required=True)
    args=parser.parse_args();out=args.out;out.mkdir(parents=True,exist_ok=False)
    result={"status":"execution_error","new_source_reads":False,"original_scientific_result_changed":False,"scope":"post-pilot parent multiplicity diagnostic, not independent review or uncertainty estimate","cases":{}}
    try:
        need(B.git_blob(OLD/"results.json")==ORIGINAL_BLOB and B.git_blob(OLD/"collection.json")==COLLECTION_BLOB,"original scientific evidence changed")
        old=json.loads((OLD/"results.json").read_text());collection=json.loads((OLD/"collection.json").read_text())
        need(old["scientific_external_comparison_completed"] is True,"original scientific gate")
        manifest,contract,files,plan,hashes=B.load_inputs()
        result["fixtures"]=fixtures()
        x=load_arrays(args.checkpoints,manifest,contract,files,plan,hashes,old,collection)
        reference=np.array([r["vc_kms"] for r in old["force"]["rows"]])
        need(np.array_equal(np.array([r["R_kpc"] for r in old["force"]["rows"]]),A.GRID),"original reference radii")
        for name,lo,hi in A.AGES:
            use=(x["age"]>=lo)&(x["age"]<=hi);a=x["truth"][use];ids=x["ids"][use]
            prev=old["tracer_cases"][name]
            need(len(a)==prev["n"] and np.unique(ids[:,2]).size==prev["parent_count"] and A.F.key_stats(ids)["canonical_sha256"]==prev["selected_row_sha256"],"original age case membership")
            groups={"all_azimuth":np.ones(len(a),bool)}
            for o in (0,90,180,270):
                phi=(a[:,2]-o+180)%360-180
                groups[str(o)+"/wedge"]=(phi>=-30)&(phi<=30)
            rows={}
            for key,sel in groups.items():
                rows[key]=compare(a[sel],ids[sel],reference,prev["groups"][key])
            result["cases"][name]={"n":len(a),"parents":prev["parent_count"],"groups":rows}
            print("AU6_PARENT_CASE",name,json.dumps({k:{"rows":v["rows"],"parents":v["distinct_parent_ids"],"original":v["baseline"]["contrast"],"parent_weighted":v["equal_parent_within_bin"]["contrast"],"parent_bias":v["equal_parent_within_bin"]["contrast_bias"],"common_gate_difference":v["bias_difference_from_common_gate"]} for k,v in rows.items()}),flush=True)
        result["paired_radial_support"]={k:{"contrast":old["paired_observed"][k]["all_azimuth"]["contrast"],"bins":[{"edges":b["edges"],"n":b["n"],"supported":"vc" in b} for b in old["paired_observed"][k]["all_azimuth"]["bins"]]} for k in ("truth","observed")}
        result.update(status="parent_multiplicity_diagnostic_completed",original_result_blob=ORIGINAL_BLOB,original_collection_blob=COLLECTION_BLOB,checkpoint_groups=35,replayed_original_group_curves=15,original_source_rows=old["mock"]["total_rows"])
    except Exception as exc:
        result["error"]=type(exc).__name__+": "+str(exc)[:1000]
        raise
    finally:
        C.write(out/"results.json",result)
        (out/"SHA256SUMS").write_text(C.sha_file(out/"results.json")+"  results.json\n")
        print("AU6_PARENT_STATUS",result["status"],flush=True)
if __name__=="__main__":main()
