"""WP4c initial NUTS experiment: only the frozen development families.
Sampling in a unit cube implements the two exact physical-space priors.
No reserved/known diagnostic observations opened.
"""
import os
os.environ["OPENBLAS_NUM_THREADS"]="1"
os.environ["OMP_NUM_THREADS"]="1"
os.environ["MKL_NUM_THREADS"]="1"
import argparse, hashlib, json, math, platform, subprocess, sys
from pathlib import Path
import numpy as np
import scipy
from scipy.linalg import cholesky, solve_triangular
from scipy.special import logsumexp
from scipy.integrate import quad
import jax
jax.config.update("jax_enable_x64",True)
import jax.numpy as jnp
import numpyro
import numpyro.distributions as dist
from numpyro.infer import MCMC,NUTS
import arviz as az
HERE=Path(__file__).resolve().parent
ROOT=HERE.parent
sys.path.insert(0,str(ROOT/"wp4b"))
from fit_development import CFG,BASE,KEYS,PROTOCOL_BLOB,scenarios,positions,read_development,covariance,prediction_and_jac,verify_inputs,blob
from physics import G,H0
EXPECTED={"fit_development.py":"a5e937f8e6cb3eb051001f6614f7cf410b25e4ed","physics.py":"1e0323f01d7ef6e75a878b44b1569bdc3c2c9173"}
def need(ok,msg):
    if not ok: raise ValueError(msg)
def lock():
    verify_inputs()
    for k,v in EXPECTED.items():need(blob(ROOT/"wp4b"/k)==v,"WP4b implementation changed: "+k)
def F(x,gamma):
    u=x/(1+x);v=jnp.log1p(x)-u
    if gamma==0:v=v-u*u/2
    n=3-gamma
    # Positive convergent series at small x, independent JAX port.
    series=sum(u**k/k for k in range(n,n+18))
    return jnp.where(x<.05,series,v)
def predict(p,gamma,R,z,ou,H,bh):
    md,mb,mh,c,a,b=p
    r=jnp.hypot(R,z); B=jnp.hypot(z,b); A=a+B
    D=jnp.hypot(R,A)
    r200=(G*mh*1e12/(100*(H/1000)**2))**(1/3)
    t=c*(2-gamma)
    mass=mh*1e12*F(r*t/r200,gamma)/F(t,gamma)
    disk=-G*md*1e10/D**3
    sphere=-G*(mb*1e10/(r+.6)**2+(mass+bh)/r**2)/r
    ar=(disk+sphere)*R
    az=(disk*A/B+sphere)*z
    return jnp.where(ou,jnp.sqrt(-R*ar),jnp.abs(az)/(2*jnp.pi*G*1e6))
def parameter_map(u,model,prior):
    keys=model["free"]; ix=[KEYS.index(k) for k in keys]
    bounds=jnp.array([CFG["parameters"][k]["bounds"] for k in keys])
    lo,hi=bounds[:,0],bounds[:,1]
    p=jnp.array(list(BASE.values()),dtype=jnp.float64)
    free=jnp.exp(jnp.log(lo)+u*(jnp.log(hi)-jnp.log(lo))) if prior=="log" else lo+u*(hi-lo)
    return p.at[jnp.array(ix,dtype=int)].set(free)
def make_model(model,prior,R,z,ou,H,bh,W,y):
    def f():
        u=numpyro.sample("u",dist.Uniform(0.,1.).expand([len(model["free"])]).to_event(1))
        p=parameter_map(u,model,prior)
        mu=predict(p,model["gamma"],R,z,ou,H,bh)
        res=W@(mu-y)
        # Cholesky of fixed C; omitted lognorm independent of sampled parameters.
        numpyro.factor("log_likelihood",-.5*jnp.sum(res**2))
    return f
