"""Frozen WP4a-v1.1 development experiment. No reserved or known diagnostic targets read."""
import os
os.environ["OPENBLAS_NUM_THREADS"]="1"
os.environ["OMP_NUM_THREADS"]="1"
import argparse,csv,gzip,hashlib,json,math,platform
from pathlib import Path
import numpy as np
import scipy
from scipy.linalg import cholesky, solve_triangular
from scipy.optimize import minimize
from scipy.optimize._numdiff import approx_derivative
from physics import BASE,G,H0,mass_integral,vc,kz
HERE=Path(__file__).resolve().parent
ROOT=HERE.parent
CONFIG=ROOT/"wp4a/protocol.json"
KEYS=list(BASE)
PROTOCOL_BLOB="70b3a0278d54a45587766ea08610f2570c2bb1a8"
CFG=json.loads(CONFIG.read_text())
def blob(p):
    b=p.read_bytes()
    return hashlib.sha1(f"blob {len(b)}\0".encode()+b).hexdigest()
def require(ok,msg):
    if not ok: raise ValueError(msg)
def verify_inputs():
    require(blob(CONFIG)==PROTOCOL_BLOB,"unfrozen protocol")
    q=json.loads((HERE/"bovy-source-check.json").read_text())
    require(q["passed"] and q["fields_compared"]==344 and not q["differences"],"Bovy publisher table not verified")
    for x in CFG["input_lock"]["development"]:
        require(blob(ROOT/x["path"])==x["git_blob"],"input changed")
def read_development():
    verify_inputs()
    O,B=[list(csv.DictReader((ROOT/x["path"]).open())) for x in CFG["input_lock"]["development"]]
    require(len(O)==37 and len(B)==43,"unexpected row counts")
    O=[r for r in O if .5<=float(r["R_kpc"])<=20]
    require(len(O)==28,"unexpected domain")
    col=lambda a,k:np.array([float(r[k]) for r in a])
    native=np.r_[col(O,"R_kpc"),col(B,"R_native_kpc")]
    offsets=col(B,"R0_minus_R_kpc")
    require(np.allclose(native[28:]+offsets,8.,rtol=0,atol=1e-12),"native offset")
    data=dict(native=native,offsets=offsets,y=np.r_[col(O,"vc_kms"),col(B,"Kz_over_2piG_Msun_pc2")],
       plus=col(O,"err_plus_kms"),minus=col(O,"err_minus_kms"),b_err=col(B,"Kz_err_over_2piG_Msun_pc2"),
       is_ou=np.arange(71)<28)
    require(all(np.all(np.isfinite(v)) for v in data.values()),"nonfinite input")
    require(np.all(np.r_[data["plus"],data["minus"],data["b_err"]]>0),"nonpositive errors")
    return data
def scenarios():
    base=dict(fo=.03,fb=.10,w=.5,rho=0.,Lscale=1.,stat="mean",R0=8.2,H=H0,bh=0.)
    out={"primary":base}
    for key,values in {"fo":[.02,.04],"fb":[.05,.15],"w":[0.,1.],"rho":[-.5,.5],"Lscale":[.5,2.],
      "stat":["lower","upper"],"R0":[8.,8.178,8.277],"H":[67.4,73.],"bh":[4297000.]}.items():
        for i,val in enumerate(values):out[key+"_"+str(i+1)]={**base,key:val}
    require(len(out)==19,"scenario count")
    return out
def positions(data,s):
    R=data["native"].copy();R[~data["is_ou"]]=s["R0"]-data["offsets"]
    z=np.where(data["is_ou"],0.,1.1)
    require(np.all((R>=.5)&(R<=20)),"outside domain")
    return R,z,data["is_ou"]
