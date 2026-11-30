"""WP6c: independent archive audit and stationary analytic planar DF."""
import argparse, hashlib, json, math, sys, platform
from pathlib import Path
import numpy as np
from scipy.special import roots_legendre, logsumexp
from scipy.integrate import cumulative_trapezoid
import scipy

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/"wp5a"))
import reconstruct as R
V0=230.
SIG=20.
S2=(SIG/V0)**2
Q=1/S2-1
RADII=np.arange(6.5,18,1.)
TARGETS=np.array([10.52,11.42,13.50,14.46])
MODES=("power_law","exponential_taper","outer_cutoff")
SEEDS=(20261130,20261131,20261132,20261133)
N=2000
SHA="8480b50ce2fc6227ca2f5aa290ea0a7848a7aea7a874878602aee362d415abb4"
BLOB="1e6444fb3e1734a83a62848748d782fe61afdf8d"

def need(ok,msg):
    if not ok: raise ValueError(msg)
def delta(a,b):
    return float(a-b) if a is not None and b is not None else None
def close(a,b,tol=1e-10):
    return (a is None and b is None) or (a is not None and b is not None and abs(a-b)<tol)
def flatten(s):
    out={"all_azimuth":s["all_azimuth"]["contrast"]}
    for o,v in s["orientations"].items():
        for k,b in v.items():out[o+"/"+k]=b if k=="sector_difference" else b["contrast"]
    return out
def bins_by_group(s):
    out={"all_azimuth":s["all_azimuth"]["bins"]}
    for o,v in s["orientations"].items():
        for k,b in v.items():
            if k!="sector_difference":out[o+"/"+k]=b["bins"]
    return out
def audit():
    path=ROOT/"wp6b"/"run-results"/"results.json"
    raw=path.read_bytes()
    need(hashlib.sha256(raw).hexdigest()==SHA,"archive SHA256")
    need(hashlib.sha1(b"blob "+str(len(raw)).encode()+b"\0"+raw).hexdigest()==BLOB,"archive Git blob")
    j=json.loads(raw); log=json.loads((ROOT/"wp6b"/"LOG-SUMMARY.json").read_text())
    need(j["status"]=="prescribed_potential_experiments_completed" and j["all_numerical_gates_passed"],"archive run status")
    need(j["preflight"]["galpy_axisymmetric"]["passed"] and j["preflight"]["scipy_perturbed"]["passed"],"archive solver preflight")
    records=[];bin_records=[];supports=[]
    for eps,run in j["runs"].items():
        for time,s in run["snapshots"].items():
            f,c=flatten(s["fine"]),flatten(s["coarse"]);stored=s["fine_minus_coarse_contrast"]
            need(set(f)==set(c)==set(stored),"contrast keys")
            rr=[r for r in log["rows"] if float(eps)==r["epsilon"] and float(time)==r["time"]]
            need(len(rr)==1 and set(rr[0]["contrast"])==set(f),"log keys")
            need(all(close(v,rr[0]["contrast"][k]) for k,v in f.items()),"log contrast mismatch")
            for k,v in f.items():
                d=delta(v,c[k]);need(close(d,stored[k]),"stored difference mismatch")
                records.append({"epsilon":float(eps),"Gyr":float(time),"group":k,"fine":v,"coarse":c[k],"delta":d,"sign_change":bool(d is not None and v*c[k]<0),"delta_over_abs_fine":abs(d/v) if d is not None and v!=0 else None})
            fb,cb=bins_by_group(s["fine"]),bins_by_group(s["coarse"])
            need(set(fb)==set(cb),"bin group keys")
            for k,bs in fb.items():
                need(len(bs)==len(cb[k])==12,"bin count")
                for x,y in zip(bs,cb[k]):
                    need(x["edges"]==y["edges"],"bin edges")
                    bin_records.append({"epsilon":float(eps),"Gyr":float(time),"group":k,"edges":x["edges"],"fine_n":x["n"],"coarse_n":y["n"],"delta_n":x["n"]-y["n"],"delta_vc":delta(x.get("vc"),y.get("vc"))})
            supports.append({"epsilon":float(eps),"Gyr":float(time),"convergence":s["numerical_convergence"],"invariants":s["invariants"]})
    good=[r for r in records if r["delta"] is not None]
    need(len(records)==150 and len(bin_records)==1512,"archive dimensions")
    worst=max(good,key=lambda r:abs(r["delta"]))
    return {"archive_sha256":SHA,"archive_git_blob":BLOB,"contrasts":records,"total_contrasts":len(records),"jointly_supported":len(good),"missing":len(records)-len(good),"max_abs_delta":abs(worst["delta"]),"worst":worst,"bands_gt_kms":{str(x):sum(abs(r["delta"])>x for r in good) for x in (.1,.5,1.)},"sign_changes":sum(r["sign_change"] for r in good),"bin_records":bin_records,"bins_with_count_changes":sum(r["delta_n"]!=0 for r in bin_records),"snapshot_checks":supports,"solver_preflight":j["preflight"],"interpretation":"endpoint convergence gates passed; these are separate contrast-level descriptive bands"}