def diagnostics(arr,extra,names):
    values={}
    for i,n in enumerate(names):
        a=arr[:,:,i]
        values[n]={"rhat":float(az.rhat(a,method="rank")),"bulk_ess":float(az.ess(a,method="bulk")),"tail_ess":float(az.ess(a,method="tail"))}
    e=extra["energy"]
    bfmi=(np.mean(np.diff(e,axis=1)**2,axis=1)/np.var(e,axis=1,ddof=1)).tolist()
    d=int(np.count_nonzero(extra["diverging"]))
    sat=int(np.count_nonzero(extra["num_steps"]>=2**CFG["mcmc"]["max_treedepth"]-1))
    good=all(math.isfinite(v) for x in values.values() for v in x.values()) and all(x["rhat"]<1.01 and x["bulk_ess"]>=400 and x["tail_ess"]>=400 for x in values.values()) and d==0 and sat==0 and all(np.isfinite(bfmi)) and min(bfmi)>=.3
    return {"parameters":values,"divergences":d,"treedepth_saturations":sat,"ebfmi":bfmi,"passed":bool(good)}
def interval(a):
    v=np.quantile(a,[.025,.05,.25,.5,.75,.95,.975],axis=0)
    return {k:x.tolist() for k,x in zip(["q025","q05","q25","q50","q75","q95","q975"],v)}
def save_json(p,obj):
    p.write_text(json.dumps(obj,indent=2,allow_nan=False)+"\n")
def run_chain(model,prior,data,s,C,train,out,seed):
    p=positions(data,s);R,z,ou=[jnp.asarray(v[train]) for v in p]
    W=solve_triangular(cholesky(C[np.ix_(train,train)],lower=True),np.eye(len(train)),lower=True)
    fn=make_model(model,prior,R,z,ou,s["H"],s["bh"],jnp.asarray(W),jnp.asarray(data["y"][train]))
    rounds=[]
    mcfg=CFG["mcmc"]
    for k in range(mcfg["max_rounds"]):
        n=mcfg["draws_per_chain"]*2**k;w=mcfg["warmup_per_chain"]*2**k
        keys=jax.random.split(jax.random.PRNGKey(seed+k),4)
        sampler=MCMC(NUTS(fn,target_accept_prob=mcfg["target_accept"],max_tree_depth=mcfg["max_treedepth"],dense_mass=True),num_warmup=w,num_samples=n,num_chains=4,chain_method="vectorized",progress_bar=False)
        sampler.run(keys,extra_fields=("energy","potential_energy","num_steps","accept_prob"))
        u=np.asarray(sampler.get_samples(group_by_chain=True)["u"])
        extra={a:np.asarray(b) for a,b in sampler.get_extra_fields(group_by_chain=True).items()}
        need(u.shape==(4,n,len(model["free"])) and np.all(np.isfinite(u)),"invalid draws")
        need(all(a.shape==(4,n) and np.all(np.isfinite(a)) for a in extra.values()),"invalid sampler diagnostics")
        ps=np.asarray(jax.vmap(jax.vmap(lambda u:parameter_map(u,model,prior)))(u))
        derived=np.stack([ps[:,:,KEYS.index(i)] for i in model["free"]],axis=-1)
        if "a" in model["free"]:
            derived=np.concatenate([derived,(ps[:,:,4]+ps[:,:,5])[:,:,None]],axis=-1)
        names=model["free"]+(["a_plus_b"] if "a" in model["free"] else [])
        dg=diagnostics(derived,extra,names)
        rec={"round":k+1,"warmup_per_chain":w,"draws_per_chain":n,"seed":seed+k,"diagnostics":dg}
        rounds.append(rec)
        np.savez_compressed(out/f"round{k+1}.npz",u=u,physical=ps,**extra)
        save_json(out/"rounds.json",rounds)
        print("ROUND "+json.dumps(rec,allow_nan=False),flush=True)
        if dg["passed"]:break
    return ps,rounds
def all_predictions(ps,model,data,s):
    pos=positions(data,s)
    f=jax.jit(jax.vmap(lambda p:predict(p,model["gamma"],*[jnp.asarray(x) for x in pos],s["H"],s["bh"])))
    return np.asarray(f(jnp.asarray(ps.reshape(-1,6))))
