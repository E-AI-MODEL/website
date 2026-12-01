"""WP6a deterministic controlled mock fields, not dynamical galaxy simulations."""
import argparse, json, math, sys, platform, hashlib
from pathlib import Path
import numpy as np
from astropy.coordinates import SkyCoord
from astropy import units as u
import astropy
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/"wp5a"))
import reconstruct as R
TARGETS=np.array([10.52,11.42,13.50,14.46])
RADII=np.arange(6.5,18,1.)
SETTINGS={**R.BASE,"mask":0.0}
TOL=.002
def need(ok,msg):
    if not ok: raise ValueError(msg)
def profile(r):
    return np.exp(-.5*(r-14)**2)-np.exp(-.5*(r-11)**2)
def truth(name,r):
    r=np.asarray(r,float)
    if name=="flat":return 230+0*r
    if name=="falling":return 240-1.5*(r-8)
    if name=="localized":return 230+5*profile(r)
    raise ValueError("unknown truth")

def make_mock(name,hot=False,stream=0.,asym=False):
    # Ring stars at specified positions, not drawn from Feng data.
    phase=[]; vr=[]; vp=[]; rad=[]; z=[]
    for r in RADII:
        sig=20*np.exp(-(r-8)/27.3) if hot else 0.
        sp=12. if hot else 0.
        term=1-r/4-2*r/27.3
        center=math.sqrt(float(truth(name,r))**2+term*sig**2-sp**2)
        for ph in (-25,-15,-5,5,15,25):
            for _ in range(2 if asym and ph>0 else 1):
                for a,b in ((1,1),(1,-1),(-1,1),(-1,-1)):
                    rad.append(r);phase.append(ph);z.append(.05)
                    vr.append(a*sig);vp.append(center+b*sp+stream*np.sign(ph)*profile(r))
    rad,phase,z,vr,vp=map(np.asarray,(rad,phase,z,vr,vp))
    ph=np.deg2rad(phase)
    # Independent inverse projection in Galactic coordinates. Cartesian
    # heliocentric axes: +U towards centre, +V in rotation, +W north.
    x=8.275-rad*np.cos(ph); y=rad*np.sin(ph); zz=z-.025
    d=np.sqrt(x*x+y*y+zz*zz)
    l=np.arctan2(y,x); b=np.arctan2(zz,np.hypot(x,y))
    vx=-(vr*np.cos(ph)-vp*np.sin(ph))-11.1
    vy=vr*np.sin(ph)+vp*np.cos(ph)-250.2
    vz=np.zeros(len(d))-7.9
    rv=vx*np.cos(l)*np.cos(b)+vy*np.sin(l)*np.cos(b)+vz*np.sin(b)
    vl=-vx*np.sin(l)+vy*np.cos(l)
    vb=-vx*np.cos(l)*np.sin(b)-vy*np.sin(l)*np.sin(b)+vz*np.cos(b)
    k=4.740470463533349
    gc=SkyCoord(l=l*u.rad,b=b*u.rad,distance=d*u.kpc,pm_l_cosb=(vl/(k*d))*u.mas/u.yr,pm_b=(vb/(k*d))*u.mas/u.yr,radial_velocity=rv*u.km/u.s,frame="galactic")
    ic=gc.icrs
    rows=[]
    for j in range(len(d)):
        # Deliberately encode known distances with fixed F period 10 days,
        # colour BP-RP=1, W=G-1.90, absolute W=-6.135.
        g=-6.135+5*np.log10(d[j])+10+1.90
        row={key:"" for key in R.FIELDS}
        row.update(source_id=str(1000000000000000000+j),type_best_classification="DCEP",mode_best_classification="FUNDAMENTAL",pf="10",int_average_g=str(g),int_average_bp=str(g+1),int_average_rp=str(g),ruwe="1",rv_nb_transits="10",ra=str(ic.ra.deg[j]),dec=str(ic.dec.deg[j]),pmra=str(ic.pm_ra_cosdec.to_value(u.mas/u.yr)[j]),pmdec=str(ic.pm_dec.to_value(u.mas/u.yr)[j]),radial_velocity=str(ic.radial_velocity.to_value(u.km/u.s)[j]))
        rows.append(row)
    expected=np.column_stack([rad,z,phase,np.mod(np.rad2deg(l),360),vr,vp,np.zeros(len(d))])
    return rows,expected,d

def get_contrast(bins,field):
    good=[b for b in bins if b["n"]>=5 and field in b]
    vals=[]
    for r in TARGETS:
        v=None
        for a,b in zip(good,good[1:]):
            if a["edges"][1]==b["edges"][0] and a["R"]<=r<=b["R"]:
                v=float(np.interp(r,[a["R"],b["R"]],[a[field],b[field]]));break
        vals.append(v)
    return float(np.mean(vals[2:])-np.mean(vals[:2])) if all(v is not None for v in vals) else None

