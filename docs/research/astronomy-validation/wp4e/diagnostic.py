"""Known diagnostic rotation curves. All mass parameters remain frozen."""
import os
os.environ["OPENBLAS_NUM_THREADS"]="1"
os.environ["OMP_NUM_THREADS"]="1"
import argparse,hashlib,json,sys,subprocess,platform
from pathlib import Path
import numpy as np
import scipy
from scipy.linalg import cholesky,solve_triangular
from scipy.special import ndtr,logsumexp
from scipy.optimize import brentq
HERE=Path(__file__).resolve().parent
ROOT=HERE.parent
sys.path.insert(0,str(ROOT/"wp4d"))
from external_predict import get_params,circspeed,blob,BASE
from fit_development import scenarios as development_scenarios
P=json.loads((HERE/"protocol.json").read_text())
def need(ok,msg):
    if not ok: raise ValueError(msg)
def save(path,value):
    Path(path).write_text(json.dumps(value,indent=2,allow_nan=False)+"\n")
def lock():
    files={"wp4e/protocol.json":"dc28c557a88fa4c5d3dd489092a696374b94de10","wp1/fixture.json":P["locks"]["fixture_blob"],"wp4a/protocol.json":P["locks"]["protocol_blob"],"wp4d/external_predict.py":P["locks"]["predict_blob"],"wp4b/physics.py":"1e0323f01d7ef6e75a878b44b1569bdc3c2c9173","wp4b/fit_development.py":"a5e937f8e6cb3eb051001f6614f7cf410b25e4ed","wp4c/results/SHA256SUMS":"1e7c4f7fc410fa3e7829d6bdfbfce1cdb5987f86","wp4c/extension-results/SHA256SUMS":"5c07d93c029cf5c0cc4a5e3d0e15610946795967"}
    for f,h in files.items():need(blob(ROOT/f)==h,"changed locked input: "+f)
    need(P["metrics"]["no_selection"] is True and P["metrics"]["no_bayes_factor_between_datasets"] is True and P["covariance"]["no_pooled_families"] is True,"diagnostic scope")
def curves(p,model,r,geo):
    g=0 if model=="M4" else 1
    return np.column_stack([circspeed(v,p,g,geo["H"],geo["bh"]) for v in r])
def covariance(family,table,s,q):
    r=table[:,0]
    dr=r[:,None]-r
    K=s["w"]+(1-s["w"])*np.exp(-.5*(dr/s["L"])**2)
    err={"mean":table[:,2:4].mean(1),"lower":table[:,2],"upper":table[:,3]}[s["err"]]
    if family=="poder2023":
        C=np.outer(err,err)*((1-s["rho"])*np.eye(len(r))+s["rho"]*K)
    else:C=np.diag(err**2)+s["f"]**2*np.outer(q,q)*K
    need(np.all(np.isfinite(C)) and np.allclose(C,C.T,rtol=0,atol=1e-13),"invalid covariance")
    cholesky(C,lower=True)
    return C
def mixture_quantile(mu,sd,prob):
    mu=np.asarray(mu)
    need(np.isfinite(sd) and sd>0 and np.all(np.isfinite(mu)),"invalid mixture")
    return float(brentq(lambda v:np.mean(ndtr((v-mu)/sd))-prob,float(mu.min()-12*sd),float(mu.max()+12*sd),xtol=1e-10))
def mix_score(mu,y,C):
    L=cholesky(C,lower=True)
    residual=solve_triangular(L,(mu-y).T,lower=True)
    lp=-.5*np.sum(residual**2,axis=0)-np.log(np.diag(L)).sum()-.5*len(y)*np.log(2*np.pi)
    total=float(logsumexp(lp)-np.log(len(lp)))
    # ESS of integration weights, not chain ESS.
    w=np.exp(lp-logsumexp(lp))
    ess=float(1/(w@w))
    if len(lp)>1:
        need(len(lp)==16000,"unexpected chain size")
        chains=[float(logsumexp(v)-np.log(len(v))) for v in lp.reshape(4,4000)]
        spread=(max(chains)-min(chains))/len(y)
        flagged=bool(spread>.1 or ess<100)
    else:chains=[total];spread=0.;flagged=False
    return dict(logscore=total,logscore_per_row=total/len(y),chain_logscore=chains,chain_spread_per_row=spread,weight_ess=ess,tail_sensitive=flagged)
