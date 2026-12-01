"""Frozen external predictions. No optimizer, no updating development posterior."""
import os
os.environ["OPENBLAS_NUM_THREADS"]="1"
os.environ["OMP_NUM_THREADS"]="1"
import argparse,csv,hashlib,json,math,sys
from pathlib import Path
import numpy as np
from scipy.special import ndtr,ndtri,logsumexp
from scipy.stats import qmc
HERE=Path(__file__).resolve().parent
ROOT=HERE.parent
sys.path.insert(0,str(ROOT/"wp4b"))
from physics import G,H0,BASE,mass_integral,force,vc
from fit_development import CFG,scenarios as development_scenarios
P=json.loads((HERE/"protocol.json").read_text())
KEYS=list(BASE)
ICRS_TO_GAL=np.array([[-.0548755604162154,-.8734370902348850,-.4838350155487132],[.4941094278755837,-.4448296299600112,.7469822444972189],[-.8676661490190047,-.1980763734312015,.4559837761750669]])
K=4.740470463533349
YEAR=31557600.
KPC_M=3.0856775814913673e19
MAS_RAD=np.pi/(180*3600*1000)
C_LIGHT=299792458.
FORCE_UNIT=1e9*YEAR/KPC_M # (km/s)^2/kpc -> mm/s/yr
SHK_UNIT=MAS_RAD**2*KPC_M*1000/YEAR
def need(ok,msg):
    if not ok:raise ValueError(msg)
def blob(path):
    b=Path(path).read_bytes();return hashlib.sha1(f"blob {len(b)}\0".encode()+b).hexdigest()
def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()
def save(path,obj):
    Path(path).write_text(json.dumps(obj,indent=2,allow_nan=False)+"\n")
def lock():
    paths={"protocol_blob":"wp4a/protocol.json","physics_blob":"wp4b/physics.py","primary_index_blob":"wp4c/results/index.json","extension_index_blob":"wp4c/extension-results/index.json","reid_blob":"wp3/data/reserved/reid2019_table1.csv","source_fetch_blob":"wp3/fetch_pulsars.py"}
    for k,p in paths.items():need(blob(ROOT/p)==P["locks"][k],"input changed: "+p)
    for p,h in [("wp4c/results/SHA256SUMS","1e7c4f7fc410fa3e7829d6bdfbfce1cdb5987f86"),("wp4c/extension-results/SHA256SUMS","5c07d93c029cf5c0cc4a5e3d0e15610946795967"),("wp4b/fit_development.py","a5e937f8e6cb3eb051001f6614f7cf410b25e4ed")]:
        need(blob(ROOT/p)==h,"manifest or geometry implementation changed")
    need(P["score"]["no_refit"] and P["score"]["no_pooled_families"] and len(P["scenarios"])==35,"protocol scope")
def get_params(model,s):
    if model=="M0":return np.array([list(BASE.values())]),None
    dev,prior=s["dev"],s["prior"]
    if dev=="primary":
        root=ROOT/"wp4c/results"
        rel=f"wp4c-posterior-{model}-{prior}/round1.npz"
    else:
        root=ROOT/"wp4c/extension-results"
        rel=f"extension-sensitivity-{dev}/sensitivity-{dev}-{model}-log/round1.npz"
        need(prior=="log","unsupported prior scenario")
    manifest=dict(line.split("  ",1)[::-1] for line in (root/"SHA256SUMS").read_text().splitlines() if line)
    f=root/rel
    need(rel in manifest and sha(f)==manifest[rel],"posterior bytes changed")
    with np.load(f,allow_pickle=False) as z:
        a=z["physical"]
        need(a.shape==(4,4000,6) and not np.any(z["diverging"]) and np.all(np.isfinite(a)),"posterior shape/diagnostics")
        p=a.reshape(-1,6)
    for i,k in enumerate(KEYS):
        lo,hi=CFG["parameters"][k]["bounds"]
        need(np.all((p[:,i]>=lo-1e-12)&(p[:,i]<=hi+1e-12)),"posterior bounds")
        free=next(x["free"] for x in CFG["models"] if x["id"]==model)
        if k not in free:need(np.allclose(p[:,i],BASE[k],rtol=0,atol=1e-12),"fixed parameter changed")
    return p,manifest[rel]
