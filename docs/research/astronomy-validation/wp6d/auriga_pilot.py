"""Au6 published force grids + complete streaming AuriGaia HITS mock pilot."""
import argparse, hashlib, io, json, math, os, re, shutil, tarfile, tempfile, time
from pathlib import Path, PurePosixPath
import numpy as np
from scipy.interpolate import RegularGridInterpolator
from astropy.coordinates import ICRS, Galactic
import astropy.units as u
import h5py
import probe_sources as P
import fire_particle_pilot as F

READER=P.AURIGA+"RobTestRunEPS/ReadPotential_SetupGrid.c"
READER_SHA="aa3e7ffceb6b273dfb9929c1b67e0fcbb0349b75ba4a619d4a98e9b582b36587"
MOCK="https://dataweb.cosma.dur.ac.uk:8443/gaia-mocks/download?halo=H_Au06_L3_Ext&angle=30"
MAX_TAR=120*1024**3
MAX_MEMBER=4*1024**3
CHUNK=200000
GRID=F.GRID
AGES=(("primary_20_300Myr",.02,.3),("age_0_100Myr",0,.1),("age_0_500Myr",0,.5))
def need(ok,msg):
    if not ok:raise ValueError(msg)
def sha(b):return hashlib.sha256(b).hexdigest()
def save(out,result):
    path=out/"results.json"
    path.write_text(json.dumps(result,indent=2,allow_nan=False)+"\n")
    (out/"SHA256SUMS").write_text(sha(path.read_bytes())+"  results.json\n")
def load_grid(kind):
    shape=(160,160,160) if kind=="Cart" else (160,150,300)
    size=4+4*4*math.prod(shape)
    url=P.A6+"PotAcc3Grid"+kind+".b"
    raw,meta=P.get(url,size)
    need(len(raw)==size,"grid bytes")
    expect={"Cart":"bb7bca3195439c803bba5ea0e6b8fe3338b57d8b5daa46ff1517ad7fa5ec8036","Polar":"aceae46ed3cb6ffa43b8ace1cd2ae8ed8c30d5d27aaf5d8afda9fd6fd2a34a1a"}[kind]
    need(sha(raw[:4096])==expect,"prior grid prefix mismatch")
    need(int(np.frombuffer(raw[:4],dtype="<i4")[0])==math.prod(shape),"grid header count")
    a=np.frombuffer(raw,offset=4,dtype="<f4").reshape((4,)+shape)
    need(np.isfinite(a).all() and np.all(a[0]<0),"grid finite/negative potential")
    if kind=="Cart":
        x=(np.arange(160)+.5)*21/160-10.5
        # The z=0 plane is between two central cells.
        plane=(a[:,:,:,79].astype(float)+a[:,:,:,80].astype(float))/2
        funcs=[RegularGridInterpolator((x,x),v,bounds_error=True) for v in plane]
        def eval_at(r,phi):
            q=np.column_stack((r*np.cos(phi),r*np.sin(phi)))
            return np.array([f(q) for f in funcs])
    else:
        lr=np.linspace(np.log(10),np.log(300),160)
        phi=(np.arange(300)+.5)*2*np.pi/300
        # theta=pi/2 midway between the two central samples.
        plane=(a[:,:,74,:].astype(float)+a[:,:,75,:].astype(float))/2
        ext=np.concatenate((plane[:,:,-1:],plane,plane[:,:,:1]),axis=2)
        xp=np.r_[phi[-1]-2*np.pi,phi,phi[0]+2*np.pi]
        funcs=[RegularGridInterpolator((lr,xp),v,bounds_error=True) for v in ext]
        def eval_at(r,phi):
            q=np.column_stack((np.full(len(phi),np.log(r)),np.mod(phi,2*np.pi)))
            return np.array([f(q) for f in funcs])
    meta.update(shape=list(shape),prefix_sha256=expect,layout="potential,ax,ay,az float32; little-endian int32 count")
    return eval_at,meta