def summary(mu,y,C,table,family):
    mean=mu.mean(0)
    e=mean-y
    l,h=np.quantile(mu,[.05,.95],axis=0)
    lo=np.array([mixture_quantile(mu[:,i],np.sqrt(C[i,i]),.05) for i in range(len(y))])
    hi=np.array([mixture_quantile(mu[:,i],np.sqrt(C[i,i]),.95) for i in range(len(y))])
    s={"rmse":float(np.sqrt(np.mean(e**2))),"bias":float(e.mean()),"centered_rmse":float(np.sqrt(np.mean((e-e.mean())**2))),"mae":float(np.mean(np.abs(e))),"published_interval_agreement":int(np.sum((mean>=y-table[:,2])&(mean<=y+table[:,3]))),"latent_interval_agreement90":int(np.sum((y>=l)&(y<=h))),"surrogate_predictive_agreement90":int(np.sum((y>=lo)&(y<=hi))),"posterior_mean":mean.tolist(),"signed_residual":e.tolist(),"latent_q05":l.tolist(),"latent_q95":h.tolist(),"surrogate_q05":lo.tolist(),"surrogate_q95":hi.tolist(),**mix_score(mu,y,C)}
    need(abs(s["rmse"]**2-s["bias"]**2-s["centered_rmse"]**2)<1e-9,"residual decomposition")
    if family=="feng2026":
        a=np.zeros(len(y))
        for v in (13.50,14.46):
            ix=np.where(np.isclose(table[:,0],v,rtol=0,atol=1e-9))[0];need(len(ix)==1,"contrast radius");a[ix]=.5
        for v in (10.52,11.42):
            ix=np.where(np.isclose(table[:,0],v,rtol=0,atol=1e-9))[0];need(len(ix)==1,"contrast radius");a[ix]=-.5
        delta=mu@a;observed=float(y@a);sd=float(np.sqrt(a@C@a))
        s["dip_bump_contrast"]={"observed_kms":observed,"posterior_mean_kms":float(delta.mean()),"latent_q05_q95":np.quantile(delta,[.05,.95]).tolist(),"surrogate_q05_q95":[mixture_quantile(delta,sd,.05),mixture_quantile(delta,sd,.95)],"work_error_sd":sd}
    return s
