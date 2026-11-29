"""Frozen WP4c extension. Reuse the verified WP4c sampler without editing it.
One batch per worker. All data and outputs are development-only or synthetic.
"""
import os
os.environ["OPENBLAS_NUM_THREADS"]="1"
os.environ["OMP_NUM_THREADS"]="1"
import argparse, hashlib, json, math, platform, subprocess, sys, traceback
from pathlib import Path
import numpy as np
from scipy.linalg import cholesky, solve_triangular
from scipy.special import logsumexp
from scipy.stats import multivariate_normal
import sample as S
from fit_development import CFG, BASE, KEYS, PROTOCOL_BLOB, scenarios, positions, read_development, covariance, prediction_and_jac, metrics, conditional, blob
from physics import H0
HERE=Path(__file__).resolve().parent
PLAN=json.loads((HERE/"extension-plan.json").read_text())
def need(ok,msg):
    if not ok: raise ValueError(msg)
def save(path,value):
    path.write_text(json.dumps(value,indent=2,allow_nan=False)+"\n")
def sha_array(a):
    return hashlib.sha256(np.asarray(a,dtype="<f8").tobytes()).hexdigest()
def getmodel(mid):
    return next(m for m in CFG["models"] if m["id"]==mid)
def gate():
    S.lock()
    need(blob(HERE/"sample.py")==PLAN["sampler_blob"],"sampler changed")
    need(blob(HERE/"extension-requirements.txt")==PLAN["env_lock_blob"],"environment lock changed")
    need(PROTOCOL_BLOB==PLAN["protocol_blob"],"protocol changed")
    cases=[c for batch in PLAN["batches"].values() for c in batch]
    counts={k:sum(c["kind"]==k for c in cases) for k in ("block","sensitivity","synthetic")}
    expected_counts={"block":PLAN["counts"]["blocks"],"sensitivity":PLAN["counts"]["sensitivity"],"synthetic":PLAN["counts"]["synthetic"]}
    need(counts==expected_counts and len(cases)==PLAN["counts"]["total"]==154,"case counts")
    need(len(set(c["id"] for c in cases))==154,"case ids")
    expected={(m,p,b) for m in ("M1","M2","M3","M4") for p in ("log","linear") for b in ("ou_block_1","ou_block_2","ou_block_3","bovy_block_1","bovy_block_2","bovy_block_3")}
    need({(c["model"],c["prior"],c["scope"]) for c in cases if c["kind"]=="block"}==expected,"block design")
    need({(c["model"],c["scenario"],c["prior"]) for c in cases if c["kind"]=="sensitivity"}=={(m,s,"log") for m in ("M1","M2","M3","M4") for s in scenarios() if s!="primary"},"sensitivity design")
    synth=[c for c in cases if c["kind"]=="synthetic" and c["truth_mode"]=="prior_generated"]
    for prior in ("log","linear"):
        for i in range(8):
            pair=[c for c in synth if c["prior"]==prior and c["replicate"]==i]
            need(len(pair)==2 and {c["model"] for c in pair}=={"M3","M4"} and len({c["generation_seed"] for c in pair})==1,"synthetic pairing")
    return counts
def heldout_indices(data,scope):
    fam,_,i=scope.split("_")
    rows=np.arange(28) if fam=="ou" else np.arange(28,71)
    groups=np.digitize(data["native"][rows],[10,15] if fam=="ou" else [6,7],right=False)
    test=rows[groups==int(i)-1]
    train=np.setdiff1d(np.arange(71),test)
    need(len(test)>0 and len(train)+len(test)==71 and not np.intersect1d(train,test).size,"invalid block")
    return train,test
def conditional_draws(mu,C,ytrain,train,test):
    Ctt=C[np.ix_(train,train)]
    K=np.linalg.solve(Ctt,C[np.ix_(train,test)]).T
    S2=C[np.ix_(test,test)]-K@C[np.ix_(train,test)]
    return mu[...,test]+(ytrain-mu[...,train])@K.T,(S2+S2.T)/2
def draw_logdensity(y,mu,C):
    L=cholesky(C,lower=True)
    flat=np.asarray(mu).reshape(-1,len(y))
    r=solve_triangular(L,(y-flat).T,lower=True)
    a=-.5*np.sum(r*r,axis=0)-np.log(np.diag(L)).sum()-.5*len(y)*np.log(2*np.pi)
    return a.reshape(np.asarray(mu).shape[:-1])
def logmix(a):
    a=np.asarray(a)
    return float(logsumexp(a)-np.log(a.size))