def evaluate(f,rs,n=300,h=None):
    ph=(np.arange(n)+.5)*2*np.pi/n;out=[]
    for r in rs:
        a=f(float(r),ph)
        ar=float(np.mean(a[1]*np.cos(ph)+a[2]*np.sin(ph)))/1000
        need(np.isfinite(ar) and ar<0,"non-inward reference force")
        speed=math.sqrt(-r*ar)
        row={"R_kpc":float(r),"mean_ar_kms2_per_kpc":ar,"vc_kms":speed,"mean_potential_kms2":float(a[0].mean())}
        if h:
            grad=float(np.mean(f(r+h,ph)[0]-f(r-h,ph)[0])/(2*h))
            need(grad>0 and np.isfinite(grad),"non-inward potential gradient")
            row.update(gradient_vc_kms=math.sqrt(r*grad),gradient_minus_force_kms=math.sqrt(r*grad)-speed,gradient_to_minus_force=grad/-ar)
        out.append(row)
    return out
def force_reference(result):
    reader,rm=P.get(READER,256*1024);need(sha(reader)==READER_SHA,"publisher reader changed")
    result["reader"]=rm
    cart,cm=load_grid("Cart");polar,pm=load_grid("Polar")
    result["grid_sources"]={"cart":cm,"polar":pm}
    ci=GRID[GRID<10.3];pi=GRID[GRID>=10.3]
    rows=evaluate(cart,ci)+evaluate(polar,pi)
    fine=evaluate(cart,ci,600)+evaluate(polar,pi,600)
    vc=np.array([v["vc_kms"] for v in rows])
    phi_error=float(np.max(np.abs(vc-[v["vc_kms"] for v in fine])))
    a=evaluate(cart,np.array([10,10.1,10.2,10.3,10.4]));b=evaluate(polar,np.array([10,10.1,10.2,10.3,10.4]))
    overlap=[{"R_kpc":x["R_kpc"],"cart_vc":x["vc_kms"],"polar_vc":y["vc_kms"],"delta":x["vc_kms"]-y["vc_kms"]} for x,y in zip(a,b)]
    grad=evaluate(cart,np.arange(6.5,9.6,.5),h=.2)+evaluate(polar,np.arange(10.5,17.6,.5),h=.2)
    d=np.array([x["gradient_minus_force_kms"] for x in grad])
    checks={"max_gradient_speed_delta":float(np.max(np.abs(d))),"rms_gradient_speed_delta":float(np.sqrt(np.mean(d*d))),"max_overlap_speed_delta":max(abs(x["delta"]) for x in overlap),"max_azimuth_resolution_speed_delta":phi_error}
    passed=checks["max_gradient_speed_delta"]<=15 and checks["rms_gradient_speed_delta"]<=5 and checks["max_overlap_speed_delta"]<=5 and phi_error<=.5
    result["force"]={"rows":rows,"overlap":overlap,"potential_gradient_checks":grad,"checks":checks,"passed":passed,"reference_contrast":F.contrast(GRID,vc),"interpretation":"radial acceleration interpreted as (km/s)^2/Mpc, tested against potential gradient"}
    print("AURIGA_FORCE",json.dumps({"checks":checks,"passed":passed,"contrast":result["force"]["reference_contrast"]}),flush=True)
    return vc,passed
class CountedStream:
    def __init__(self,response):
        self.response=response;self.n=0;self.digest=hashlib.sha256();self.deadline=time.monotonic()+6000
    def read(self,n=-1):
        need(n>=0 and n<=16*1024**2,"unbounded stream read")
        need(time.monotonic()<self.deadline,"mock stream time limit")
        raw=self.response.read(n);self.n+=len(raw);need(self.n<=MAX_TAR,"mock transfer budget exceeded");self.digest.update(raw);return raw
def val(attrs,keys):
    for k in keys:
        if k in attrs:
            v=np.asarray(attrs[k]);need(v.size==1,"header scalar: "+k);return v.item()
    raise ValueError("header missing: "+str(keys))