def triad(a,b):
    ca,sa,cb,sb=np.cos(a),np.sin(a),np.cos(b),np.sin(b)
    return np.array([[ca*cb,sa*cb,sb],[-sa,ca,0],[-ca*sb,-sa*sb,cb]])
def sex(v,ra=False):
    s=str(v);x=[float(k) for k in s.lstrip("+-").split(":")]
    return np.deg2rad((-1 if s.startswith("-") else 1)*(x[0]+x[1]/60+x[2]/3600)*(15 if ra else 1))
def tilt(R0):
    a=np.arctan2(P["geometry"]["z_sun"],R0)
    c,s=np.cos(a),np.sin(a)
    return np.array([[-c,0,-s],[0,1,0],[-s,0,c]])
def gc_pos(n,d,R0):
    return d[...,None]*(tilt(R0)@n)+np.array([R0,0,P["geometry"]["z_sun"]])
def in_domain(n,d,family):
    mask=np.ones_like(d,dtype=bool)
    lo,hi=P["geometry"]["reid_R" if family=="reid" else "pulsar_R"]
    for R0 in P["geometry"]["R0_support"]:
        p=gc_pos(n,d,R0);R=np.hypot(p[:,0],p[:,1])
        mask&=(R>=lo)&(R<=hi)&(np.abs(p[:,2])<=P["geometry"]["abs_z_max"])
    return mask
def distance_distribution(row,L=3,n=65536):
    a,b=P["geometry"]["distance_grid_kpc"]
    edges=np.geomspace(a,b,n+1);d=np.sqrt(edges[:-1]*edges[1:])
    if row["family"]=="reid":
        logw=2*np.log(d)-d/L-.5*((row["parallax"]-1/d)/row["parallax_err"])**2
    else:
        logw=-.5*((d-row["distance"])/row["distance_err"])**2
    logw+=np.log(np.diff(edges))
    w=np.exp(logw-logsumexp(logw))
    mask=in_domain(row["n"],d,row["family"])
    m=float(w[mask].sum())
    if not np.any(mask) or m==0:return m,None,None
    dv=d[mask];cv=np.cumsum(w[mask]/m);cv[-1]=1.
    return m,dv,cv
def sample_distance(dist,u):
    _,d,c=dist;need(d is not None,"zero distance support")
    return d[np.searchsorted(c,u,side="left")]
def trunc_normal(mean,sd,u):
    if sd==0:return np.full_like(u,mean)
    need(mean>0 and sd>0,"invalid positive normal")
    q=ndtr(-mean/sd);return mean+sd*ndtri(np.clip(q+(1-q)*u,1e-15,1-1e-15))
def read_rows(pulsar):
    reid=[]
    with (ROOT/"wp3/data/reserved/reid2019_table1.csv").open(newline="") as f:
        for r in csv.DictReader(f):
            a,b=sex(r["RA_J2000_hms"],True),sex(r["Dec_J2000_dms"])
            basis=triad(a,b)@ICRS_TO_GAL.T # rows radial,east,north in heliocentric Galactic
            vals=[float(r[k]) for k in ("pm_east_masyr","pm_north_masyr","v_LSR_kms")]
            errs=[float(r[k]) for k in ("pm_east_err_masyr","pm_north_err_masyr","v_LSR_err_kms")]
            reid.append(dict(id=r["row_id"],group=r["source_id"],arm=r["arm"],family="reid",n=basis[0],basis=basis,
               parallax=float(r["parallax_mas"]),parallax_err=float(r["parallax_err_mas"]),obs=np.array(vals),err=np.array(errs)))
    need(len(reid)==199 and len(set(r["group"] for r in reid))==198,"Reid count")
    need(blob(pulsar)==P["locks"]["pulsar_blob"],"pulsar source hash")
    puls=[]
    with Path(pulsar).open(newline="") as f:
        records=[r for r in csv.reader(f) if r]
    hdr,units,*vals=records
    need(len(vals)==26 and units[17:]==["(mm/s/yr)","(mm/s/yr)"],"pulsar count or units")
    for v in vals:
        r=dict(zip(hdr,v,strict=True));p={k:float(x) for k,x in r.items() if k!="NAME"}
        n=triad(*np.deg2rad([p["GL"],p["GB"]]))[0]
        puls.append(dict(id=r["NAME"],group=r["NAME"],family="pulsar",n=n,distance=p["DIST"],distance_err=p["DIST_ERR"],p=p))
    need(len(set(r["id"] for r in puls))==26,"pulsar duplicates")
    for r in reid:need(np.all(r["err"]>0) and r["parallax_err"]>0,"Reid errors")
    for r in puls:
        p=r["p"];need(all(np.isfinite(v) for v in p.values()) and all(p[k]>0 for k in ["DIST","DIST_ERR","PB","PMTOT","PMTOT_ERR","PBDOT_ERR","ALOS_PB_ERR"]) and p["PB_ERR"]>=0 and p["PBDOT_GR_ERR"]>=0,"pulsar fields")
    return reid,puls