def make_synthetic(c):
    rng=np.random.default_rng(c["generation_seed"])
    native=np.r_[np.linspace(6.3,19.7,28),np.linspace(4.6,8.5,43)]
    data={"native":native,"offsets":8-native[28:],"is_ou":np.arange(71)<28,"plus":np.full(28,.8),"minus":np.full(28,.8),"b_err":np.full(43,10.)}
    s=scenarios()["primary"];C,_=covariance(data,s)
    if c["truth_mode"]=="fixed_swapped":
        truth=np.array([6.4,.95,1.1,11.,2.9,.35])
        eps=rng.standard_normal(71)
    else:
        u=rng.uniform(0,1,6)
        bounds=np.array([CFG["parameters"][k]["bounds"] for k in KEYS])
        lo,hi=bounds.T
        truth=np.exp(np.log(lo)+u*np.log(hi/lo)) if c["prior"]=="log" else lo+u*(hi-lo)
        eps=rng.standard_normal(71)
    gamma=getmodel(c["model"])["gamma"]
    yt=prediction_and_jac(dict(zip(KEYS,truth)),gamma,positions(data,s),H0,0.)[0]
    L=cholesky(C,lower=True)
    data["y"]=yt+L@eps
    # A fresh artificial replicate, independent conditional on truth and C.
    rep=yt+L@np.random.default_rng(c["generation_seed"]+500000).standard_normal(71)
    return data,s,C,truth,yt,rep,eps
def preflight(out):
    counts=gate()
    # Compare log-mixture and conditional formulas against an analytic Gaussian.
    C=np.array([[4.,1.],[1.,9.]])
    train=np.array([0]);test=np.array([1]);mu=np.zeros((4,3,2));ytrain=np.array([1.])
    pred,cv=conditional_draws(mu,C,ytrain,train,test)
    need(np.allclose(pred,.25) and np.allclose(cv,[[8.75]]),"conditional Gaussian")
    got=logmix(draw_logdensity(np.array([2.]),pred,cv))
    want=float(multivariate_normal.logpdf([2.],mean=[.25],cov=[[8.75]]))
    need(abs(got-want)<1e-12,"conditional mixture score")
    # Both halos must have the same physical truth, noise vector and covariance in each pair.
    n=0
    for group in PLAN["batches"].values():
        for i,c in enumerate(group):
            if c["kind"]!="synthetic" or c["truth_mode"]!="prior_generated" or c["model"]!="M3":continue
            other=next(v for v in group if v["kind"]=="synthetic" and v["generation_seed"]==c["generation_seed"] and v["model"]=="M4")
            a,b=make_synthetic(c),make_synthetic(other)
            need(np.array_equal(a[3],b[3]) and np.array_equal(a[6],b[6]) and np.array_equal(a[2],b[2]),"paired truth/noise mismatch")
            n+=1
    need(n==16,"paired experiment count")
    # Verify all actual covariance configurations, without scoring or fitting.
    data=read_development()
    for s in scenarios().values():
        C,q=covariance(data,s)
        C2,q2=covariance({**data,"y":data["y"]+1e6},s)
        need(np.array_equal(C,C2) and np.array_equal(q,q2),"target-dependent covariance")
    # M0 block score independently agrees with the archived fixed-reference run.
    primary=json.loads((HERE.parent/"wp4b/results/primary.summary.json").read_text())
    s=scenarios()["primary"];C,q=covariance(data,s)
    mu=prediction_and_jac(BASE,1,positions(data,s),s["H"],s["bh"])[0]
    baseline={}
    for fam in ("ou","bovy"):
        r2=0;nrows=0
        for i in (1,2,3):
            train,test=heldout_indices(data,f"{fam}_block_{i}")
            cm,cc=conditional_draws(mu,C,data["y"][train],train,test)
            direct=metrics(data["y"][test],cm,cc)
            need(abs(float(draw_logdensity(data["y"][test],cm,cc))-direct["log_score"])<1e-10,"M0 logscore")
            r2+=len(test)*direct["rmse"]**2;nrows+=len(test)
            baseline[f"{fam}_block_{i}"]={"rows":len(test),"conditional_logscore":direct["log_score"],"marginal_logscore":metrics(data["y"][test],mu[test],C[np.ix_(test,test)])["log_score"]}
        need(abs(math.sqrt(r2/nrows)-primary["summary"][0]["folds"][fam]["conditional_rmse"])<1e-9,"M0 archived baseline mismatch")
    result={"counts":counts,"paired_prior_generated_cases":n,"covariance_target_invariance":len(scenarios()),"M0_block_reference":baseline,"status":"passed","reserved_data_read":False}
    save(out/"preflight.json",result);print(json.dumps(result,allow_nan=False),flush=True)