def params(f):
    a=f["Parameters"].attrs
    d={k:float(val(a,(k,))) for k in ("solarradius","solarheight","solarazimuth","usun","vsun","wsun","vlsr")}
    need(all(np.isfinite(list(d.values()))),"nonfinite solar parameters")
    need(abs(d["solarradius"]*1000-8)<1e-3 and abs(d["solarheight"]*1000-.02)<1e-3,"unexpected Sun position units")
    need(0<d["vlsr"]<500 and max(abs(d[k]) for k in ("usun","vsun","wsun"))<200,"unexpected solar velocity units")
    return d
def scalar_array(g,key,n):
    d=g[key];need(d.shape in ((n,),(n,1)),"scalar field shape: "+key);return d
def astrometry(hp,hv,p):
    hp=np.asarray(hp,float);hv=np.asarray(hv,float)
    need(hp.shape==hv.shape and hp.ndim==2 and hp.shape[1]==3,"astrometry shapes")
    valid=np.isfinite(hp).all(axis=1)&np.isfinite(hv).all(axis=1)&(hp[:,2]>0)&(abs(hp[:,1])<=np.pi/2+1e-7)
    a=np.full((len(hp),7),np.nan)
    if not np.any(valid):return a,valid
    h=hp[valid];v=hv[valid]
    c=ICRS(ra=h[:,0]*u.rad,dec=h[:,1]*u.rad,distance=(1/(1000*h[:,2]))*u.kpc,pm_ra_cosdec=v[:,0]*u.arcsec/u.yr,pm_dec=v[:,1]*u.arcsec/u.yr,radial_velocity=v[:,2]*u.km/u.s).transform_to(Galactic())
    xyz=c.cartesian.xyz.to_value(u.kpc).T;uvw=c.cartesian.differentials["s"].d_xyz.to_value(u.km/u.s).T
    x=p["solarradius"]*1000-xyz[:,0];y=xyz[:,1];z=p["solarheight"]*1000+xyz[:,2]
    vx=-(uvw[:,0]+p["usun"]);vy=uvw[:,1]+p["vsun"]+p["vlsr"];vz=uvw[:,2]+p["wsun"]
    r=np.hypot(x,y);phi=np.rad2deg(np.arctan2(y,x));nz=r>0
    vr=np.divide(x*vx+y*vy,r,out=np.full(len(r),np.nan),where=nz);vt=np.divide(x*vy-y*vx,r,out=np.full(len(r),np.nan),where=nz)
    a[valid]=np.column_stack((r,z,phi,np.rad2deg(c.l.rad),vr,vt,vz))
    valid &= np.isfinite(a).all(axis=1)
    return a,valid
def geom(a):
    return np.isfinite(a).all(axis=1)&(a[:,0]>=6)&(a[:,0]<18)&(abs(a[:,1])<=.5)&(abs(a[:,6])<=100)
def mock_fixtures():
    p={"solarradius":.008,"solarheight":.00002,"solarazimuth":30,"usun":0.,"vsun":0.,"wsun":0.,"vlsr":230.}
    # A stationary heliocentric object 1 kpc toward the centre should
    # appear at R=7 kpc and move in positive phi with the assumed Sun.
    c=Galactic(l=0*u.deg,b=0*u.deg,distance=1*u.kpc,pm_l_cosb=0*u.mas/u.yr,pm_b=0*u.mas/u.yr,radial_velocity=0*u.km/u.s).transform_to(ICRS())
    hp=np.array([[c.ra.rad,c.dec.rad,.001],[0,0,-.001]])
    hv=np.array([[0,0,0],[0,0,0]],float)
    a,v=astrometry(hp,hv,p)
    need(v.tolist()==[True,False] and abs(a[0,0]-7)<1e-7 and abs(a[0,5]-230)<1e-6 and abs(a[0,6])<1e-6,"mock coordinate fixture")
    need(geom(a).tolist()==[True,False],"mock geometry fixture")
    return {"galactic_fixture":True,"invalid_parallax_rejected":True,"geometry_fixture":True}