def logfactor(r,t,mode):
    rg=r*t
    val=Q*np.log(t)-t*t/(2*S2)
    if mode!="power_law":val=val-rg/4.
    if mode=="outer_cutoff":val=val-(rg/16.)**4
    return val
def moments(r,mode,order=1024,upper=3.):
    x,w=roots_legendre(order)
    t=(x+1)*upper/2;w=w*upper/2
    z=logfactor(r,t,mode)+np.log(w)
    norm=logsumexp(z);p=np.exp(z-norm)
    rg=r*t
    correction=np.zeros_like(t)
    if mode!="power_law":correction+=rg/4
    if mode=="outer_cutoff":correction+=4*(rg/16.)**4
    return {"log_density":float((Q-1/S2)*np.log(r/8)+norm),"mean_t":float(p@t),"mean_t2":float(p@(t*t)),"slope":float(Q-1/S2-p@correction)}
def gradient(r,mode,h):
    return (moments(r*np.exp(h),mode)["log_density"]-moments(r*np.exp(-h),mode)["log_density"])/(2*h)
def speed(m2,term):
    value=m2-SIG**2*term
    need(value>0,"invalid square speed")
    return math.sqrt(value)
def contrast(values):
    need(len(values)==12 and np.all(np.isfinite(values)),"contrast support")
    need(TARGETS.min()>=RADII.min() and TARGETS.max()<=RADII.max(),"extrapolation")
    v=np.interp(TARGETS,RADII,values)
    return float(np.mean(v[2:])-np.mean(v[:2]))
def quadrature():
    out={}
    for mode in MODES:
        rings=[]
        for r in RADII:
            a=moments(r,mode); b=moments(r,mode,512); c=moments(r,mode,1024,4.)
            d1=gradient(r,mode,.001);d2=gradient(r,mode,.0005)
            err=max(abs(a[k]-v[k]) for k in a for v in (b,c))
            # central difference is second order; compare its Richardson estimate
            # to independent expectation of analytic derivative.
            derivative=(4*d2-d1)/3
            fd_error=abs(derivative-a["slope"])
            need(err<1e-6 and fd_error<1e-6,"quadrature/density gradient convergence")
            m2=a["mean_t2"]*V0**2
            correct=speed(m2,1+derivative)
            need(abs(correct-V0)<.005,"known equilibrium truth")
            frozen=speed(m2,1-r/4-2*r/27.3)
            # actual density, wrong dispersion derivative
            dens=speed(m2,1+derivative-2*r/27.3)
            # wrong density, actual constant radial dispersion
            disp=speed(m2,1-r/4)
            rings.append({"R_kpc":float(r),"true_log_density_slope":derivative,"analytic_log_density_slope":a["slope"],"fd_steps":[d1,d2],"quadrature_max_abs_delta":err,"fd_richardson_abs_error":fd_error,"mean_vphi_kms":a["mean_t"]*V0,"mean_vphi2_kms2":m2,"true_vc":V0,"correct_gradient":correct,"frozen_assumptions":frozen,"correct_density_only":dens,"correct_dispersion_only":disp})
        names=("true_vc","correct_gradient","frozen_assumptions","correct_density_only","correct_dispersion_only")
        out[mode]={"rings":rings,"contrast":{n:contrast([b[n] for b in rings]) for n in names},"max_abs_correct_residual_kms":max(abs(b["correct_gradient"]-V0) for b in rings)}
    return out
