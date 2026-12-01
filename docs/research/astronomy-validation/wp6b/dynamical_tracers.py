"""WP6b: prescribed-potential tracer dynamics; no self-gravity or fitted data."""
import argparse, hashlib, json, math, platform, sys
from pathlib import Path
import numpy as np
import scipy
from scipy.integrate import solve_ivp
import astropy
from astropy import units as u
import galpy
from galpy.orbit import Orbit
from galpy.potential import LogarithmicHaloPotential

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/"wp5a"))
import reconstruct as R
RO,VO=8.,230.
TG=(1*u.Gyr).to_value(u.kpc/(u.km/u.s))*VO/RO
OM=20.*RO/VO
M=2.
K=M/np.tan(np.deg2rad(15.))
RAMP=.4*TG
N=16384
SEED=20261130
TARGETS=(10.52,11.42,13.50,14.46)
EPS=(0.,.0025,.005)
SNAPS=(.5,1.)
PHASES=(0,90,180,270)
FINE=.00025
COARSE=.0005
POS_TOL=.03
VEL_TOL=1.
E_TOL=2e-4
L_TOL=2e-8

def need(ok,msg):
    if not ok:raise ValueError(msg)
def ramp(t):
    s=np.clip(t/RAMP,0.,1.)
    return s*s*(3-2*s)
def polar(q):
    r=np.hypot(q[:,0],q[:,1])
    need(np.all(r>.05) and np.all(np.isfinite(q)),"trajectory approaches singularity or is nonfinite")
    return r,np.arctan2(q[:,1],q[:,0])
def potential(q,t,eps):
    r,phi=polar(q)
    return np.log(r)+eps*ramp(t)*np.cos(M*(phi-OM*t)+K*np.log(r))
def force(q,t,eps):
    r,phi=polar(q)
    if eps==0:
        return -q/r[:,None]**2
    s=eps*ramp(t)*np.sin(M*(phi-OM*t)+K*np.log(r))
    fr=(-1+K*s)/r
    fp=M*s/r
    c=q[:,0]/r;d=q[:,1]/r
    return np.column_stack((fr*c-fp*d,fr*d+fp*c))
def evolve(q,v,eps,dt,snaps=SNAPS):
    q=q.copy();v=v.copy();t=0.
    out={}
    a=force(q,t,eps)
    for G in snaps:
        end=G*TG
        n=round((end-t)/(dt*TG))
        need(n>=1,"invalid time steps")
        h=(end-t)/n
        for j in range(n):
            v+=.5*h*a
            q+=h*v
            t+=h
            a=force(q,t,eps)
            v+=.5*h*a
        # reset the time only at exact declared output epoch
        t=end
        a=force(q,t,eps)
        out[G]=(q.copy(),v.copy())
    return out
def make_state(r,phi,vr,vt):
    r=np.asarray(r)/RO;phi=np.asarray(phi);vr=np.asarray(vr)/VO;vt=np.asarray(vt)/VO
    c=np.cos(phi);s=np.sin(phi)
    return np.column_stack((r*c,r*s)),np.column_stack((vr*c-vt*s,vr*s+vt*c))
def initial():
    rng=np.random.default_rng(SEED)
    radius=rng.uniform(5,20,N)
    phi=rng.uniform(-np.pi,np.pi,N)
    vr=rng.normal(0,15,N)
    vt=rng.normal(230,10,N)
    return (*make_state(radius,phi,vr,vt),rng.random(N))
def errors(a,b):
    dp=np.linalg.norm(a[0]-b[0],axis=1)*RO
    dv=np.linalg.norm(a[1]-b[1],axis=1)*VO
    return {"max_position_kpc":float(dp.max()),"rms_position_kpc":float(np.sqrt(np.mean(dp**2))),"max_velocity_kms":float(dv.max()),"rms_velocity_kms":float(np.sqrt(np.mean(dv**2))),"passed":bool(dp.max()<=POS_TOL and dv.max()<=VEL_TOL)}
def invariants(state,t,eps):
    q,v=state
    E=.5*np.sum(v*v,axis=1)+potential(q,t,eps)
    L=q[:,0]*v[:,1]-q[:,1]*v[:,0]
    return E,L,E-OM*L