def process_member(path,index,common):
    with h5py.File(path,"r") as f:
        h=f["Header"].attrs
        n=int(val(h,("NumPartThisFile","NumStars_ThisFile","NumPart_ThisFile")))
        total=int(val(h,("NumPartTotal","NumStars_Total","NumPart_Total")))
        files=int(val(h,("NumFilesPerSnapshot",)))
        z=float(val(h,("Redshift",)))
        t=float(val(h,("Time","ExpansionFactor")))
        need(n>=0 and total>=n and files==96 and abs(z)<1e-5 and abs(t-1)<1e-5,"mock header/epoch/count")
        p=params(f)
        ident={"total":total,"files":files,"redshift":z,"expansion_factor":t,"solar":p}
        if common is not None:need(ident==common,"mock shard header/solar metadata differs")
        g=f["Stardata"]
        age=scalar_array(g,"Age",n)
        parent_name="ParticleID" if "ParticleID" in g else "ParticleIDs"
        parent=scalar_array(g,parent_name,n)
        need(parent.dtype.kind in "iu" and parent.dtype.itemsize<=8,"parent identity dtype")
        for key in ("HCoordinates","HVelocities"):need(g[key].shape==(n,3),"required vector field: "+key)
        obs_keys=("HCoordinatesObs","HVelocitiesObs","HCoordinateErrors","Gmagnitude","EffectiveTemperature")
        has_obs=all(k in g for k in obs_keys)
        if has_obs:
            need(all(g[k].shape==(n,3) for k in obs_keys[:3]),"observed vector fields")
            for key in obs_keys[3:]:scalar_array(g,key,n)
        schema={k:{"shape":list(g[k].shape),"dtype":str(g[k].dtype),"attrs":{x:P.scalar(v) for x,v in g[k].attrs.items()}} for k in ("Age",parent_name,"HCoordinates","HVelocities")+tuple(k for k in obs_keys if k in g)}
        aout=[];ageout=[];idsout=[];pairtruth=[];pairobs=[];pairids=[];pairage=[]
        count={"rows":n,"age_finite_nonnegative":0,"age_0_500":0,"invalid_true_astrometry_young":0,"truth_geometry_young":0,"obs_proxy_truth_rows":0,"obs_valid_both_geometry":0}
        for start in range(0,n,CHUNK):
            stop=min(start+CHUNK,n);sl=slice(start,stop);ag=np.asarray(age[sl],float).reshape(-1)
            valid_age=np.isfinite(ag)&(ag>=0);count["age_finite_nonnegative"]+=int(valid_age.sum())
            young=valid_age&(ag<=.5);count["age_0_500"]+=int(young.sum())
            if not young.any():continue
            hp=np.asarray(g["HCoordinates"][sl])[young];hv=np.asarray(g["HVelocities"][sl])[young]
            par=np.asarray(parent[sl]).reshape(-1)[young]
            need(par.dtype.kind=="u" or np.all(par>=0),"negative parent IDs")
            row=np.arange(start,stop,dtype=np.uint64)[young]
            ids=np.column_stack((np.full(len(row),index,np.uint64),row,par.astype(np.uint64)))
            ag=ag[young];arr,valid=astrometry(hp,hv,p)
            count["invalid_true_astrometry_young"]+=int((~valid).sum())
            selected=valid&geom(arr);count["truth_geometry_young"]+=int(selected.sum())
            if not selected.any():continue
            aout.append(arr[selected]);ageout.append(ag[selected]);idsout.append(ids[selected])
            if not has_obs:continue
            mag=np.asarray(g["Gmagnitude"][sl],float).reshape(-1)[young]
            teff=np.asarray(g["EffectiveTemperature"][sl],float).reshape(-1)[young]
            proxy=selected&(mag>4)&(mag<13)&(teff>3550)&(teff<6900)
            count["obs_proxy_truth_rows"]+=int(proxy.sum())
            if not proxy.any():continue
            op=np.asarray(g["HCoordinatesObs"][sl])[young][proxy]
            ov=np.asarray(g["HVelocitiesObs"][sl])[young][proxy]
            err=np.asarray(g["HCoordinateErrors"][sl])[young][proxy,2]
            oa,ok=astrometry(op,ov,p)
            paired=ok&geom(oa)&np.isfinite(err)&(err>=0)&(op[:,2]>0)&(err<=.1*op[:,2])
            count["obs_valid_both_geometry"]+=int(paired.sum())
            pairtruth.append(arr[proxy][paired]);pairobs.append(oa[paired]);pairids.append(ids[proxy][paired]);pairage.append(ag[proxy][paired])
        return ident,schema,count,has_obs,(aout,ageout,idsout,pairtruth,pairobs,pairids,pairage)