def summarise(ps,model,prior,data,s,C,train,test,out,rounds,seed):
    valid=bool(rounds[-1]["diagnostics"]["passed"])
    flat=ps.reshape(-1,6)
    mu=all_predictions(ps,model,data,s)
    need(np.all(np.isfinite(mu)),"nonfinite predictions")
    rng=np.random.default_rng(seed+1000)
    if test is not None:
        Ct=C[np.ix_(train,train)]
        K=np.linalg.solve(Ct,C[np.ix_(train,test)]).T
        S=C[np.ix_(test,test)]-K@C[np.ix_(train,test)]
        S=(S+S.T)/2
        cond=mu[:,test]+(data["y"][train]-mu[:,train])@K.T
        marg=mu[:,test]
        def score(m,cv):
            L=cholesky(cv,lower=True)
            r=solve_triangular(L,(data["y"][test]-m).T,lower=True)
            logp=-.5*np.sum(r*r,axis=0)-np.log(np.diag(L)).sum()-.5*len(test)*np.log(2*np.pi)
            avg=float(logsumexp(logp)-np.log(len(logp)))
            pred=m+rng.standard_normal(m.shape)@L.T
            return {"block_log_predictive_density":avg,"per_row":avg/len(test),"rmse_posterior_mean":float(np.sqrt(np.mean((m.mean(0)-data["y"][test])**2))),"bias":float(np.mean(m.mean(0)-data["y"][test])),"latent_intervals":interval(m),"predictive_intervals":interval(pred)}
        pred={"conditional":score(cond,S),"marginal":score(marg,C[np.ix_(test,test)])}
    else:
        pred={}
        for name,ix in [("ou",np.arange(28)),("bovy",np.arange(28,71))]:
            cv=C[np.ix_(ix,ix)];L=cholesky(cv,lower=True)
            m=mu[:,ix];rep=m+rng.standard_normal(m.shape)@L.T
            v=np.quantile(rep,[.05,.95],axis=0)
            pred[name]={"latent_intervals":interval(m),"predictive_intervals":interval(rep),"rmse_posterior_mean":float(np.sqrt(np.mean((m.mean(0)-data["y"][ix])**2))),"observed_fraction_inside_90pct":float(np.mean((data["y"][ix]>=v[0])&(data["y"][ix]<=v[1])))}
    bounds=CFG["parameters"];near={}
    for k in model["free"]:
        a=flat[:,KEYS.index(k)];lo,hi=bounds[k]["bounds"];u=(np.log(a)-np.log(lo))/np.log(hi/lo)
        near[k]={"lower_1pct_log":float(np.mean(u<.01)),"upper_1pct_log":float(np.mean(u>.99)),"lower_5pct_log":float(np.mean(u<.05)),"upper_5pct_log":float(np.mean(u>.95))}
    free_ix=[KEYS.index(k) for k in model["free"]]
    cor=np.corrcoef(np.log(flat[:,free_ix]),rowvar=False)
    summary={"model":model["id"],"prior":prior,"status":"diagnostics_passed" if valid else "inconclusive","rounds":rounds,"n_draws":len(flat),"intervals":{k:interval(flat[:,i]) for i,k in enumerate(KEYS)},"a_plus_b":interval(flat[:,4]+flat[:,5]),"boundary_probability":near,"log_parameter_correlation":cor.tolist(),"free_parameters":model["free"],"predictions":pred,"train_indices":train.tolist(),"test_indices":None if test is None else test.tolist(),"protocol_blob":PROTOCOL_BLOB,"versions":{"python":platform.python_version(),"numpy":np.__version__,"scipy":scipy.__version__,"jax":jax.__version__,"numpyro":numpyro.__version__,"arviz":az.__version__},"reserved_data_read":False}
    save_json(out/"summary.json",summary)
    print("SUMMARY "+json.dumps({k:summary[k] for k in ["model","prior","status","n_draws","intervals","a_plus_b","boundary_probability","log_parameter_correlation","rounds"]},allow_nan=False),flush=True)
    return summary
