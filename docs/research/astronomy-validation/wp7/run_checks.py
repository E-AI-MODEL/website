"""Replay bounded offline tests from extracted, hydrated standalone research files."""
import argparse, hashlib, json, math, os, platform, subprocess, sys
from pathlib import Path
from verify_bundle import need,hashes
def j(p):return json.loads(Path(p).read_text())
def close(a,b,tol=1e-8):
    need((a is None and b is None) or (a is not None and b is not None and math.isfinite(a) and math.isfinite(b) and abs(a-b)<=tol),"archived numerical comparison differs: "+str((a,b)))
def main():
    p=argparse.ArgumentParser();p.add_argument("--bundle",type=Path,required=True);p.add_argument("--work",type=Path,required=True);p.add_argument("--out",type=Path,required=True);p.add_argument("--suite",choices=["legacy","science"],required=True);a=p.parse_args()
    bundle=a.bundle.resolve();work=a.work.resolve();out=a.out.resolve();out.mkdir(parents=True,exist_ok=False)
    report={"suite":a.suite,"status":"execution_error","tests":[],"python":platform.python_version(),"full_source_rerun":False,"independent_review_completed":False}
    def run(name,script,args=(),validate=None,cwd=None):
        cmd=[sys.executable,str(work/script),*map(str,args)] if script else [sys.executable,*map(str,args)]
        rec={"name":name,"command":cmd,"status":"started"};report["tests"].append(rec)
        with (out/(name+".log")).open("w") as log:
            try:
                cp=subprocess.run(cmd,cwd=cwd or work,stdout=log,stderr=subprocess.STDOUT,timeout=600,check=False,env={**os.environ,"OPENBLAS_NUM_THREADS":"1","OMP_NUM_THREADS":"1"})
                rec["exit_code"]=cp.returncode
                need(cp.returncode==0,name+" command failed")
                if validate:rec["comparison"]=validate()
                rec["status"]="passed"
            except Exception as e:rec.update(status="failed",error=type(e).__name__+": "+str(e)[:500])
        rec["log_sha256"]=hashes(out/(name+".log"))[1]
    def wp1():
        old=j(bundle/"wp1/results.json");new=j(work/"wp1/results.json")
        need(old["tolerances"]==new["tolerances"] and old["cases_by_group"]==new["cases_by_group"],"WP1 test conditions changed")
        need(new["results"]["original"]["all"]["comparisons"]==33840 and new["results"]["original"]["all"]["total_failed"]==0,"WP1 primary gate")
        for k,groups in old["results"].items():
            for g,v in groups.items():
                for field in ("comparisons","total_failed","failures_by_quantity"):
                    need(new["results"][k][g][field]==v[field],"WP1 mutation result changed")
        need(new["exploratory_period_failures"]==old["exploratory_period_failures"],"WP1 period diagnostic differs")
        return {"comparisons":33840,"all_original_gates_and_mutation_counts_match":True,"result_bytes_equal":hashes(bundle/"wp1/results.json")[1]==hashes(work/"wp1/results.json")[1],"original_values_bytes_equal":hashes(bundle/"wp1/original-results.json")[1]==hashes(work/"wp1/original-results.json")[1]}
    def mock():
        old=j(bundle/"wp6a/run-results/results.json");new=j(out/"wp6a/results.json")
        need(new["status"]==old["status"] and new["checks"]==old["checks"] and set(new["scenarios"])==set(old["scenarios"]),"mock scope changed")
        n=0
        for k,v in old["scenarios"].items():
            w=new["scenarios"][k];need(w["counts"]==v["counts"],"mock membership changed")
            for part in ("contrast","truth_interpolated_contrast"):close(v["full"][part],w["full"][part]);n+=1
            for key,sector in v["sectors"].items():close(sector["contrast"],w["sectors"][key]["contrast"]);n+=1
        return {"scenario_count":15,"contrast_comparisons":n,"max_abs_allowed_kms":1e-8}
    def equilibrium():
        old=j(bundle/"wp6c/run-results/results.json");new=j(out/"wp6c/results.json")
        need(new["status"]==old["status"] and new["parameters"]==old["parameters"],"equilibrium scope changed")
        x=old["wp6b_archive_audit"];y=new["wp6b_archive_audit"]
        for k in ("total_contrasts","jointly_supported","missing","bands_gt_kms","bins_with_count_changes","sign_changes"):need(x[k]==y[k],"archive audit changed "+k)
        close(x["max_abs_delta"],y["max_abs_delta"])
        n=0
        for k,v in old["equilibrium_quadrature"].items():
            for key,z in v["contrast"].items():close(z,new["equilibrium_quadrature"][k]["contrast"][key]);n+=1
        for k,v in old["monte_carlo"].items():
            w=new["monte_carlo"][k];need([z["seed"] for z in v]==[z["seed"] for z in w],"seed changed")
            for z,t in zip(v,w,strict=True):
                for key,val in z["contrast"].items():close(val,t["contrast"][key]);n+=1
        return {"contrast_comparisons":n,"archived_WP6b_contrasts":y["jointly_supported"],"max_abs_allowed_kms":1e-8}
    try:
        if a.suite=="legacy":
            need(platform.python_version()=="3.13.5","wrong legacy Python")
            report["node"]=subprocess.check_output(["node","--version"],text=True).strip();need(report["node"]=="v22.16.0","wrong Node version")
            run("wp1","wp1/audit.py",validate=wp1)
            run("wp4a-protocol","wp4a/validate_protocol.py")
            run("wp4a-negative","wp4a/negative_controls.py")
            run("wp4b-physics","wp4b/test_physics.py")
        else:
            need(platform.python_version()=="3.12.10","wrong science Python")
            run("wp5a-preflight","wp5a/reconstruct.py",("--test-only","--out",out/"wp5a"))
            run("wp6a-mocks","wp6a/controlled_mocks.py",("--out",out/"wp6a"),mock)
            run("wp6c-equilibrium","wp6c/equilibrium_audit.py",("--out",out/"wp6c"),equilibrium)
            def checkpoints():
                new=j(out/"wp6d-checkpoint/results.json");old=j(bundle/"wp6d/au6-checkpoint-fixtures/results.json")
                need(new==old and new["passed"]==11,"checkpoint fixture replay differs")
                return {"fixture_count":11,"exact_JSON_equality":True}
            run("wp6d-checkpoint","wp6d/auriga_checkpoints.py",("--out",out/"wp6d-checkpoint"),checkpoints)
            run("wp6d-parent-fixtures",None,("-c","import json; import auriga_parent_diagnostic as d; x=d.fixtures(); assert len(x)==4 and all(x.values()); print(json.dumps(x))"),cwd=work/"wp6d")
        report["passed"]=sum(t["status"]=="passed" for t in report["tests"])
        report["expected"]=4 if a.suite=="legacy" else 5
        need(report["passed"]==report["expected"]==len(report["tests"]),"one or more replay tests failed")
        report["status"]="bounded_offline_replay_passed"
    except Exception as e:
        report["error"]=type(e).__name__+": "+str(e)[:500]
        raise
    finally:
        (out/"report.json").write_text(json.dumps(report,indent=2,sort_keys=True,allow_nan=False)+"\n")
        print("WP7_REPLAY",json.dumps(report),flush=True)
if __name__=="__main__":main()