def combined(parts,shape,dtype=float):
    return np.concatenate(parts,axis=0) if parts else np.empty(shape,dtype=dtype)
def mock_catalogue(result,ref,out):
    P.host(MOCK);request=P.urllib.request.Request(MOCK,headers={"User-Agent":P.UA,"Accept-Encoding":"identity"})
    result["mock"]={"url":MOCK,"archive_limit_bytes":MAX_TAR,"shard_limit_bytes":MAX_MEMBER,"members":[]}
    seen=set();common=None;agg=[[] for _ in range(7)];schemas=[];obs_all=True
    with P.OPENER.open(request,timeout=60) as response:
        P.host(response.geturl());need(response.status==200,"mock HTTP status")
        cl=response.headers.get("Content-Length")
        if cl is not None:need(0<int(cl)<=MAX_TAR,"mock archive Content-Length exceeds budget")
        need((response.headers.get("Content-Encoding") or "identity")=="identity","unsupported HTTP content encoding")
        result["mock"].update(final_url=response.geturl(),content_length=cl,content_type=response.headers.get("Content-Type"),content_disposition=response.headers.get("Content-Disposition"),etag=response.headers.get("ETag"),last_modified=response.headers.get("Last-Modified"))
        stream=CountedStream(response)
        try:
            with tempfile.TemporaryDirectory(prefix="auriga-",dir=os.environ.get("RUNNER_TEMP")) as tmp:
                with tarfile.open(fileobj=stream,mode="r|*",bufsize=1024**2) as tar:
                    for m in tar:
                        if m.isdir():continue
                        name=PurePosixPath(m.name)
                        need(not name.is_absolute() and ".." not in name.parts and m.isfile(),"unexpected tar path/member type")
                        match=re.fullmatch(r"mock_030\.(\d+)\.hdf5",name.name)
                        need(match is not None,"unexpected tar member: "+m.name)
                        index=int(match[1]);need(0<=index<96 and index not in seen,"unexpected or duplicate mock shard index")
                        need(0<m.size<=MAX_MEMBER,"mock member size limit")
                        need(shutil.disk_usage(tmp).free>m.size+1024**3,"temporary disk budget")
                        path=Path(tmp)/"member.hdf5";digest=hashlib.sha256();written=0
                        with tar.extractfile(m) as source,path.open("wb") as target:
                            while True:
                                b=source.read(4*1024**2)
                                if not b:break
                                digest.update(b);target.write(b);written+=len(b)
                        need(written==m.size,"tar member truncated")
                        rec={"index":index,"member":m.name,"bytes":written,"sha256":digest.hexdigest(),"status":"downloaded"}
                        result["mock"]["members"].append(rec)
                        ident,schema,counts,has_obs,parts=process_member(path,index,common)
                        if common is None:common=ident;result["mock"]["header"]=common;result["mock"]["first_schema"]=schema
                        for dest,part in zip(agg,parts):dest.extend(part)
                        obs_all &= has_obs
                        rec.update(status="processed",counts=counts,has_observation_fields=has_obs)
                        seen.add(index);path.unlink()
                        print("AURIGA_SHARD",index,json.dumps(counts),flush=True)
                        save(out,result)
                # Account for any trailing archive bytes outside the end-of-tar marker.
                while stream.read(1024**2):pass
            need(seen==set(range(96)),"incomplete mock shard set")
            if cl is not None:need(stream.n==int(cl),"mock archive content length mismatch")
        finally:
            result["mock"].update(download_bytes=stream.n,stream_sha256=stream.digest.hexdigest(),processed_shards=len(seen))
    total=sum(x["counts"]["rows"] for x in result["mock"]["members"])
    need(common is not None and total==common["total"],"mock catalogue total count mismatch")
    result["mock"]["total_rows"]=total
    a,age,ids,pt,po,pi,pa=[combined(agg[i],sh,dtype) for i,(sh,dtype) in enumerate([((0,7),float),((0,),float),((0,3),np.uint64),((0,7),float),((0,7),float),((0,3),np.uint64),((0,),float)])]
    need(len(a)==len(age)==len(ids)>0 and np.unique(ids[:,:2],axis=0).shape[0]==len(ids),"mock row identity")
    need(0<float(np.median(a[:,5]))<500,"mock prograde orientation")
    result["mock"]["selected_young"]=len(a);result["mock"]["unique_young_parents"]=int(np.unique(ids[:,2]).size)
    cases={}
    for name,lo,hi in AGES:
        use=(age>=lo)&(age<=hi);x=a[use];j=ids[use]
        need(len(x)>0,"no stars in age selection")
        cases[name]={"n":len(x),"parent_count":int(np.unique(j[:,2]).size),"selected_row_sha256":F.key_stats(j)["canonical_sha256"],"groups":F.tracer_groups(x,j,ref)}
    result["tracer_cases"]=cases
    need(cases["primary_20_300Myr"]["groups"]["all_azimuth"]["contrast"] is not None,"primary mock contrast unsupported")
    use=(pa>=.02)&(pa<=.3)
    if obs_all and np.any(use):
        j=pi[use];truth=F.tracer_groups(pt[use],j,ref);observed=F.tracer_groups(po[use],j,ref)
        result["paired_observed"]={"status":"diagnostic_completed","n":len(j),"parent_count":int(np.unique(j[:,2]).size),"truth":truth,"observed":observed,"scope":"DR2 RV/positive parallax/10% precision proxy; both geometry selections, same rows"}
    else:result["paired_observed"]={"status":"not_supported","reason":"missing observed fields in at least one shard or empty paired sample"}
    for name,v in cases.items():
        print("AURIGA_TRACERS",name,json.dumps({"n":v["n"],"parent_count":v["parent_count"],"all":v["groups"]["all_azimuth"]["contrast"],"bias":v["groups"]["all_azimuth"]["contrast_bias"],"wedges":[v["groups"][str(o)+"/wedge"]["contrast"] for o in (0,90,180,270)]}),flush=True)
def main():
    parser=argparse.ArgumentParser();parser.add_argument("--out",type=Path,required=True);args=parser.parse_args()
    out=args.out;out.mkdir(parents=True,exist_ok=False)
    result={"status":"execution_error","source":"Au6 L3 HITS extinction angle 030","scientific_external_comparison_completed":False,"raw_catalogue_archived":False,"scope":"published Auriga force grid, complete mock catalogue; young mock stars, not Cepheid identification"}
    try:
        F.R.tests();result["fixture"]=mock_fixtures()
        ref,passed=force_reference(result);save(out,result)
        need(passed,"published force-grid consistency gate failed")
        mock_catalogue(result,ref,out)
        result.update(status="auriga_mock_pilot_completed",scientific_external_comparison_completed=True)
    except Exception as exc:
        result["error"]=type(exc).__name__+": "+str(exc)[:700]
        raise
    finally:
        save(out,result);print("AURIGA_STATUS",result["status"],flush=True)
if __name__=="__main__":main()