def preflight(out):
    lock()
    rng=np.random.default_rng(20261130)
    # Synthetic positions, independent of measured outcomes.
    R=np.r_[np.linspace(6,20,28),np.linspace(4.5,8.5,43)]
    z=np.r_[np.zeros(28),np.full(43,1.1)];ou=np.arange(71)<28
    pos=(R,z,ou);max_rel=0.;max_jac=0.;n=0
    prior_checks=[]
    for model in CFG["models"][1:]:
        for prior in ("log","linear"):
            u=rng.uniform(.01,.99,(20,len(model["free"])))
            ps=np.asarray(jax.vmap(lambda u:parameter_map(u,model,prior))(jnp.asarray(u)))
            for U,p in zip(u,ps):
                fp=dict(zip(KEYS,p));ref,J=prediction_and_jac(fp,model["gamma"],pos,H0,0.)
                v=np.asarray(predict(p,model["gamma"],R,z,ou,H0,0.))
                grad=np.asarray(jax.jacfwd(lambda x:predict(jnp.exp(x),model["gamma"],R,z,ou,H0,0.))(jnp.log(p)))
                max_rel=max(max_rel,float(np.max(np.abs(v-ref)/ref)))
                max_jac=max(max_jac,float(np.max(np.abs(grad-J)/np.maximum(np.abs(J),1.))))
                n+=len(v)+J.size
                for i,k in enumerate(model["free"]):
                    lo,hi=CFG["parameters"][k]["bounds"];x=fp[k]
                    back=np.log(x/lo)/np.log(hi/lo) if prior=="log" else (x-lo)/(hi-lo)
                    need(abs(back-U[i])<1e-12,"prior transform")
            # Before measured y: sample prior predictions, report ranges; no rejection of physical prior draws.
            uu=rng.uniform(0,1,(2048,len(model["free"])))
            pp=jax.vmap(lambda u:parameter_map(u,model,prior))(jnp.asarray(uu))
            vv=np.asarray(jax.jit(jax.vmap(lambda p:predict(p,model["gamma"],R,z,ou,H0,0.)))(pp))
            need(np.all(np.isfinite(vv)) and np.all(vv>0),"invalid prior prediction")
            prior_checks.append({"model":model["id"],"prior":prior,"draws":2048,"vc_min_max":[float(vv[:,:28].min()),float(vv[:,:28].max())],"kz_min_max":[float(vv[:,28:].min()),float(vv[:,28:].max())]})
    need(max_rel<1e-10 and max_jac<2e-5,"JAX vs verified fitter discrepancy")
    # Known analytic Gaussian: exact posterior of Normal(0,1) with observation y=1.3 +/- 0.5.
    def gaussian():
        t=numpyro.sample("t",dist.Normal(0.,1.))
        numpyro.sample("y",dist.Normal(t,.5),obs=1.3)
    m=MCMC(NUTS(gaussian,target_accept_prob=.95,max_tree_depth=12),num_warmup=2000,num_samples=4000,num_chains=4,chain_method="vectorized",progress_bar=False)
    m.run(jax.random.split(jax.random.PRNGKey(20261130),4),extra_fields=("energy","num_steps"))
    t=np.asarray(m.get_samples(group_by_chain=True)["t"]);extra={k:np.asarray(v) for k,v in m.get_extra_fields(group_by_chain=True).items()}
    dg=diagnostics(t[:,:,None],extra,["t"])
    mean=float(t.mean());sd=float(t.std(ddof=1));exact_mean=1.3/1.25;exact_sd=math.sqrt(.2)
    need(dg["passed"] and abs(mean-exact_mean)<.03 and abs(sd-exact_sd)<.03,"analytic Gaussian recovery")
    np.savez_compressed(out/"gaussian.npz",t=t,**extra)
    res={"comparison_elements":n,"max_field_relative_error":max_rel,"max_jacobian_scaled_error":max_jac,"prior_predictive":prior_checks,"gaussian":{"draws":len(t.ravel()),"mean":mean,"sd":sd,"exact_mean":exact_mean,"exact_sd":exact_sd,"diagnostics":dg},"status":"passed"}
    save_json(out/"preflight.json",res);print("PREFLIGHT "+json.dumps(res,allow_nan=False),flush=True)