def assess(rows,expected,d,name,settings):
    transformed=np.array([R.transform(row,R.distance(row,settings["mode"])*settings["distance_scale"],settings) for row in rows])
    good=(transformed[:,0]>6)&(np.abs(transformed[:,2])<=settings["wedge"])&(np.abs(transformed[:,1])<=.5)&(np.abs(transformed[:,6])<=100)
    selected=transformed[good]
    res=R.reconstruct(rows,settings)
    need(res["counts"]["after_vz"]==len(selected),"selection count does not reproduce")
    def describe(bins):
        for b in bins:
            if "R" in b:
                b["truth_vc"]=float(truth(name,b["R"])); b["residual"]=b["vc"]-b["truth_vc"]
        errs=[abs(b["residual"]) for b in bins if "residual" in b]
        return {"bins":bins,"contrast":get_contrast(bins,"vc"),"truth_interpolated_contrast":get_contrast(bins,"truth_vc"),"max_abs_bin_residual":max(errs) if errs else None}
    full=describe(res["bins"])
    sectors={}
    for tag,mask in [("negative",selected[:,2]<0),("nonnegative",selected[:,2]>=0)]:
        sectors[tag]={"n":int(mask.sum()),**describe(R.summarize_bins(selected[mask],settings)["bins"])}
    projection=None
    if settings["distance_scale"]==1:
        delta=transformed-expected
        delta[:,3]=(delta[:,3]+180)%360-180
        projection={"max_abs_position_kpc":float(np.max(np.abs(delta[:,:2]))),"max_abs_angle_deg":float(np.max(np.abs(delta[:,2:4]))),"max_abs_velocity_kms":float(np.max(np.abs(delta[:,4:]))),"max_distance_kpc":float(np.max(np.abs(np.array([R.distance(row,settings["mode"]) for row in rows])-d)))}
    return {"n_generated":len(rows),"counts":res["counts"],"settings":settings,"full":full,"sectors":sectors,"projection":projection,"analytic_contrast":float(np.mean(truth(name,TARGETS[2:]))-np.mean(truth(name,TARGETS[:2])))}

def main():
    parser=argparse.ArgumentParser();parser.add_argument("--out",type=Path,required=True);args=parser.parse_args()
    out=args.out;out.mkdir(parents=True,exist_ok=False)
    result={"status":"execution_error","scenarios":{},"checks":{},"scope":"deterministic kinematic mocks; not self-consistent dynamical simulations; no real source data or mass-model fit","versions":{"python":platform.python_version(),"numpy":np.__version__,"astropy":astropy.__version__}}
    try:
        R.tests()
        controls=[]
        for name in ("flat","falling","localized"):
            for hot in (False,True):
                label=name+("_hot" if hot else "_cold");rows,x,d=make_mock(name,hot)
                c=assess(rows,x,d,name,SETTINGS);result["scenarios"][label]=c;controls.append(label)
                need(c["counts"]["after_vz"]==len(rows) and all(b["n"]==24 for b in c["full"]["bins"]),"control sample/bins changed "+label)
                need(c["projection"]["max_abs_velocity_kms"]<TOL and c["projection"]["max_abs_position_kpc"]<1e-5,"independent projection control "+label)
                need(c["full"]["max_abs_bin_residual"]<TOL and abs(c["full"]["contrast"]-c["full"]["truth_interpolated_contrast"])<TOL,"known truth recovery "+label)
                need(all(s["max_abs_bin_residual"]<TOL for s in c["sectors"].values()),"sector truth recovery "+label)
        result["checks"]["known_truth_controls"]=controls
        for label,amplitude,asym in [("stream_plus_symmetric",8,False),("stream_minus_symmetric",-8,False),("stream_plus_asymmetric",8,True),("no_stream_asymmetric",0,True)]:
            rows,x,d=make_mock("flat",True,amplitude,asym)
            result["scenarios"][label]=assess(rows,x,d,"flat",SETTINGS)
        p=result["scenarios"]["stream_plus_symmetric"]["sectors"]
        m=result["scenarios"]["stream_minus_symmetric"]["sectors"]
        need(p["nonnegative"]["contrast"]>p["negative"]["contrast"] and m["nonnegative"]["contrast"]<m["negative"]["contrast"],"streaming sign reversal")
        result["checks"]["streaming_sign_reversal"]=True
        need(result["scenarios"]["no_stream_asymmetric"]["full"]["max_abs_bin_residual"]<TOL,"asymmetric sampling null control")
        result["checks"]["asymmetric_sampling_null"]=True
        rows,x,d=make_mock("flat",True)
        for label,settings in [("distance_minus_7pct",{**SETTINGS,"distance_scale":.93}),("distance_plus_7pct",{**SETTINGS,"distance_scale":1.07}),("Rd_3",{**SETTINGS,"rd":3.}),("Rd_5",{**SETTINGS,"rd":5.}),("Rsigma_8",{**SETTINGS,"rsigma":8.})]:
            result["scenarios"][label]=assess(rows,x,d,"flat",settings)
        need(get_contrast([{"n":5,"edges":[6,7],"R":6.5,"vc":230},{"n":5,"edges":[7,8],"R":7.5,"vc":230}],"vc") is None,"extrapolation accepted")
        result["checks"]["no_extrapolation"]=True
        result["status"]="controlled_mock_experiments_completed"
    except Exception as e:
        result.update(status="execution_error",error=type(e).__name__+": "+str(e)[:600])
        raise
    finally:
        path=out/"results.json";path.write_text(json.dumps(result,indent=2,allow_nan=False)+"\n")
        (out/"SHA256SUMS").write_text(hashlib.sha256(path.read_bytes()).hexdigest()+"  results.json\n")
        print("WP6A_STATUS",result["status"],flush=True)
        for k,v in result["scenarios"].items():
            print(k,json.dumps({"full":v["full"]["contrast"],"truth":v["full"]["truth_interpolated_contrast"],"negative":v["sectors"]["negative"]["contrast"],"positive":v["sectors"]["nonnegative"]["contrast"],"max_residual":v["full"]["max_abs_bin_residual"]}),flush=True)
if __name__=="__main__":main()