def run(out):
    lock()
    data={k:np.array(v,dtype=float) for k,v in json.loads((ROOT/"wp1/fixture.json").read_text()).items()}
    geo=development_scenarios()
    need(len(P["scenarios"])==20 and all(len(v)==P["datasets"][k]["rows"] and v.shape[1]==4 and np.all(np.isfinite(v)) and np.all(v[:,2:]>0) for k,v in data.items()),"unexpected fixture or scenario count")
    # Analytic Gaussian mixture and shape contrast checks.
    m=np.array([0.]);s=1.
    need(abs(mixture_quantile(m,s,.95)-1.64485362695147)<1e-10,"normal quantile")
    y=np.array([1.,-1.]);C=np.array([[4.,1.],[1.,9.]])
    lp=mix_score(np.array([[0.,0.]]),y,C)["logscore"]
    ref=-.5*(y@np.linalg.solve(C,y)+np.linalg.slogdet(C)[1]+2*np.log(2*np.pi))
    need(abs(lp-ref)<1e-12,"Gaussian density")
    r=np.concatenate([v[:,0] for v in data.values()])
    js=(ROOT/"wp1/source-extract.js").read_text()+"\nconsole.log(JSON.stringify("+json.dumps(r.tolist())+".map(r=>vParts(r).total)));"
    original=np.array(json.loads(subprocess.check_output(["node","-e",js],text=True)))
    base=np.array([list(BASE.values())])
    calculated=curves(base,"M0",r,geo["primary"])[0]
    js_error=float(np.max(np.abs(original-calculated)))
    need(js_error<1e-9,"M0 regression")
    pre={"status":"passed","M0_JS_comparisons":len(r),"max_abs_JS_difference_kms":js_error,"normal_quantile_and_density":"passed","protocol_blob":blob(HERE/"protocol.json"),"versions":{"python":platform.python_version(),"numpy":np.__version__,"scipy":scipy.__version__}}
    records=[];cache={};checked=set()
    # The cache is keyed only by frozen development settings and requested radii.
    for family,table in data.items():
        cfg=P["datasets"][family]
        common=[(name,{**cfg["base"],**setting}) for name,setting in P["scenarios"].items()]
        extras=[(name,{**cfg["base"],"dev":"primary","prior":"log",**setting}) for name,setting in cfg["extra"].items()]
        need(len(common)+len(extras)==P["counts"][family],"dataset scenario count")
        q=curves(base,"M0",table[:,0],geo["primary"])[0]
        for name,setting in common+extras:
            C=covariance(family,table,setting,q)
            # Covariance must not depend on measured target velocities.
            altered=table.copy();altered[:,1]+=10000
            need(np.array_equal(C,covariance(family,altered,setting,q)),"target-dependent covariance")
            radii=table[:,0]*setting["rscale"]
            y=table[:,1]+setting["offset"]
            models={}
            for model in P["models"]:
                key=(family,model,setting["dev"],setting["prior"],setting["rscale"])
                if key not in cache:
                    p,h=get_params(model,setting)
                    pred=curves(p,model,radii,geo[setting["dev"]])
                    need(np.all(np.isfinite(pred)) and np.all(pred>0),"invalid frozen prediction")
                    cache[key]=(pred,h)
                    if model!="M0":checked.add((model,setting["dev"],setting["prior"],h))
                mu,h=cache[key]
                models[model]={"posterior_sha256":h,"n_draws":len(mu),**summary(mu,y,C,table,family)}
            for model,v in models.items():
                v["delta_logscore_per_row_vs_M0"]=v["logscore_per_row"]-models["M0"]["logscore_per_row"]
                v["delta_rmse_vs_M0"]=v["rmse"]-models["M0"]["rmse"]
            records.append({"dataset":family,"scenario":name,"settings":setting,"geometry":geo[setting["dev"]],"radius_kpc":radii.tolist(),"observed_kms":y.tolist(),"working_covariance":C.tolist(),"models":models})
    need(len(checked)==80 and len(records)==59 and sum(len(r["models"]) for r in records)==295,"incomplete prediction experiment")
    pre["posterior_files_verified"]=len(checked);pre["covariance_target_invariance"]=len(records)
    save(out/"preflight.json",pre)
    result={"preflight":pre,"records":records,"completed":len(records),"model_evaluations":sum(len(r["models"]) for r in records),"refit":False,"pooled_likelihood":False,"scope":"known diagnostic curves only"}
    save(out/"results.json",result)
    primary=[{"dataset":r["dataset"],"scenario":r["scenario"],"models":{m:{k:v[k] for k in ("rmse","bias","centered_rmse","published_interval_agreement","surrogate_predictive_agreement90","delta_logscore_per_row_vs_M0","tail_sensitive")} for m,v in r["models"].items()}} for r in records if r["scenario"] in ("primary_log","primary_linear")]
    overview={}
    for family in data:
        z=[r for r in records if r["dataset"]==family]
        overview[family]={m:{"scenarios":len(z),"lower_rmse":sum(r["models"][m]["delta_rmse_vs_M0"]<0 for r in z),"higher_work_logscore":sum(r["models"][m]["delta_logscore_per_row_vs_M0"]>0 for r in z),"tail_sensitive":sum(r["models"][m]["tail_sensitive"] for r in z),"rmse_range":[min(r["models"][m]["rmse"] for r in z),max(r["models"][m]["rmse"] for r in z)]} for m in P["models"]}
    contrast=[{"scenario":r["scenario"],"models":{m:v["dip_bump_contrast"] for m,v in r["models"].items()}} for r in records if r["dataset"]=="feng2026" and r["scenario"] in ("primary_log","primary_linear","bootstrap_only")]
    sm={"preflight":pre,"completed":len(records),"model_evaluations":295,"primary":primary,"overview":overview,"feng_contrast":contrast,"refit":False}
    save(out/"summary.json",sm)
    print("RESULT "+json.dumps(sm,allow_nan=False),flush=True)
    paths=sorted(p for p in out.iterdir() if p.is_file() and p.name!="SHA256SUMS")
    (out/"SHA256SUMS").write_text("".join(hashlib.sha256(p.read_bytes()).hexdigest()+"  "+p.name+"\n" for p in paths))
if __name__=="__main__":
    ap=argparse.ArgumentParser();ap.add_argument("--out",required=True,type=Path)
    a=ap.parse_args();a.out.mkdir(parents=True,exist_ok=False);run(a.out)
