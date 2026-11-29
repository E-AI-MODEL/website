"""WP4a protocol gate. No real observational values read/scored except hashing development inputs.
Run from any cwd: python validate_protocol.py
"""
import hashlib, json, math
from pathlib import Path

ROOT=Path(__file__).resolve().parent.parent
CFG=Path(__file__).with_name("protocol.json")
def require(ok,msg):
    if not ok: raise ValueError(msg)
def blob(path):
    b=path.read_bytes()
    return hashlib.sha1(f"blob {len(b)}\0".encode()+b).hexdigest()
def covariance(r,q,s,f,L,w):
    require(len(r)==len(q)==len(s) and L>0 and f>=0 and 0<=w<=1,"bad covariance inputs")
    require(all(math.isfinite(x) and x>0 for x in q+s),"bad errors/values")
    return [[(s[i]**2 if i==j else 0)+q[i]*q[j]*f*f*(w+(1-w)*math.exp(-.5*((r[i]-r[j])/L)**2)) for j in range(len(r))] for i in range(len(r))]
def joint(A,B,qa,qb,fa,fb,w,rho):
    require(-1<=rho<=1,"invalid cross correlation")
    X=[[rho*fa*fb*w*x*y for y in qb] for x in qa]
    return [a+x for a,x in zip(A,X)]+[[X[i][j] for i in range(len(A))]+b for j,b in enumerate(B)]
def chol(A):
    n=len(A); L=[[0.]*n for _ in A]
    for i in range(n):
        for j in range(i+1):
            require(math.isclose(A[i][j],A[j][i],rel_tol=1e-12,abs_tol=1e-12),"not symmetric")
            x=A[i][j]-sum(L[i][k]*L[j][k] for k in range(j))
            if i==j:
                require(x>0 and math.isfinite(x),"not positive definite")
                L[i][j]=math.sqrt(x)
            else: L[i][j]=x/L[j][j]
    return L
def check(cfg):
    require(cfg["status"]=="frozen_design_before_any_WP4_fit","not frozen")
    lock=cfg["input_lock"]
    require(lock["no_combined_gaia_likelihood"] is True,"Gaia pooling prohibited")
    require(cfg["covariance"]["q"]=="fixed_M0_predictions_at_native_row_positions_under_primary_geometry_never_observed_y_or_fitted_model","target-dependent covariance scale")
    require([x["id"] for x in lock["development"]]==["ou2024","bovy_rix2013"],"wrong development roles")
    require(set(lock["diagnostic_only"])=={"poder2023","feng2026"} and set(lock["reserved"])=={"reid2019","donlon2025_binary_v3"},"wrong withheld roles")
    expected={
      "wp1/source-extract.js":"8c5236913f99e8ce33094c30595be6bb4e565256",
      "wp3/registry.json":"2d0371a901000713cd9facd3a3caa283674134ae",
      "wp3/data/development/ou2024_table1.csv":"f5ea7a611ea9e7b6a1b0dfdb3c196dd2bce6c2e1",
      "wp3/data/development/bovy_rix2013_table3.csv":"4a20f8a857a4ca2566fe0527c0614cc026d0bff4",
    }
    inputs=[lock["baseline"],lock["registry"],*lock["development"]]
    require({x["path"]:x["git_blob"] for x in inputs}==expected,"input allowlist or identity changed")
    for x in inputs:
        require(blob(ROOT/x["path"])==x["git_blob"],"input blob changed: "+x["path"])
    require([x["fit_rows"] for x in lock["development"]]==[28,43],"development counts")
    require("Sigma_1p1_Msun_pc2" not in lock["development"][1]["columns"] and "Kz_over_2piG_Msun_pc2" in lock["development"][1]["columns"],"Bovy double use")
    require(cfg["external"]["no_refit_on_reserved"] and cfg["external"]["no_residual_exclusion"],"holdout leakage")
    require([(m["id"],m["gamma"],m["free"]) for m in cfg["models"]]==[
        ("M0",1,[]),("M1",1,["Md","Mb","Mh"]),("M2",1,["Md","Mb","Mh","c2"]),
        ("M3",1,["Md","Mb","Mh","c2","a","b"]),("M4",0,["Md","Mb","Mh","c2","a","b"])],"model set changed")
    for p,v in cfg["parameters"].items():
        lo,hi=v["bounds"]
        require(0<lo<cfg["baseline"][p]<hi,"invalid bounds for "+p)
    # Test covariance with invented observations, including tied radii and perfect global correlation.
    cases=0
    for fo in [0.02,0.03,0.04]:
        for fb in [.05,.10,.15]:
            for w in [0,.5,1]:
                for rho in [-.5,0,.5]:
                    for scale in [.5,1,2]:
                        qa=[100.,125.,90.]; qb=[45.,45.,70.]
                        A=covariance([2.,3.,9.],qa,[.3,.7,1.],fo,3*scale,w)
                        B=covariance([2.,2.,4.],qb,[2.,3.,4.],fb,1*scale,w)
                        C=joint(A,B,qa,qb,fo,fb,w,rho)
                        chol(C)
                        cases+=1
    return {"locked_input_files":len(inputs),"development_rows":[28,43],"models":5,"synthetic_covariance_matrices_positive_definite":cases,"status":"passed_no_fit_no_reserved_scoring"}
if __name__=="__main__":
    print(json.dumps(check(json.loads(CFG.read_text())),sort_keys=True))