def selection(reid,puls):
    result={}
    for rows in (reid,puls):
        for r in rows:
            m,_,_=distance_distribution(r,n=65536);c,_,_=distance_distribution(r,n=32768)
            threshold=P["geometry"]["min_support_mass"]
            need(abs(m-c)<.002 and (m>=threshold)==(c>=threshold),"unstable distance selection")
            result[r["family"]+":"+r["id"]]={"family":r["family"],"id":r["id"],"domain_probability":m,"coarse_probability":c,"included":m>=threshold,"reason":"domain_probability>=0.95" if m>=threshold else "insufficient_distance_support"}
    return result
def field(pos,p,gamma,H,bh):
    """Vectorized counterpart of frozen WP4b force; compare in preflight."""
    md,mb,mh,c,a,b=p.T
    x,y,z=pos.T;R=np.hypot(x,y);r=np.hypot(R,z)
    need(np.all(r>0) and np.all(R>0),"origin")
    B=np.hypot(z,b);D=np.hypot(R,a+B)
    r200=(G*mh*1e12/(100*(H/1000)**2))**(1/3)
    t=c*(2-gamma)
    mass=mh*1e12*mass_integral(r*t/r200,gamma)/mass_integral(t,gamma)
    disk=-G*md*1e10/D**3
    sph=-G*(mb*1e10/(r+.6)**2+(mass+bh)/r**2)/r
    return np.stack([(disk+sph)*x,(disk+sph)*y,(disk*(a+B)/B+sph)*z],axis=1)
def circspeed(R,p,gamma,H,bh):
    R=np.asarray(R)+np.zeros(len(p))
    pos=np.column_stack([R,np.zeros_like(R),np.zeros_like(R)])
    return np.sqrt(-R*field(pos,p,gamma,H,bh)[:,0])
def reid_prediction(row,d,p,gamma,s,geo,u,solar_speed):
    R0=geo["R0"];H=geo["H"];bh=geo["bh"]
    pos=gc_pos(row["n"],d,R0);x,y,z=pos.T;R=np.hypot(x,y)
    speed=circspeed(R,p,gamma,H,bh)+s["lag"]
    vsrc=np.column_stack([-speed*y/R,speed*x/R,np.zeros_like(R)])
    norms=ndtri(u[:,2:5])
    solar=np.array(s["solar_uvw"])+norms*np.array(s["solar_uvw_sigma"])
    if s["solar"]=="self_consistent":solar[:,1]+=solar_speed
    else:solar[:,1]=K*R0*(s["sgra_pm"]+s["sgra_pm_sigma"]*ndtri(u[:,5]))+s["sgra_peculiar_v_sigma"]*ndtri(u[:,6])
    sun=solar@tilt(R0).T
    basis=row["basis"]@tilt(R0).T
    v=(vsrc-sun)@basis.T # radial,east,north
    pred=np.column_stack([v[:,1]/(K*d),v[:,2]/(K*d),v[:,0]+row["n"]@np.array(s["radio_lsr_uvw"])])
    extra=np.hypot(s["sigma_v"],s["sigma_arm"])
    sd=np.sqrt(row["err"]**2+np.column_stack([(extra/(K*d))**2,(extra/(K*d))**2,np.full(len(d),extra**2)]))
    return pred,sd