def prediction_and_jac(p,gamma,pos,H,bh):
    """Prediction and Jacobian in natural log parameters, in KEYS order."""
    R,z,ou=pos
    r=np.hypot(R,z);B=np.hypot(z,p["b"]);A=p["a"]+B;D2=R*R+A*A
    r200=(G*p["Mh"]*1e12/(100*(H/1000)**2))**(1/3)
    t=p["c2"]*(2-gamma);x=r*t/r200
    fx=mass_integral(x,gamma);ft=mass_integral(t,gamma)
    halo=p["Mh"]*1e12*fx/ft
    eta=(x/(1+x))**(3-gamma)/fx;etat=(t/(1+t))**(3-gamma)/ft
    # Disk/halo/bulge contributions in squared vc or Kz/(2piG) units.
    vfac=np.where(ou,R*R,np.abs(z)/(2*np.pi*G*1e6))
    disk=G*p["Md"]*1e10*np.where(ou,R*R,A*np.abs(z)/B/(2*np.pi*G*1e6))/D2**1.5
    bulge=G*p["Mb"]*1e10*vfac/(r*(r+.6)**2)
    dark=G*halo*vfac/r**3
    central=G*bh*vfac/r**3
    total=disk+bulge+dark+central
    pred=np.where(ou,np.sqrt(total),total)
    J=np.stack([disk,bulge,dark*(1-eta/3),dark*(eta-etat),
       disk*(np.where(ou,0.,p["a"]/A)-3*p["a"]*A/D2),
       disk*(p["b"]**2/B)*(np.where(ou,0.,1/A-1/B)-3*A/D2)],axis=1)
    J[ou]/=2*pred[ou,None]
    return pred,J
def covariance(data,s):
    R=data["native"]; is_ou=data["is_ou"]
    # Freeze q at native catalogue radii (explicit protocol string); evaluate
    # all models and variants with the same q, regardless of shifted Bovy fit positions.
    q=prediction_and_jac(BASE,1,(R,np.where(is_ou,0.,1.1),is_ou),H0,0.)[0]
    oerr={"mean":(data["plus"]+data["minus"])/2,"lower":data["minus"],"upper":data["plus"]}[s["stat"]]
    std=np.r_[oerr,data["b_err"]]
    f=np.where(is_ou,s["fo"],s["fb"])
    L=np.where(is_ou,3*s["Lscale"],s["Lscale"])
    amp=f*q
    d=R[:,None]-R
    same=is_ou[:,None]==is_ou
    kernel=np.where(same,s["w"]+(1-s["w"])*np.exp(-.5*(d/L[:,None])**2),s["rho"]*s["w"])
    C=amp[:,None]*amp*kernel+np.diag(std**2)
    require(np.allclose(C,C.T,rtol=0,atol=1e-12),"nonsymmetric covariance")
    cholesky(C,lower=True)
    return C,q
def tests():
    rng=np.random.default_rng(20261129)
    bounds=[CFG["parameters"][k]["bounds"] for k in KEYS]
    R=rng.uniform(.5,20,32);z=np.r_[np.zeros(16),rng.uniform(.05,3,16)]
    ou=np.arange(32)<16
    pos=(R,z,ou)
    max_rel=0.;max_jerr=0.;checks=0
    for gamma in (0,1):
        for _ in range(20):
            logs=rng.uniform(np.log(np.array(bounds)[:,0]),np.log(np.array(bounds)[:,1]))
            p=dict(zip(KEYS,np.exp(logs)))
            y,J=prediction_and_jac(p,gamma,pos,H0,4297000)
            ref=np.r_[vc(R[ou],p,gamma,H0,4297000),kz(R[~ou],p,gamma,H0,4297000,z[~ou])]
            err=np.max(np.abs(y-ref)/np.maximum(np.abs(ref),1e-12))
            require(err<1e-10,"field disagreement")
            jj=approx_derivative(lambda x:prediction_and_jac(dict(zip(KEYS,np.exp(x))),gamma,pos,H0,4297000)[0],logs,method="3-point")
            jerr=np.max(np.abs(J-jj)/np.maximum(np.abs(jj),1.))
            require(jerr<2e-5, "analytic gradient discrepancy")
            max_rel=max(max_rel,float(err));max_jerr=max(max_jerr,float(jerr));checks+=y.size+J.size
    # Check conditional score on a known two-variable Gaussian.
    C=np.array([[4.,1.],[1.,9.]])
    v=conditional(np.array([1.,0.]),np.array([0.,0.]),C,np.array([0]),np.array([1]))
    require(np.allclose(v[0],[.25]) and np.allclose(v[1],[[8.75]]),"conditional formula")
    # Mutating observed targets must not change covariance or q.
    fake={"native":np.r_[np.linspace(6.3,19.7,28),np.linspace(4.6,8.5,43)],
          "is_ou":np.arange(71)<28,"offsets":8-np.linspace(4.6,8.5,43),
          "y":np.ones(71),"plus":np.ones(28),"minus":np.ones(28),"b_err":np.ones(43)}
    for s in scenarios().values():
        A,q=covariance(fake,s);B,q2=covariance({**fake,"y":fake["y"]*1000},s)
        require(np.array_equal(A,B) and np.array_equal(q,q2),"target leakage")
    return dict(checks=checks,max_field_relative_error=max_rel,max_scaled_jacobian_error=max_jerr,target_invariance_scenarios=19)