def synthetic(model,prior,out):
    # Recovery experiment at a known interior mass model, with artificial measurements.
    rng=np.random.default_rng(20261130+int(model["id"][1]))
    native=np.r_[np.linspace(6.3,19.7,28),np.linspace(4.6,8.5,43)]
    data={"native":native,"offsets":8-native[28:],"is_ou":np.arange(71)<28,"plus":np.full(28,.8),"minus":np.full(28,.8),"b_err":np.full(43,10.)}
    s=scenarios()["primary"];C,_=covariance(data,s)
    truth=np.array([6.4,.95,1.1,11.,2.9,.35])
    p=positions(data,s)
    # Nonlinear synthetic truths are independently generated by the already verified NumPy fitter.
    ytrue=prediction_and_jac(dict(zip(KEYS,truth)),model["gamma"],p,H0,0.)[0]
    data["y"]=ytrue+cholesky(C,lower=True)@rng.standard_normal(71)
    ps,rounds=run_chain(model,prior,data,s,C,np.arange(71),out,20261130+int(model["id"][1]))
    result=summarise(ps,model,prior,data,s,C,np.arange(71),None,out,rounds,20261130)
    mu=all_predictions(ps,model,data,s);q=np.quantile(mu,[.05,.95],axis=0)
    rec={"truth":dict(zip(KEYS,truth.tolist())),"truth_within_parameter_90pct":{k:bool(result["intervals"][k]["q05"]<=truth[KEYS.index(k)]<=result["intervals"][k]["q95"]) for k in model["free"]},"latent_truth_fraction_inside_90pct":float(np.mean((ytrue>=q[0])&(ytrue<=q[1]))),"latent_truth_rmse_ou":float(np.sqrt(np.mean((mu.mean(0)[:28]-ytrue[:28])**2))),"latent_truth_rmse_bovy":float(np.sqrt(np.mean((mu.mean(0)[28:]-ytrue[28:])**2))),"diagnostics_passed":result["status"]=="diagnostics_passed","interpretation":"One noisy simulated dataset per halo. Coverage is descriptive, not a calibrated coverage test or required recovery of degenerate individual parameters."}
    save_json(out/"recovery.json",rec);print("RECOVERY "+json.dumps(rec),flush=True)
    need(rec["diagnostics_passed"],"synthetic chains inconclusive")
def run_real(model,prior,scenario,scope,out):
    lock();data=read_development();s=scenarios()[scenario];C,_=covariance(data,s)
    train=np.arange(71);test=None
    if scope!="joint":
        fam,_,i=scope.split("_");rows=np.arange(28) if fam=="ou" else np.arange(28,71)
        group=np.digitize(data["native"][rows],[10,15] if fam=="ou" else [6,7],right=False)
        test=rows[group==int(i)-1];train=np.setdiff1d(train,test)
    ps,rounds=run_chain(model,prior,data,s,C,train,out,20261130)
    summarise(ps,model,prior,data,s,C,train,test,out,rounds,20261130)
if __name__=="__main__":
    ap=argparse.ArgumentParser();ap.add_argument("--mode",choices=["preflight","synthetic","real"],required=True);ap.add_argument("--model",choices=["M1","M2","M3","M4"],default="M3");ap.add_argument("--prior",choices=["log","linear"],default="log");ap.add_argument("--scenario",choices=scenarios(),default="primary");ap.add_argument("--scope",choices=["joint","ou_block_1","ou_block_2","ou_block_3","bovy_block_1","bovy_block_2","bovy_block_3"],default="joint");ap.add_argument("--out",type=Path,required=True)
    a=ap.parse_args();a.out.mkdir(parents=True,exist_ok=True)
    (a.out/"pip-freeze.txt").write_text(subprocess.check_output([sys.executable,"-m","pip","freeze"],text=True))
    model=next(m for m in CFG["models"] if m["id"]==a.model)
    if a.mode=="preflight":preflight(a.out)
    elif a.mode=="synthetic":synthetic(model,a.prior,a.out)
    else:run_real(model,a.prior,a.scenario,a.scope,a.out)