def preflight():
    checks={}
    points=np.array([[.7,.3],[-.9,.4],[1.8,-.4]])
    h=1e-6;t=.6*TG
    fd=np.column_stack([-(potential(points+h*np.eye(2)[j],t,.005)-potential(points-h*np.eye(2)[j],t,.005))/(2*h) for j in range(2)])
    err=float(np.max(np.abs(fd-force(points,t,.005))))
    need(err<1e-8,"force gradient mismatch")
    checks["finite_difference_gradient_max_abs"]=err
    theta=np.arange(360)*2*np.pi/360
    points=np.column_stack((1.5*np.cos(theta),1.5*np.sin(theta)))
    fr=np.sum(force(points,t,.005)*points/1.5,axis=1)
    err=abs(float(np.mean(fr))+1/1.5)
    need(err<1e-12,"azimuth-mean radial force changed")
    checks["axisymmetric_force_mean_abs_error"]=err
    r=np.array([6.,9.,13.,17.]);ph=np.array([.2,-.4,1.4,-2.])
    q,v=make_state(r,ph,np.zeros(4),np.full(4,VO))
    T=SNAPS[-1]*TG
    exact=make_state(r,ph+T/(r/RO),np.zeros(4),np.full(4,VO))
    check=errors(evolve(q,v,0.,FINE)[SNAPS[-1]],exact)
    need(check["passed"],"analytic circular orbit failed")
    checks["analytic_circular"]=check
    vr=np.array([11.,-12.,7.,-4.]);vt=np.array([222.,240.,235.,226.])
    q,v=make_state(r,ph,vr,vt)
    refq=[];refv=[]
    lp=LogarithmicHaloPotential(amp=1.,core=0.,q=1.)
    ts=np.linspace(0,T,101)
    for j in range(len(r)):
        o=Orbit([r[j]/RO,vr[j]/VO,vt[j]/VO,ph[j]])
        o.integrate(ts,lp,method="dop853",rtol=1e-11,atol=1e-12)
        qr,qv=make_state([o.R(T,use_physical=False)*RO],[o.phi(T,use_physical=False)],[o.vR(T,use_physical=False)*VO],[o.vT(T,use_physical=False)*VO])
        refq.append(qr[0]);refv.append(qv[0])
    check=errors(evolve(q,v,0.,FINE)[SNAPS[-1]],(np.array(refq),np.array(refv)))
    need(check["passed"],"galpy independent orbit check failed")
    checks["galpy_axisymmetric"]=check
    def fun(t,y):
        qq=y[:8].reshape(4,2);vv=y[8:].reshape(4,2)
        return np.concatenate((vv.ravel(),force(qq,t,.005).ravel()))
    sol=solve_ivp(fun,(0,T),np.concatenate((q.ravel(),v.ravel())),method="DOP853",rtol=1e-11,atol=1e-12,t_eval=[T],max_step=.01*TG)
    need(sol.success and sol.y.shape==(16,1),"DOP853 failed")
    y=sol.y[:,-1]
    check=errors(evolve(q,v,.005,FINE)[SNAPS[-1]],(y[:8].reshape(4,2),y[8:].reshape(4,2)))
    need(check["passed"],"perturbed DOP853 check failed")
    checks["scipy_perturbed"]=check
    return checks
def interpolate(bins,key):
    good=[b for b in bins if b["n"]>=5 and key in b]
    vals=[]
    for target in TARGETS:
        val=None
        for a,b in zip(good,good[1:]):
            if a["edges"][1]==b["edges"][0] and a["R"]<=target<=b["R"]:
                val=float(np.interp(target,[a["R"],b["R"]],[a[key],b[key]]));break
        vals.append(val)
    return float(np.mean(vals[2:])-np.mean(vals[:2])) if all(v is not None for v in vals) else None
def summarize(rad,vr,vt,mask):
    bins=[]
    for lo in range(6,18):
        m=mask&(rad>=lo)&(rad<lo+1)
        n=int(m.sum())
        b={"edges":[lo,lo+1],"n":n}
        if n>=5:
            r=float(np.mean(rad[m]));a=vr[m];c=vt[m]
            est=R.vc(r,a,c,R.BASE)
            b.update(R=r,mean_vr=float(a.mean()),mean_vphi=float(c.mean()),rms_vr=float(np.sqrt(np.mean(a*a))),rms_vphi=float(np.sqrt(np.mean(c*c))),vc=float(est),background_truth=VO,residual=float(est-VO))
        bins.append(b)
    errors=[b["residual"] for b in bins if "residual" in b]
    return {"n":sum(b["n"] for b in bins),"bins":bins,"contrast":interpolate(bins,"vc"),"truth_contrast":0.,"max_abs_residual":max(map(abs,errors)) if errors else None}
def analyze(state,priority):
    q,v=state;r,phi=polar(q)
    rad=r*RO;vr=np.sum(q*v,axis=1)/r*VO;vt=(q[:,0]*v[:,1]-q[:,1]*v[:,0])/r*VO
    valid=(rad>=6)&(rad<18)
    result={"all_azimuth":summarize(rad,vr,vt,valid),"orientations":{}}
    for obs in PHASES:
        rel=(np.rad2deg(phi)-obs+180)%360-180
        neg=valid&(rel>=-30)&(rel<0);pos=valid&(rel>=0)&(rel<=30)
        bal=np.zeros(len(rad),bool)
        for lo in range(6,18):
            rb=(rad>=lo)&(rad<lo+1)
            ni=np.flatnonzero(neg&rb);pi=np.flatnonzero(pos&rb)
            n=min(len(ni),len(pi))
            bal[ni[np.argsort(priority[ni])[:n]]]=True
            bal[pi[np.argsort(priority[pi])[:n]]]=True
        groups={"negative":neg,"nonnegative":pos,"wedge":neg|pos,"balanced_radial":bal,"asymmetric":pos|(neg&(priority<.5))}
        res={k:summarize(rad,vr,vt,m) for k,m in groups.items()}
        a=res["negative"]["contrast"];b=res["nonnegative"]["contrast"]
        res["sector_difference"]=b-a if a is not None and b is not None else None
        result["orientations"][str(obs)]=res
    return result