def whiten(C):
    L=cholesky(C,lower=True)
    W=solve_triangular(L,np.eye(len(C)),lower=True)
    lognorm=.5*len(C)*np.log(2*np.pi)+np.log(np.diag(L)).sum()
    return W,lognorm
def metrics(y,mu,C):
    W,norm=whiten(C);r=mu-y;chi=float(np.sum((W@r)**2))
    return dict(n=len(r),rmse=float(np.sqrt(np.mean(r*r))),bias=float(np.mean(r)),chi2=chi,
        log_score=float(-.5*chi-norm),log_score_per_row=float((-.5*chi-norm)/len(r)),
        residuals=r.tolist(),whitened=(W@r).tolist())
def conditional(y,mu,C,train,test):
    Ct=C[np.ix_(train,train)]
    # Only training outcomes may enter the conditional prediction.
    K=np.linalg.solve(Ct,C[np.ix_(train,test)]).T
    S=C[np.ix_(test,test)]-K@C[np.ix_(train,test)]
    return mu[test]+K@(y[train]-mu[train]),(S+S.T)/2
def fit(model,data,s,C,train):
    keys=model["free"]; gamma=model["gamma"];idx=[KEYS.index(k) for k in keys]
    W,norm=whiten(C[np.ix_(train,train)])
    y=data["y"][train];pos=positions(data,s)
    pos=tuple(a[train] for a in pos)
    def unpack(x):return {**BASE,**dict(zip(keys,np.exp(x)))}
    def objective(x):
        pred,J=prediction_and_jac(unpack(x),gamma,pos,s["H"],s["bh"])
        res=W@(pred-y)
        return .5*float(res@res)+norm,(W@J[:,idx]).T@res
    attempts=[]
    if not keys:
        p=BASE.copy();val=float(objective(np.empty(0))[0]);status="fixed_reference"
    else:
        lo,hi=np.log(np.array([CFG["parameters"][k]["bounds"] for k in keys])).T
        best=None
        def starts(seed,n,base):
            rng=np.random.default_rng(seed)
            X=rng.uniform(lo,hi,(n-int(base),len(keys)))
            return np.vstack([np.log([BASE[k] for k in keys]),X]) if base else X
        for batch in range(2):
            for x in starts(20261129+batch,32,batch==0):
                out=minimize(objective,x,method="L-BFGS-B",jac=True,bounds=list(zip(lo,hi)),
                      options={"maxiter":3000,"ftol":1e-12,"gtol":1e-7,"maxls":40})
                attempts.append({"start_log":x.tolist(),"end_log":out.x.tolist(),"nll":float(out.fun),
                    "success":bool(out.success),"status":int(out.status),"message":str(out.message),
                    "iterations":int(out.nit),"gradient":out.jac.tolist()})
            good=[a for a in attempts if a["success"] and np.isfinite(a["nll"])]
            if good:
                best=min(good,key=lambda a:a["nll"])
                near=sum(a["nll"]-best["nll"]<=1e-4 for a in good)
                # A better unsuccessful termination is also reported as unresolved.
                gap=best["nll"]-min(a["nll"] for a in attempts if np.isfinite(a["nll"]))
                if near>=3 and gap<=1e-4: break
        require(best is not None,"all optimizations failed")
        p=unpack(np.array(best["end_log"]));val=best["nll"]
        status="converged" if near>=3 and gap<=1e-4 else "inconclusive"
    pred,J=prediction_and_jac(p,gamma,positions(data,s),s["H"],s["bh"])
    diag={}
    if keys:
        x=np.log([p[k] for k in keys]);span=hi-lo
        sv=np.linalg.svd(W@J[train][:,idx]*span,compute_uv=False)
        diag={"boundary_parameters":[k for i,k in enumerate(keys) if min(x[i]-lo[i],hi[i]-x[i])/span[i]<.01],
              "singular_values":sv.tolist(),"condition_number":float(sv[0]/sv[-1]) if sv[-1]>0 else None,
              "rank":int(np.linalg.matrix_rank(W@J[train][:,idx]*span)),"near_best_successful_starts":near,
              "best_success_gap_to_any_start":float(gap)}
    return dict(model=model["id"],parameters=p,status=status,train_nll=val,attempts=attempts,diagnostics=diag,prediction=pred.tolist())