def run_real(c,out):
    data=read_development();s=scenarios()[c["scenario"]];C,_=covariance(data,s);model=getmodel(c["model"])
    train=np.arange(71);test=None
    if c["kind"]=="block":train,test=heldout_indices(data,c["scope"])
    ps,rounds=S.run_chain(model,c["prior"],data,s,C,train,out,CFG["mcmc"]["seed"])
    summary=S.summarise(ps,model,c["prior"],data,s,C,train,test,out,rounds,CFG["mcmc"]["seed"])
    rec={"case":c,"status":summary["status"],"draws":summary["n_draws"],"diagnostics":rounds[-1]["diagnostics"],"intervals":summary["intervals"],"a_plus_b":summary["a_plus_b"],"boundary_probability":summary["boundary_probability"],"log_parameter_correlation":summary["log_parameter_correlation"],"train_indices":train.tolist(),"test_indices":None if test is None else test.tolist(),"reserved_data_read":False}
    if test is not None:
        mu=S.all_predictions(ps,model,data,s).reshape(ps.shape[0],ps.shape[1],71)
        cond,cv=conditional_draws(mu,C,data["y"][train],train,test)
        marginal=mu[...,test]
        mu0=prediction_and_jac(BASE,1,positions(data,s),s["H"],s["bh"])[0]
        cond0,cv0=conditional_draws(mu0,C,data["y"][train],train,test)
        for label,draws,base,cov in [("conditional",cond,cond0,cv),("marginal",marginal,mu0[test],C[np.ix_(test,test)])]:
            a=draw_logdensity(data["y"][test],draws,cov)
            logscore=logmix(a);base_score=float(draw_logdensity(data["y"][test],base,cov))
            saved=summary["predictions"][label]["block_log_predictive_density"]
            need(abs(logscore-saved)<1e-8,"posterior block score mismatch")
            rec[label]={"n":len(test),"logscore":logscore,"M0_logscore":base_score,"delta":logscore-base_score,"delta_per_row":(logscore-base_score)/len(test),"chain_logscore":[logmix(x) for x in a],"rmse":summary["predictions"][label]["rmse_posterior_mean"],"bias":summary["predictions"][label]["bias"]}
    else:
        rec["development_prediction_summary"]={k:{x:v[x] for x in ("rmse_posterior_mean","observed_fraction_inside_90pct")} for k,v in summary["predictions"].items()}
    return rec
def run_synthetic(c,out):
    data,s,C,truth,yt,rep,eps=make_synthetic(c);model=getmodel(c["model"])
    ps,rounds=S.run_chain(model,c["prior"],data,s,C,np.arange(71),out,c["sampler_seed"])
    sm=S.summarise(ps,model,c["prior"],data,s,C,np.arange(71),None,out,rounds,c["sampler_seed"])
    flat=ps.reshape(-1,6);mu=S.all_predictions(ps,model,data,s)
    latent=np.quantile(mu,[.05,.95],axis=0)
    L=cholesky(C,lower=True);rng=np.random.default_rng(c["generation_seed"]+600000)
    predictive=np.quantile(mu+rng.standard_normal(mu.shape)@L.T,[.05,.95],axis=0)
    params={}
    for k in model["free"]:
        i=KEYS.index(k);v=flat[:,i];lo,hi=np.quantile(v,[.05,.95])
        params[k]={"truth":float(truth[i]),"q05":float(lo),"q95":float(hi),"inside90":bool(lo<=truth[i]<=hi),"posterior_percentile_of_truth":float(np.mean(v<truth[i]))}
    family={}
    for fam,ix in [("ou",np.arange(28)),("bovy",np.arange(28,71))]:
        family[fam]={"latent_inside90_fraction":float(np.mean((yt[ix]>=latent[0,ix])&(yt[ix]<=latent[1,ix]))),"replicate_inside90_fraction":float(np.mean((rep[ix]>=predictive[0,ix])&(rep[ix]<=predictive[1,ix]))),"latent_rmse":float(np.sqrt(np.mean((mu[:,ix].mean(0)-yt[ix])**2)))}
    np.savez_compressed(out/"synthetic-input.npz",truth=truth,observations=data["y"],latent_truth=yt,replicate=rep,white_noise=eps,covariance=C)
    return {"case":c,"status":sm["status"],"draws":sm["n_draws"],"diagnostics":rounds[-1]["diagnostics"],"truth_hash":sha_array(truth),"white_noise_hash":sha_array(eps),"covariance_hash":sha_array(C),"parameters":params,"family":family,"reserved_data_read":False}
def run_batch(name,out):
    gate();cases=PLAN["batches"][name];fail=0
    # Capture the actual environment once per worker.
    (out/"pip-freeze.txt").write_text(subprocess.check_output([sys.executable,"-m","pip","freeze"],text=True))
    for c in cases:
        p=out/c["id"];p.mkdir(exist_ok=False)
        try:
            rec=run_synthetic(c,p) if c["kind"]=="synthetic" else run_real(c,p)
            save(p/"extension-summary.json",rec)
            print("CASE "+json.dumps({"id":c["id"],"status":rec["status"],"draws":rec["draws"]}),flush=True)
            if rec["status"]!="diagnostics_passed":fail+=1
        except Exception:
            fail+=1
            (p/"failure.txt").write_text(traceback.format_exc())
            print("FAILED "+c["id"],flush=True);traceback.print_exc()
    if fail:raise RuntimeError(f"{fail} cases failed/inconclusive; outputs retained")
if __name__=="__main__":
    ap=argparse.ArgumentParser();ap.add_argument("--batch",choices=PLAN["batches"]);ap.add_argument("--preflight",action="store_true");ap.add_argument("--out",type=Path,required=True)
    a=ap.parse_args();a.out.mkdir(exist_ok=True,parents=True)
    if a.preflight:preflight(a.out)
    else:
        need(a.batch is not None,"batch required")
        run_batch(a.batch,a.out)
