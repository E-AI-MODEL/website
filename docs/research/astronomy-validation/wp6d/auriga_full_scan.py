"""Collect every Au6 batch audit and assemble only a complete verified catalogue."""
import argparse, json, re, shutil
from pathlib import Path
import numpy as np
import auriga_batch_scan as B
import auriga_checkpoints as C
import auriga_transport_recovery as T
import auriga_pilot as A

PLAN_SHA="340526ddba505904760c763a755eccb1c5a40445a39e64c96409c95623773d98"
PILOTS={0:{"run":46604626502,"artifact":15464949108},6:{"run":46604645285,"artifact":15466335234}}
AUDIT_PATTERN=re.compile(r"au6-group-(\d+)-audit-attempt-(\d+)")
CHECKPOINT_PATTERN=re.compile(r"au6-selected-group-(\d+)-attempt-(\d+)")
ALLOWED_AUDIT_FILES={"plan.json","progress.json","results.json","SHA256SUMS"}
HERE=Path(__file__).resolve().parent

def need(ok,msg):
    if not ok:raise ValueError(msg)

def checked_audit(source,dest,gid,attempt,plan,hashes):
    need(source.is_dir(),"audit directory missing")
    names={f.name for f in source.iterdir()}
    need(names<=ALLOWED_AUDIT_FILES and {"results.json","SHA256SUMS"}<=names,"unexpected/missing audit files")
    need(all(f.is_file() and not f.is_symlink() for f in source.iterdir()),"audit contains nonregular file")
    sums={}
    for line in (source/"SHA256SUMS").read_text().splitlines():
        hit=re.fullmatch(r"([0-9a-f]{64})  ([a-z]+\.json)",line)
        need(hit is not None and hit[2] not in sums,"invalid audit checksum record")
        sums[hit[2]]=hit[1]
    need(set(sums)==names-{"SHA256SUMS"},"incomplete audit checksums")
    for name,value in sums.items():
        need(C.sha_file(source/name)==value,"audit checksum mismatch "+name)
    s=json.loads((source/"results.json").read_text())
    need(s.get("group_id")==gid,"audit group mismatch")
    need(s.get("scientific_external_comparison_completed") is False,"invalid group scientific claim")
    need(s.get("raw_catalogue_archived") is False and s.get("full_archive_downloaded") is False,"unexpected group source scope")
    if "plan.json" in names:
        need(C.sha_file(source/"plan.json")==PLAN_SHA,"audit plan bytes changed")
        need(json.loads((source/"plan.json").read_text())==plan,"audit plan changed")
    if "code_hashes" in s:
        need(s["code_hashes"]==hashes,"audit source code changed")
    successful=s.get("status")=="real_group_checkpoint_completed"
    if successful:
        need("plan.json" in names and s.get("code_hashes")==hashes,"missing successful audit provenance")
        need(s.get("plan_sha256")==PLAN_SHA and s.get("group")==plan["groups"][gid],"audit group coverage")
        need(s.get("processed_files")==len(plan["groups"][gid]["file_ids"]),"audit incomplete member coverage")
        need(s.get("fixtures",{}).get("original_selection_and_accounting_exact") is True,"selection equivalence fixture missing")
        need(s["fixtures"]["positive_source_radius_rejected"] is True,"source sign fixture missing")
        need(s["download_bytes"]<=s["transfer_budget_bytes"]==B.GROUP_BUDGET,"group transport budget")
        cp=s["checkpoint_audit"]
        need(cp["group_id"]==gid and cp["plan_sha256"]==PLAN_SHA and cp["members"]==s["members"],"checkpoint audit identity mismatch")
    shutil.copytree(source,dest)
    return s,{"group_id":gid,"attempt":attempt,"status":s.get("status"),"audit_path":dest.name,"results_sha256":sums["results.json"],"error":s.get("error")}

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--audit-root",type=Path,required=True)
    parser.add_argument("--checkpoint-root",type=Path,required=True)
    parser.add_argument("--out",type=Path,required=True)
    args=parser.parse_args()
    out=args.out;out.mkdir(parents=True,exist_ok=False)
    archive=out/"audits";archive.mkdir()
    status={"status":"collection_error","scientific_external_comparison_completed":False,"raw_catalogue_archived":False,"full_archive_downloaded":False,"plan_sha256":PLAN_SHA,"audits":[],"chosen":[],"issues":[]}
    result={"status":"not_completed","scientific_external_comparison_completed":False,"raw_catalogue_archived":False,"full_archive_downloaded":False}
    try:
        manifest,contract,files,plan,hashes=B.load_inputs()
        need(C.sha_bytes(C.encoded(plan))==PLAN_SHA,"assembled plan differs from pilot")
        C.write(out/"plan.json",plan)
        candidates={}
        # Verify and archive every existing audit before any scientific merge.
        sources=[(g,0,HERE/("au6-group-%d-audit"%g),args.checkpoint_root/("pilot-%d"%g)) for g in PILOTS]
        if args.audit_root.is_dir():
            for path in sorted(args.audit_root.iterdir()):
                match=AUDIT_PATTERN.fullmatch(path.name)
                if match is None:
                    status["issues"].append("unexpected audit artifact "+path.name);continue
                g,attempt=map(int,match.groups())
                if g in PILOTS or not 0<=g<len(plan["groups"]) or attempt<1:
                    status["issues"].append("invalid audit identity "+path.name);continue
                sources.append((g,attempt,path,args.checkpoint_root/("au6-selected-group-%d-attempt-%d"%(g,attempt))))
        seen=set()
        for g,attempt,source,cp in sorted(sources,key=lambda x:(x[0],x[1])):
            try:
                need((g,attempt) not in seen,"duplicate group attempt")
                seen.add((g,attempt))
                s,info=checked_audit(source,archive/("group-%02d-attempt-%03d"%(g,attempt)),g,attempt,plan,hashes)
                status["audits"].append(info)
                if s["status"]=="real_group_checkpoint_completed":
                    candidates.setdefault(g,[]).append((attempt,s,cp))
            except Exception as exc:
                status["issues"].append("audit group %d attempt %d: %s: %s"%(g,attempt,type(exc).__name__,str(exc)[:400]))
        # Match every selected artifact to a verified successful audit.
        if args.checkpoint_root.is_dir():
            for path in args.checkpoint_root.iterdir():
                if path.name in ("pilot-0","pilot-6"):continue
                match=CHECKPOINT_PATTERN.fullmatch(path.name)
                if match is None or tuple(map(int,match.groups())) not in seen:
                    status["issues"].append("checkpoint without matching audit "+path.name)
        chosen={}
        for g in range(len(plan["groups"])):
            opts=candidates.get(g,[])
            if not opts:continue
            base=opts[0][1]["checkpoint_audit"]
            if any(x[1]["checkpoint_audit"]["array_stats"]!=base["array_stats"] or x[1]["checkpoint_audit"]["npz_sha256"]!=base["npz_sha256"] for x in opts):
                status["issues"].append("contradictory successful checkpoints for group %d"%g);continue
            for attempt,s,cp in sorted(opts,key=lambda x:x[0],reverse=True):
                try:
                    need(cp.is_dir(),"selected checkpoint artifact absent")
                    need({p.name for p in cp.iterdir()}=={"selected.npz","audit.json"},"unexpected checkpoint artifact contents")
                    need(all(p.is_file() and not p.is_symlink() for p in cp.iterdir()),"nonregular checkpoint file")
                    audit=json.loads((cp/"audit.json").read_text())
                    need(audit==s["checkpoint_audit"],"selected artifact audit differs from durable group result")
                    need(C.sha_file(cp/"selected.npz")==audit["npz_sha256"],"selected artifact NPZ hash mismatch")
                    need((cp/"selected.npz").stat().st_size==s["checkpoint_size_bytes"]<=C.MAX_CHECKPOINT_BYTES,"selected artifact length mismatch")
                    chosen[g]=(attempt,s,cp)
                    status["chosen"].append({"group_id":g,"attempt":attempt,"artifact":cp.name,"pilot_provenance":PILOTS.get(g),"source_rows":sum(r["counts"]["rows"] for r in s["members"]),"files":s["processed_files"],"selected_rows":audit["array_stats"]["selected_rows"],"paired_rows":audit["array_stats"]["paired_rows"],"derived_bytes":audit["array_stats"]["derived_bytes"],"range_bytes":s["download_bytes"],"npz_sha256":audit["npz_sha256"]})
                    break
                except Exception as exc:
                    status["issues"].append("selected group %d attempt %d: %s: %s"%(g,attempt,type(exc).__name__,str(exc)[:400]))
        status["missing_groups"]=sorted(set(range(len(plan["groups"])))-set(chosen))
        status["completed_groups"]=len(chosen)
        for k in ("files","source_rows","selected_rows","paired_rows","derived_bytes","range_bytes"):
            status["total_"+k]=sum(x[k] for x in status["chosen"])
        status["aggregate_memory_bound_bytes"]=C.MAX_SELECTED_BYTES
        print("AU6_COLLECTION",json.dumps({k:v for k,v in status.items() if k not in ("audits","chosen")}),flush=True)
        need(not status["issues"],"collection integrity issues; see collection.json")
        need(not status["missing_groups"],"incomplete catalogue groups; see collection.json")
        need(status["total_files"]==277 and status["total_source_rows"]==804707820,"complete catalogue count differs")
        need(status["total_derived_bytes"]<=C.MAX_SELECTED_BYTES,"predeclared aggregate selected-memory bound exceeded; all group audits preserved")
        # Use the already verified global merge, not a combination of group contrasts.
        prior=json.loads(T.ORIGINAL.read_text())
        need(prior["force"]["passed"] and len(prior["force"]["rows"])==121,"original force gate")
        need(np.array_equal(np.array([r["R_kpc"] for r in prior["force"]["rows"]]),A.GRID),"original reference radii changed")
        ref=np.array([r["vc_kms"] for r in prior["force"]["rows"]])
        merged=C.merge(plan,manifest,[chosen[g][2] for g in range(len(plan["groups"]))],ref)
        need(merged["checkpoint_plan_sha256"]==PLAN_SHA,"merge plan hash")
        need(merged["mock"]["total_rows"]==804707820 and len(merged["mock"]["members"])==277,"merged source count")
        for family,c in contract["families"].items():
            f=merged["mock"]["family_accounting"][family]
            need(f["rows"]==c["total"] and f["files"]==c["count"],"merged family count")
        need(merged["checkpoint_stats"]["selected_rows"]==status["total_selected_rows"] and merged["checkpoint_stats"]["paired_rows"]==status["total_paired_rows"],"merged derived counts")
        need(merged["tracer_cases"]["primary_20_300Myr"]["groups"]["all_azimuth"]["contrast"] is not None,"primary contrast unsupported")
        result.update(merged)
        result.update(status="auriga_mock_pilot_completed",scientific_external_comparison_completed=True,raw_catalogue_archived=False,full_archive_downloaded=False,force_archive_blob=T.ORIGINAL_RESULT_BLOB,force=prior["force"],source_contract=contract["version"],source_identity=manifest["source_identity"],completed_groups=35,total_remote_range_bytes=status["total_range_bytes"])
        status["status"]="all_groups_and_scientific_merge_completed"
        print("AU6_FULL_SCIENCE",json.dumps({"rows":merged["mock"]["total_rows"],"selected":merged["mock"]["selected_young"],"parents":merged["mock"]["unique_young_parents"],"paired":status["total_paired_rows"],"cases":{k:{"n":v["n"],"parent_count":v["parent_count"],"all":v["groups"]["all_azimuth"]["contrast"],"bias":v["groups"]["all_azimuth"]["contrast_bias"],"wedges":[v["groups"][str(o)+"/wedge"]["contrast"] for o in (0,90,180,270)]} for k,v in merged["tracer_cases"].items()}}),flush=True)
    except Exception as exc:
        status["error"]=type(exc).__name__+": "+str(exc)[:1000]
        result["error"]=status["error"]
        raise
    finally:
        C.write(out/"collection.json",status);C.write(out/"results.json",result)
        (out/"SHA256SUMS").write_text("".join(C.sha_file(f)+"  "+str(f.relative_to(out))+"\n" for f in sorted(out.rglob("*")) if f.is_file() and f!=out/"SHA256SUMS"))
        print("AU6_FULL_STATUS",status["status"],flush=True)
if __name__=="__main__":main()