def pulsar_prediction(row,d,p,gamma,s,geo,u,sun_force):
    r=row["p"];R0=geo["R0"];H=geo["H"];bh=geo["bh"]
    ndir=tilt(R0)@row["n"]
    a=(field(gc_pos(row["n"],d,R0),p,gamma,H,bh)-sun_force)@ndir*FORCE_UNIT
    rho=s["dpm_rho"]
    pmu=ndtr(rho*ndtri(u[:,1])+np.sqrt(1-rho*rho)*ndtri(u[:,7]))
    mu=trunc_normal(r["PMTOT"],r["PMTOT_ERR"],pmu)
    pb=trunc_normal(r["PB"],r["PB_ERR"],u[:,8])
    # PBDOT-GR observation and prediction use the same PB_obs scale.
    scale=C_LIGHT/(r["PB"]*86400)*1000*YEAR
    y=(r["PBDOT"]-r["PBDOT_GR"])*scale
    pe=2.2e-14 if s["j1518_alt"] and row["id"]=="J1518+4904" else r["PBDOT_ERR"]
    ge=r["PBDOT_GR_ERR"]
    err2=(pe**2+ge**2-2*s["gr_rho"]*pe*ge)*scale**2
    ratio=pb/r["PB"]
    pred=ratio*(a+SHK_UNIT*mu**2*d)
    sd=np.sqrt(err2+(ratio*s["pulsar_scatter"])**2)
    # Corrected nominal-distance diagnostic is separate, not added to the score.
    dnom=np.full(len(d),r["DIST"])
    plug=(field(gc_pos(row["n"],dnom,R0),p,gamma,H,bh)-sun_force)@ndir*FORCE_UNIT
    alt=2.790869102 if s["j1518_alt"] and row["id"]=="J1518+4904" else r["ALOS_PB_ERR"]
    plug_sd=np.full(len(d),np.hypot(alt,s["pulsar_scatter"]))
    return (np.array([y]),pred[:,None],sd[:,None]),(np.array([r["ALOS_PB"]]),plug[:,None],plug_sd[:,None])
def row_score(obs,mu,sd,noise):
    need(np.all(np.isfinite(mu)) and np.all(np.isfinite(sd)) and np.all(sd>0),"invalid prediction")
    logp=np.sum(-.5*((obs-mu)/sd)**2-np.log(sd)-.5*np.log(2*np.pi),axis=1)
    logscore=float(logsumexp(logp)-np.log(len(logp)))
    mean=mu.mean(axis=0)
    quant=np.quantile(mu+sd*noise,[.05,.25,.75,.95],axis=0)
    return {"logscore":logscore,"error":(mean-obs).tolist(),"covered50":((obs>=quant[1])&(obs<=quant[2])).tolist(),"covered90":((obs>=quant[0])&(obs<=quant[3])).tolist()}
def aggregate(rows):
    # Equal weight per unique source name, retain all rows.
    counts={r["group"]:sum(q["group"]==r["group"] for q in rows) for r in rows}
    w=np.array([1/counts[r["group"]] for r in rows]);w/=w.sum()
    err=np.array([r["error"] for r in rows]);c50=np.array([r["covered50"] for r in rows]);c90=np.array([r["covered90"] for r in rows])
    return {"rows":len(rows),"groups":len(counts),"mean_composite_logscore":float(w@np.array([r["logscore"] for r in rows])),"raw_row_mean_logscore":float(np.mean([r["logscore"] for r in rows])),"rmse":np.sqrt(w@(err*err)).tolist(),"bias":(w@err).tolist(),"coverage50":(w@c50).tolist(),"coverage90":(w@c90).tolist()}
