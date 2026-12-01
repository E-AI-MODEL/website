"""Verify archived draws and compare M1 to a precomputed independent quadrature.
No fit, no access to the reserved datasets.
"""
import gzip,hashlib,json,math
from pathlib import Path
import numpy as np
import arviz as az
HERE=Path(__file__).resolve().parent
CFG=json.loads((HERE.parent/"wp4a/protocol.json").read_text())
KEYS=list(CFG["baseline"])
BASE=np.array(list(CFG["baseline"].values()))
def need(ok,msg):
    if not ok:raise ValueError(msg)
def interval(x):
    return np.quantile(x,[.05,.5,.95]).tolist()
def check(result_root):
    q=json.loads(gzip.decompress((HERE/"quadrature/quadrature.json.gz").read_bytes()))
    index=json.loads((result_root/"index.json").read_text())
    need(index["scope"]=="primary joint development only" and index["reserved_data_read"] is False,"scope")
    for line in (result_root/"SHA256SUMS").read_text().splitlines():
        sha,path=line.split("  ",1);need(hashlib.sha256((result_root/path).read_bytes()).hexdigest()==sha,"archive hash: "+path)
    report={"scope":index["scope"],"quadrature_checks":[],"posterior":[]}
    for model in CFG["models"][1:]:
        for prior in ("log","linear"):
            key="wp4c-posterior-"+model["id"]+"-"+prior
            a=index["posterior"][key]
            if a is None:
                report["posterior"].append({"model":model["id"],"prior":prior,"status":"missing"})
                continue
            p=result_root/key
            raw=json.loads((p/"summary.json").read_text())
            need(raw["reserved_data_read"] is False and raw["train_indices"]==list(range(71)) and raw["test_indices"] is None,"development scope")
            n=a["rounds"][-1]["draws_per_chain"]
            with np.load(p/f"round{len(a['rounds'])}.npz",allow_pickle=False) as z:
                u=z["u"];x=z["physical"]
                need(x.shape==(4,n,6) and u.shape==(4,n,len(model["free"])) and np.all(np.isfinite(x)),"shape or nonfinite draws")
                need(np.all((u>0)&(u<1)),"prior support")
                expected=np.broadcast_to(BASE,(4,n,6)).copy()
                for i,k in enumerate(model["free"]):
                    lo,hi=CFG["parameters"][k]["bounds"]
                    expected[:,:,KEYS.index(k)]=np.exp(np.log(lo)+u[:,:,i]*np.log(hi/lo)) if prior=="log" else lo+u[:,:,i]*(hi-lo)
                need(np.allclose(expected,x,rtol=1e-12,atol=1e-12),"prior map mismatch")
                need(int(z["diverging"].sum())==a["rounds"][-1]["diagnostics"]["divergences"],"divergence count")
            free={}
            for k in model["free"]:
                i=KEYS.index(k);v=x[:,:,i];lo,hi=CFG["parameters"][k]["bounds"]
                r=interval(v);pr=(np.exp(np.log(lo)+np.array([.05,.5,.95])*np.log(hi/lo)) if prior=="log" else lo+np.array([.05,.5,.95])*(hi-lo)).tolist()
                need(np.allclose(r,[a["intervals"][k][s] for s in ["q05","q50","q95"]],rtol=1e-12,atol=1e-12),"archived quantile mismatch")
                free[k]={"posterior_q05_q50_q95":r,"prior_q05_q50_q95":pr,"posterior_to_prior_90pct_width":(r[2]-r[0])/(pr[2]-pr[0])}
                if model["id"]=="M1":
                    ref=q["results"][prior][-1]["parameters"][k]
                    mean=float(v.mean());sd=float(v.std(ddof=1));se=float(az.mcse(v,method="mean"));se_sd=float(az.mcse(v,method="sd"))
                    # Frozen before reading NUTS results: five MCSE plus integration allowance.
                    dm=abs(mean-ref["mean"]);ds=abs(sd-ref["sd"])
                    good=math.isfinite(se) and math.isfinite(se_sd) and dm<=5*se+1e-5 and ds<=5*se_sd+1e-5
                    report["quadrature_checks"].append({"prior":prior,"parameter":k,"mcmc_mean":mean,"quadrature_mean":ref["mean"],"mcmc_sd":sd,"quadrature_sd":ref["sd"],"mcse_mean":se,"mcse_sd":se_sd,"mean_abs_diff":dm,"sd_abs_diff":ds,"passed":bool(good)})
            row={"model":model["id"],"prior":prior,"status":a["status"],"parameters":free,"draws":4*n}
            if "a" in model["free"]:
                row["a_b_log_correlation"]=float(np.corrcoef(np.log(x[:,:,4].ravel()),np.log(x[:,:,5].ravel()))[0,1])
                row["a_plus_b_q05_q50_q95"]=interval(x[:,:,4]+x[:,:,5])
            report["posterior"].append(row)
    report["quadrature_complete"]=len(report["quadrature_checks"])==6
    report["quadrature_passed"]=report["quadrature_complete"] and all(x["passed"] for x in report["quadrature_checks"])
    return report
if __name__=="__main__":
    import sys
    p=Path(sys.argv[1]);result=check(p)
    (p/"independent-check.json").write_text(json.dumps(result,indent=2,allow_nan=False)+"\n")
    print(json.dumps(result,allow_nan=False),flush=True)
    need(result["quadrature_passed"],"independent M1 quadrature not confirmed")