def monte_carlo(q):
    grid=np.linspace(1e-8,3,16385)
    cdfs={}
    for mode in MODES:
        for r in RADII:
            logp=logfactor(r,grid,mode);p=np.exp(logp-logp.max())
            cdf=cumulative_trapezoid(p,grid,initial=0)
            need(cdf[-1]>0 and np.all(np.diff(cdf)>=0),"invalid cdf")
            cdfs[(mode,r)]=cdf/cdf[-1]
    result={}
    for mode in MODES:
        draws=[]
        for seed in SEEDS:
            rng=np.random.default_rng(seed)
            records=[]
            for r,ref in zip(RADII,q[mode]["rings"]):
                vr=rng.normal(0,SIG,N);vp=V0*np.interp(rng.random(N),cdfs[(mode,r)],grid)
                m2=float(np.mean(vp*vp));s2=float(np.mean(vr*vr))
                correct=math.sqrt(m2-s2*(1+ref["true_log_density_slope"]))
                frozen=float(R.vc(float(r),vr,vp,R.BASE))
                records.append({"R_kpc":float(r),"n":N,"mean_vr":float(vr.mean()),"mean_vphi":float(vp.mean()),"rms_vr":math.sqrt(s2),"correct_gradient":correct,"frozen_assumptions":frozen,"frozen_minus_quadrature":frozen-ref["frozen_assumptions"]})
            draws.append({"seed":seed,"rings":records,"contrast":{n:contrast([b[n] for b in records]) for n in ("correct_gradient","frozen_assumptions")}})
        result[mode]=draws
    return result
def main():
    parser=argparse.ArgumentParser();parser.add_argument("--out",type=Path,required=True);args=parser.parse_args()
    out=args.out;out.mkdir(parents=True,exist_ok=False)
    result={"status":"execution_error","scope":"archive numerical audit plus exact stationary planar test DF; not a self-consistent galaxy simulation","parameters":{"V0_kms":V0,"sigma_kms":SIG,"q":Q,"modes":MODES,"radii":RADII.tolist(),"seeds":SEEDS,"per_ring":N},"versions":{"python":platform.python_version(),"numpy":np.__version__,"scipy":scipy.__version__}}
    try:
        R.tests()
        a=audit();result["wp6b_archive_audit"]=a
        q=quadrature();result["equilibrium_quadrature"]=q
        result["monte_carlo"]=monte_carlo(q)
        result["status"]="equilibrium_and_archive_audit_completed"
    except Exception as e:
        result["error"]=type(e).__name__+": "+str(e)[:600]
        raise
    finally:
        path=out/"results.json";path.write_text(json.dumps(result,indent=2,allow_nan=False)+"\n")
        (out/"SHA256SUMS").write_text(hashlib.sha256(path.read_bytes()).hexdigest()+"  results.json\n")
        print("WP6C_STATUS",result["status"],flush=True)
        if "wp6b_archive_audit" in result:
            a=result["wp6b_archive_audit"]
            print("ARCHIVE",json.dumps({k:a[k] for k in ("total_contrasts","jointly_supported","missing","max_abs_delta","worst","bands_gt_kms","sign_changes","bins_with_count_changes")}),flush=True)
        for k,v in result.get("equilibrium_quadrature",{}).items():
            print("EQUILIBRIUM",k,json.dumps({"contrast":v["contrast"],"max_abs_correct_residual":v["max_abs_correct_residual_kms"]}),flush=True)
        for k,v in result.get("monte_carlo",{}).items():
            print("MONTE_CARLO",k,json.dumps([x["contrast"] for x in v]),flush=True)
if __name__=="__main__":main()