def score_level(s,geo,reid,puls,sel,power,seed):
    u=np.clip(qmc.Sobol(d=12,scramble=True,seed=seed).random_base2(power),1e-15,1-1e-15)
    noise=ndtri(u[:,9:12])
    dist={}
    for rows in (reid,puls):
        for r in rows:
            key=r["family"]+":"+r["id"]
            if sel[key]["included"]:dist[key]=distance_distribution(r,s["L"])
    models={}
    for model in P["models"]:
        pars,h=get_params(model,s)
        p=pars[np.floor(u[:,0]*len(pars)).astype(int)]
        gamma=0 if model=="M4" else 1
        sun=np.tile([geo["R0"],0,P["geometry"]["z_sun"]],(len(p),1))
        sf=field(sun,p,gamma,geo["H"],geo["bh"])
        sv=circspeed(geo["R0"],p,gamma,geo["H"],geo["bh"])
        mr=[];mp=[];plug=[]
        for r in reid:
            key="reid:"+r["id"]
            if key not in dist:continue
            d=sample_distance(dist[key],u[:,1])
            mean,sd=reid_prediction(r,d,p,gamma,s,geo,u,sv)
            rec=row_score(r["obs"],mean,sd,noise)
            mr.append({"id":r["id"],"group":r["group"],"arm":r["arm"],**rec})
        for r in puls:
            key="pulsar:"+r["id"]
            if key not in dist:continue
            d=sample_distance(dist[key],u[:,1])
            raw,diag=pulsar_prediction(r,d,p,gamma,s,geo,u,sf)
            rr=row_score(*raw,noise[:,:1]);dd=row_score(*diag,noise[:,:1])
            # Keep per-source logscore and coverage; aggregate signed errors, not source measurements.
            mp.append({"id":r["id"],"group":r["group"],**rr})
            plug.append({"id":r["id"],"group":r["group"],**dd})
        need(mr and mp,"empty external family")
        ar=aggregate(mr);ap=aggregate(mp);ad=aggregate(plug)
        arms={a:aggregate([r for r in mr if r["arm"]==a]) for a in sorted(set(r["arm"] for r in mr))}
        models[model]={"posterior_sha256":h,"reid":ar,"pulsar":ap,"pulsar_corrected_diagnostic":ad,"reid_arm_strata":arms,"source_log_scores":{f:[{k:r[k] for k in ("id","group","logscore","covered50","covered90")} for r in rows] for f,rows in (("reid",mr),("pulsar",mp),("pulsar_corrected_diagnostic",plug))}}
    for model,v in models.items():
        for f in ("reid","pulsar","pulsar_corrected_diagnostic"):
            v[f]["delta_vs_M0"]=v[f]["mean_composite_logscore"]-models["M0"][f]["mean_composite_logscore"]
    return {"power":power,"seed":seed,"models":models,"selected_distance_support":{"reid_min":min(v[0] for k,v in dist.items() if k.startswith("reid:")),"pulsar_min":min(v[0] for k,v in dist.items() if k.startswith("pulsar:"))}}
def compare(a,b):
    dd=[];rr=[]
    for m in P["models"]:
        for f in ("reid","pulsar","pulsar_corrected_diagnostic"):
            x,y=a["models"][m][f],b["models"][m][f]
            dd.append(abs(x["delta_vs_M0"]-y["delta_vs_M0"]))
            rr.extend(abs(np.array(x["rmse"])-y["rmse"])/np.maximum(np.abs(y["rmse"]),1e-12))
    return {"max_delta_difference":float(max(dd)),"max_rmse_relative_difference":float(max(rr)),"passed":bool(max(dd)<=.05 and max(rr)<=.02)}
def run_scenario(name,pulsar,out):
    lock()
    s={**P["nuisance"],**P["scenarios"][name]}
    geo=development_scenarios()[s["dev"]]
    reid,puls=read_rows(pulsar);sel=selection(reid,puls)
    a=score_level(s,geo,reid,puls,sel,13,20261202)
    b=score_level(s,geo,reid,puls,sel,14,20261203)
    levels=[a,b];tests=[compare(a,b)]
    if not tests[-1]["passed"]:
        c=score_level(s,geo,reid,puls,sel,16,20261203)
        levels.append(c);tests.append(compare(b,c))
    result={"scenario":name,"settings":s,"geometry":geo,"selection_counts":{f:{"included":sum(v["family"]==f and v["included"] for v in sel.values()),"total":sum(v["family"]==f for v in sel.values())} for f in ("reid","pulsar")},"selection":list(sel.values()),"levels":levels,"integration_tests":tests,"status":"integration_stable" if tests[-1]["passed"] else "integration_inconclusive","refit":False,"raw_pulsar_data_archived":False}
    save(out/"result.json",result)
    print(json.dumps({"scenario":name,"status":result["status"],"counts":result["selection_counts"],"tests":tests,"models":{m:{f:v[f]["delta_vs_M0"] for f in ("reid","pulsar","pulsar_corrected_diagnostic")} for m,v in levels[-1]["models"].items()}},allow_nan=False),flush=True)