def flatten(s):
    out={"all_azimuth":s["all_azimuth"]["contrast"]}
    for obs,res in s["orientations"].items():
        for key,val in res.items():
            out[obs+"/"+key]=val if key=="sector_difference" else val["contrast"]
    return out
def compare(a,b):
    a=flatten(a);b=flatten(b)
    return {k:(a[k]-b[k] if a[k] is not None and b[k] is not None else None) for k in a}
def drift(a,b):
    return float(np.max(np.abs(a-b)))
def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--out",type=Path,required=True)
    args=parser.parse_args();out=args.out;out.mkdir(parents=True,exist_ok=False)
    result={"status":"execution_error","scope":"noninteracting planar test particles in prescribed potential; no self-consistent galaxy or observed sample","parameters":{"n":N,"seed":SEED,"R_unit_kpc":RO,"V_unit_kms":VO,"pattern_speed_kms_per_kpc":20.,"pitch_deg":15.,"epsilon":EPS,"force_fraction_bounds":[float(e*np.sqrt(K*K+M*M)) for e in EPS],"ramp_Gyr":.4,"snapshots_Gyr":SNAPS,"observer_degrees":PHASES,"fine_dt_Gyr":FINE,"coarse_dt_Gyr":COARSE,"max_position_tolerance_kpc":POS_TOL,"max_velocity_tolerance_kms":VEL_TOL,"energy_Jacobi_tolerance":E_TOL,"L_tolerance":L_TOL},"versions":{"python":platform.python_version(),"numpy":np.__version__,"scipy":scipy.__version__,"astropy":astropy.__version__,"galpy":galpy.__version__},"preflight":{},"runs":{}}
    try:
        R.tests()
        result["preflight"]=preflight()
        q,v,priority=initial()
        initial_E,initial_L,_=invariants((q,v),0,0.)
        gate=True
        for eps in EPS:
            fine=evolve(q,v,eps,FINE)
            coarse=evolve(q,v,eps,COARSE)
            label=str(eps)
            run={"snapshots":{}}
            _,_,J_start=invariants(fine[SNAPS[0]],SNAPS[0]*TG,eps)
            for G in SNAPS:
                conv=errors(fine[G],coarse[G])
                fs=analyze(fine[G],priority);cs=analyze(coarse[G],priority)
                E,L,J=invariants(fine[G],G*TG,eps)
                inv={"max_Jacobi_drift_after_ramp":drift(J,J_start)}
                inv["passed"]=inv["max_Jacobi_drift_after_ramp"]<E_TOL
                if eps==0:
                    inv.update(max_energy_drift=drift(E,initial_E),max_L_drift=drift(L,initial_L))
                    inv["passed"]=inv["passed"] and inv["max_energy_drift"]<E_TOL and inv["max_L_drift"]<L_TOL
                gate=gate and conv["passed"] and inv["passed"]
                snap={"fine":fs,"coarse":cs,"fine_minus_coarse_contrast":compare(fs,cs),"numerical_convergence":conv,"invariants":inv}
                if eps!=0:
                    null=result["runs"]["0.0"]["snapshots"][str(G)]["fine"]
                    snap["contrast_difference_from_matched_initial_null"]=compare(fs,null)
                run["snapshots"][str(G)]=snap
                print("SNAPSHOT",label,G,json.dumps({"convergence":conv,"invariants":inv,"contrast":flatten(fs)}),flush=True)
            result["runs"][label]=run
        need(interpolate([{"edges":[6,7],"n":10,"R":6.5,"vc":230},{"edges":[7,8],"n":10,"R":7.5,"vc":230}],"vc") is None,"extrapolation accepted")
        result["preflight"]["no_extrapolation"]=True
        result["all_numerical_gates_passed"]=gate
        result["status"]="prescribed_potential_experiments_completed" if gate else "numerical_gate_failed"
        need(gate,"numerical convergence/invariant gate failed")
    except Exception as exc:
        if result["status"]!="numerical_gate_failed":result["status"]="execution_error"
        result["error"]=type(exc).__name__+": "+str(exc)[:600]
        raise
    finally:
        path=out/"results.json";path.write_text(json.dumps(result,indent=2,allow_nan=False)+"\n")
        (out/"SHA256SUMS").write_text(hashlib.sha256(path.read_bytes()).hexdigest()+"  results.json\n")
        print("WP6B_STATUS",result["status"],flush=True)
if __name__=="__main__":main()