def run(name):
    data=read_development();s=scenarios()[name];C,q=covariance(data,s)
    allrows=np.arange(71);o=allrows[data["is_ou"]];b=allrows[~data["is_ou"]]
    scopes={"joint":(allrows,None),"ou_only":(o,None),"bovy_only":(b,None)}
    for fam,rows,edges in [("ou",o,[10,15]),("bovy",b,[6,7])]:
        groups=np.digitize(data["native"][rows],edges,right=False)
        for i in range(3):
            test=rows[groups==i];train=np.setdiff1d(allrows,test)
            require(len(test)>0,"empty radial block")
            scopes[fam+"_block_"+str(i+1)]=(train,test)
    results={}
    for scope,(train,test) in scopes.items():
        rows=[]
        for model in CFG["models"]:
            f=fit(model,data,s,C,train);pred=np.array(f["prediction"])
            f["train_indices"]=train.tolist()
            if test is None:
                # Per-family scores in observed units, including the other development family as a diagnostic.
                f["family_metrics"]={fam:metrics(data["y"][ix],pred[ix],C[np.ix_(ix,ix)]) for fam,ix in [("ou",o),("bovy",b)]}
            else:
                cmean,ccov=conditional(data["y"],pred,C,train,test)
                f["test_indices"]=test.tolist();f["conditional_prediction"]=cmean.tolist()
                f["conditional"]=metrics(data["y"][test],cmean,ccov)
                f["marginal"]=metrics(data["y"][test],pred[test],C[np.ix_(test,test)])
            rows.append(f)
        results[scope]=rows
    summary=[]
    for i,m in enumerate(CFG["models"]):
        f=results["joint"][i];folds={}
        for fam in ["ou","bovy"]:
            ff=[results[fam+"_block_"+str(k)][i] for k in (1,2,3)]
            base=[results[fam+"_block_"+str(k)][0] for k in (1,2,3)]
            n=sum(x["conditional"]["n"] for x in ff)
            folds[fam]={"delta_conditional_logscore_per_row":sum(x["conditional"]["log_score"]-y["conditional"]["log_score"] for x,y in zip(ff,base))/n,
             "delta_marginal_logscore_per_row":sum(x["marginal"]["log_score"]-y["marginal"]["log_score"] for x,y in zip(ff,base))/n,
             "conditional_rmse":math.sqrt(sum(x["conditional"]["n"]*x["conditional"]["rmse"]**2 for x in ff)/n),
             "all_converged":all(x["status"]!="inconclusive" for x in ff)}
        summary.append(dict(model=m["id"],status=f["status"],nll=f["train_nll"],parameters=f["parameters"],diagnostics=f["diagnostics"],
             ou_rmse=f["family_metrics"]["ou"]["rmse"],bovy_rmse=f["family_metrics"]["bovy"]["rmse"],folds=folds))
    attempts=sum(len(f["attempts"]) for v in results.values() for f in v)
    nonconv=[(k,f["model"]) for k,v in results.items() for f in v if f["status"]=="inconclusive"]
    result={"scenario":name,"settings":s,"protocol_blob":PROTOCOL_BLOB,"versions":{"python":platform.python_version(),"numpy":np.__version__,"scipy":scipy.__version__},
      "development_counts":[28,43],"reserved_data_read":False,"q":q.tolist(),"covariance_eigenvalues":np.linalg.eigvalsh(C).tolist(),
      "scopes":results,"summary":summary,"attempts":attempts,"inconclusive":nonconv}
    return result
if __name__=="__main__":
    ap=argparse.ArgumentParser()
    ap.add_argument("--scenario",choices=scenarios());ap.add_argument("--output",type=Path);ap.add_argument("--test",action="store_true")
    args=ap.parse_args()
    if args.test: print(json.dumps(tests(),allow_nan=False))
    else:
        require(args.scenario and args.output,"scenario and output required")
        result=run(args.scenario);args.output.mkdir(parents=True,exist_ok=True)
        raw=json.dumps(result,separators=(",",":"),allow_nan=False).encode()
        (args.output/(args.scenario+".json.gz")).write_bytes(gzip.compress(raw,mtime=0))
        summary={k:result[k] for k in ("scenario","settings","protocol_blob","versions","summary","attempts","inconclusive")}
        (args.output/(args.scenario+".summary.json")).write_text(json.dumps(summary,indent=2,allow_nan=False)+"\n")
        print(json.dumps(summary,separators=(",",":"),allow_nan=False))