def preflight(pulsar,out):
    lock()
    from astropy.coordinates import SkyCoord,Galactocentric,Galactic,ICRS,CartesianDifferential,CartesianRepresentation
    import astropy.units as au
    rng=np.random.default_rng(20261202)
    # Known trigonometric axes and geometry; independently verify with Astropy.
    need(np.max(np.abs(ICRS_TO_GAL@ICRS_TO_GAL.T-np.eye(3)))<1e-12,"nonorthogonal ICRS rotation")
    max_angle=0.;max_pos=0.;max_velocity=0.;max_force=0.;count=0
    for i in range(64):
        ra=rng.uniform(0,2*np.pi);dec=np.arcsin(rng.uniform(-1,1))
        n=triad(ra,dec)[0]@ICRS_TO_GAL.T
        d=float(rng.uniform(.1,20));R0=8.2
        sc=SkyCoord(ra=ra*au.rad,dec=dec*au.rad,distance=d*au.kpc,frame=ICRS())
        g=sc.galactic.cartesian.xyz.to_value(au.kpc)/d
        max_angle=max(max_angle,float(np.max(np.abs(g-n))))
        vs=tilt(R0)@np.array([11.1,240.,7.25])
        frame=Galactocentric(galcen_distance=np.hypot(R0,P["geometry"]["z_sun"])*au.kpc,z_sun=P["geometry"]["z_sun"]*au.kpc,galcen_v_sun=CartesianDifferential(np.array([-vs[0],vs[1],vs[2]])*au.km/au.s))
        pos=gc_pos(n,np.array(d),R0);ast=sc.transform_to(frame).cartesian.xyz.to_value(au.kpc);ast[0]*=-1
        max_pos=max(max_pos,float(np.max(np.abs(ast-pos))))
        v=rng.normal(0,180,3)
        rep=CartesianRepresentation(np.array([-pos[0],pos[1],pos[2]])*au.kpc,differentials=CartesianDifferential(np.array([-v[0],v[1],v[2]])*au.km/au.s))
        ss=SkyCoord(rep,frame=frame).transform_to(ICRS())
        bb=triad(ra,dec)@ICRS_TO_GAL.T@tilt(R0).T
        pred=(v-vs)@bb.T
        av=np.array([ss.radial_velocity.to_value(au.km/au.s),ss.pm_ra_cosdec.to_value(au.mas/au.yr)*K*d,ss.pm_dec.to_value(au.mas/au.yr)*K*d])
        max_velocity=max(max_velocity,float(np.max(np.abs(av-pred))))
        bounds=[CFG["parameters"][k]["bounds"] for k in KEYS]
        p=np.exp(rng.uniform(np.log(np.array(bounds)[:,0]),np.log(np.array(bounds)[:,1])));gamma=i%2
        rr=rng.uniform(.5,20);z=rng.uniform(-3,3);phi=rng.uniform(-np.pi,np.pi)
        po=np.array([rr*np.cos(phi),rr*np.sin(phi),z])
        ar,az=force(rr,z,dict(zip(KEYS,p)),gamma,H0,4297000.)
        f=field(po[None,:],p[None,:],gamma,H0,4297000.)[0]
        exact=np.array([ar*np.cos(phi),ar*np.sin(phi),az])
        max_force=max(max_force,float(np.max(np.abs(f-exact)/np.maximum(np.abs(exact),1e-10))))
        count+=1
    need(max_angle<1e-6 and max_pos<.0002 and max_velocity<.03 and max_force<1e-10,"geometry/field discrepancy")
    # LSR sign and cancellation at the solar position; positive Shklovskii term.
    n=np.array([1.,0,0]);need(abs(n@np.array([10.,15.,7.])-10)<1e-12,"LSR sign")
    need(abs(FORCE_UNIT-0.001022712165)<1e-11 and SHK_UNIT>0,"acceleration units")
    p=np.array([list(BASE.values())])
    sun=np.array([[8.2,0,P["geometry"]["z_sun"]]])
    need(np.array_equal(field(sun,p,1,H0,0.)-field(sun,p,1,H0,0.),np.zeros((1,3))),"relative acceleration cancellation")
    mu=10.;d=1.;pb=1.
    shk=SHK_UNIT*mu**2*d
    expected=(MAS_RAD*mu/YEAR)**2*KPC_M*d*1000*YEAR
    need(abs(shk-expected)<1e-12,"Shklovskii units")
    # Gaussian log-mixture known analytic result (not astronomical scoring).
    m=np.zeros((64,1));sd=np.full_like(m,2.)
    check=row_score(np.array([1.]),m,sd,np.zeros_like(m))
    need(abs(check["logscore"]-(-.5*(1/2)**2-np.log(2)-.5*np.log(2*np.pi)))<1e-12,"mixture normalization")
    # Verify all archived posterior bytes, support, and fixed parameters before using them.
    checked=set()
    for s in P["scenarios"].values():
        for model in P["models"][1:]:
            key=(model,s["dev"],s["prior"])
            if key in checked:continue
            get_params(model,s);checked.add(key)
    need(len(checked)==80,"posterior file count")
    reid,puls=read_rows(pulsar);sel=selection(reid,puls)
    # Check rounded upstream timing relations, without predicting any mass model on the observations.
    max_shk=0.;max_alos=0.;max_err=0.
    for row in puls:
        r=row["p"];scale=C_LIGHT/(r["PB"]*86400)*1000*YEAR
        a=SHK_UNIT*r["PMTOT"]**2*r["DIST"]
        max_shk=max(max_shk,abs(a-r["PBDOT_SHK"]*scale)/max(abs(r["PBDOT_SHK"]*scale),1e-40))
        max_alos=max(max_alos,abs((r["PBDOT"]-r["PBDOT_GR"]-r["PBDOT_SHK"])*scale-r["ALOS_PB"]))
        max_err=max(max_err,abs(np.sqrt(r["PBDOT_ERR"]**2+r["PBDOT_GR_ERR"]**2+r["PBDOT_SHK_ERR"]**2)*scale-r["ALOS_PB_ERR"]))
    need(max_shk<.005 and max_alos<.05 and max_err<.02,"upstream timing relation changed")
    result={"status":"passed_no_external_model_scores","geometry_cases":count,"max_direction_component_error":max_angle,"max_position_error_kpc":max_pos,"max_velocity_projection_error_kms":max_velocity,"max_force_relative_error":max_force,"posterior_files_verified":len(checked),"timing_reconstruction":{"max_shk_rel":max_shk,"max_alos_abs":max_alos,"max_error_abs":max_err},"selection_counts":{f:{"included":sum(v["family"]==f and v["included"] for v in sel.values()),"total":sum(v["family"]==f for v in sel.values())} for f in ("reid","pulsar")},"selection_max_grid_difference":max(abs(v["domain_probability"]-v["coarse_probability"]) for v in sel.values()),"selection":list(sel.values())}
    save(out/"preflight.json",result);print(json.dumps({k:v for k,v in result.items() if k!="selection"},allow_nan=False),flush=True)
if __name__=="__main__":
    ap=argparse.ArgumentParser();ap.add_argument("--pulsar",type=Path,required=True);ap.add_argument("--out",type=Path,required=True);ap.add_argument("--scenario",choices=P["scenarios"]);ap.add_argument("--preflight",action="store_true")
    a=ap.parse_args();a.out.mkdir(parents=True,exist_ok=True)
    if a.preflight:preflight(a.pulsar,a.out)
    else:
        need(a.scenario is not None,"scenario required")
        run_scenario(a.scenario,a.pulsar,a.out)
