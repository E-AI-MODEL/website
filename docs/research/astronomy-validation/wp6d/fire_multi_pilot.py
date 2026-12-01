"""Actual FIRE-2 external pilot: full raw snapshot, same-frame mass and tracer analysis."""
import argparse, hashlib, io, json, math, os, re, shutil, sys, tempfile, time, urllib.parse
from pathlib import Path
import numpy as np
from scipy.special import ellipk, ellipe
from astropy import units as u
from astropy.cosmology import FlatLambdaCDM
import h5py
import probe_sources as P
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/"wp5a"))
import reconstruct as R
BASE=None
MODEL=None
SOURCE_MANIFEST={
    "m12i_res7100":{"shards":4,"first_size":1922403918,"first_etag":'"5b2380bb-72958e4e"',"first_modified":"Fri, 15 Jun 2018 09:02:51 GMT","first_prefix_sha256":"b738564cd9b19405f36481a2a934f41bdd0952d624465cb3240a860ee98bc2ef"},
    "m12m_res7100":{"shards":8,"first_size":1872140500,"first_etag":'"5b23b9f7-6f9698d4"',"first_modified":"Fri, 15 Jun 2018 13:07:03 GMT","first_prefix_sha256":"5c046cd85682f3795089b4da23cbc8e13f626530c8678b18404dbc3368d23727"}
}
TARGETS=np.array([10.52,11.42,13.50,14.46])
GRID=np.linspace(6,18,121)
SHELLS=np.array([150.,300.,600.])
G=4.30091727003628e-6 # kpc (km/s)^2/Msun
MAX_SHARD=4*1024**3
MAX_TOTAL=32*1024**3 # transport-only budget for complete larger snapshots

CHUNK=200000
MIN_N=5
def need(ok,msg):
    if not ok: raise ValueError(msg)
def sha(b):return hashlib.sha256(b).hexdigest()
def save(path,obj):
    path.write_text(json.dumps(obj,indent=2,allow_nan=False)+"\n")
def local_header(f):
    a=f["Header"].attrs
    keys=("Time","Redshift","HubbleParam","Omega0","OmegaLambda","BoxSize","NumFilesPerSnapshot","NumPart_Total","NumPart_ThisFile","MassTable")
    d={k:P.scalar(a[k]) for k in keys}
    hi=np.asarray(a.get("NumPart_Total_HighWord",np.zeros(6)),dtype=np.uint64)
    d["total64"]=(np.asarray(a["NumPart_Total"],dtype=np.uint64)+(hi<<np.uint64(32))).tolist()
    d["cosmological"]=P.scalar(a.get("ComovingIntegrationOn",1))
    need(abs(d["Time"]-1)<1e-5 and abs(d["Redshift"])<1e-5 and .5<d["HubbleParam"]<.9,"snapshot epoch/units")
    need(abs(d["Omega0"]+d["OmegaLambda"]-1)<1e-4 and d["cosmological"]==1,"unsupported cosmology")
    need(len(d["total64"])==len(d["MassTable"])==len(d["NumPart_ThisFile"])==6,"particle dimensions")
    return d
def select_host(f,table,target=600):
    pos=f["host.position"];vel=f["host.velocity"];rot=f["host.rotation"]
    need(pos.shape==vel.shape and pos.shape[-1:]==(3,),"host position/velocity shapes")
    indexes={}
    for key in ("snapshot.index","snapshot.indices","snapshot_index"):
        if key in f:
            # HDF5 scalar fields must use [()], not [:].
            ix=np.asarray(f[key][()])
            need(ix.size>0 and ix.size<=len(table) and ix.dtype.kind in "iu","invalid snapshot index data")
            indexes[key]={"shape":list(ix.shape),"values":ix.reshape(-1).tolist()}
    n=pos.shape[0]
    # The FIRE host tracker may record a scalar reference snapshot even
    # when host coordinates are indexed over the entire simulation history.
    # Require explicit target/reference metadata; never guess a partial index.
    vectors=[np.asarray(x["values"]) for x in indexes.values() if len(x["values"])>1]
    scalars=[x["values"][0] for x in indexes.values() if len(x["values"])==1]
    need(all(x==target for x in scalars),"scalar reference snapshot does not match target")
    if vectors:
        need(all(np.array_equal(v,vectors[0]) for v in vectors),"conflicting explicit snapshot indices")
        ix=vectors[0];need(len(ix)==n and len(np.unique(ix))==n,"snapshot index shape/duplicates")
        hit=np.flatnonzero(ix==target);need(len(hit)==1,"target snapshot missing or ambiguous")
        row=int(hit[0]);route="explicit_vector"
    elif n==len(table)==601:
        need(int(table[target,0])==target,"snapshot time row mismatch")
        row=target;route="full_history_row_index"
    elif scalars and n==1:
        row=0;route="explicit_single_snapshot"
    else:
        raise ValueError("unverified host snapshot layout: "+str((pos.shape,vel.shape,rot.shape,indexes)))
    if pos.ndim==3 and pos.shape[1:]==(1,3) and rot.shape==(n,1,3,3):
        x=np.asarray(pos[row,0],float);v=np.asarray(vel[row,0],float);T=np.asarray(rot[row,0],float)
    elif pos.ndim==2 and pos.shape==(n,3) and rot.shape==(n,3,3):
        x=np.asarray(pos[row],float);v=np.asarray(vel[row],float);T=np.asarray(rot[row],float)
    elif scalars and route=="explicit_single_snapshot" and pos.shape==(1,3) and rot.shape==(1,3,3):
        x=np.asarray(pos[0],float);v=np.asarray(vel[0],float);T=np.asarray(rot[0],float)
    else:
        raise ValueError("unsupported single-host axes: "+str((pos.shape,vel.shape,rot.shape)))
    need(np.isfinite(x).all() and np.isfinite(v).all() and np.isfinite(T).all(),"invalid host coordinates")
    need(np.max(np.abs(T@T.T-np.eye(3)))<1e-4 and abs(abs(np.linalg.det(T))-1)<1e-4,"host rotation not orthonormal")
    det=float(np.linalg.det(T))
    if det<0:T[0]*=-1
    return x,v,T,{"row":row,"n_snapshots":n,"selection_route":route,"host_shapes":{"position":list(pos.shape),"velocity":list(vel.shape),"rotation":list(rot.shape)},"snapshot_index_fields":indexes,"original_determinant":det}
def host_tests():
    table=np.column_stack((np.arange(601),np.linspace(.01,1,601)))
    cases=0
    for ix,ns,axes,want in [(np.int32(600),601,True,600),(np.arange(601),601,True,600),(np.array([500,600]),2,False,1),(np.int32(600),1,False,0)]:
        with h5py.File("host-fixture.h5","w",driver="core",backing_store=False) as f:
            p=np.zeros((ns,3));p[:,0]=np.arange(ns)
            v=np.zeros_like(p);rot=np.broadcast_to(np.eye(3),(ns,3,3)).copy()
            f["host.position"]=p[:,None] if axes else p
            f["host.velocity"]=v[:,None] if axes else v
            f["host.rotation"]=rot[:,None] if axes else rot
            f["snapshot.index"]=ix
            x,_,T,e=select_host(f,table)
            need(e["row"]==want and x[0]==want and np.array_equal(T,np.eye(3)),"host fixture selection")
            cases+=1
    for ix in (np.int32(599),np.array([600,600])):
        with h5py.File("host-negative.h5","w",driver="core",backing_store=False) as f:
            f["host.position"]=np.zeros((2,1,3));f["host.velocity"]=np.zeros((2,1,3));f["host.rotation"]=np.broadcast_to(np.eye(3),(2,1,3,3));f["snapshot.index"]=ix
            try:select_host(f,table)
            except ValueError:cases+=1
            else:raise ValueError("invalid host fixture accepted")
    return {"valid_layouts":4,"invalid_layouts_rejected":2,"cases":cases}
def host_frame():
    raw,meta=P.get(BASE+"snapshot_times.txt",1024*1024)
    table=np.loadtxt(io.BytesIO(raw))
    need(table.ndim==2 and table.shape[0]>=601 and np.array_equal(table[:,0].astype(int),np.arange(len(table))),"snapshot-times index")
    need(int(table[600,0])==600,"snapshot 600 missing")
    url=BASE+"track/host_coordinates.hdf5"
    with P.RangeFile(url) as rf:
        with h5py.File(rf,"r",driver="fileobj") as f:
            names=list(f.keys())
            print("HOST_SCHEMA",json.dumps({k:{"shape":list(f[k].shape),"dtype":str(f[k].dtype)} for k in ("host.position","host.velocity","host.rotation","snapshot.index","snapshot.indices","snapshot_index") if k in f}),flush=True)
            x,v,T,selection=select_host(f,table)
            evidence={"url":url,"metadata":rf.info,"keys":names,**selection,"position_comoving_kpc":x.tolist(),"velocity_kms":v.tolist(),"rotation_rows":T.tolist(),"snapshot_times_sha256":meta["sha256"],"snapshot_times_row":table[600].tolist()}
        evidence.update(range_bytes=rf.bytes,range_requests=rf.requests)
    print("HOST_SELECTION",json.dumps({k:evidence[k] for k in ("row","n_snapshots","selection_route","host_shapes","snapshot_times_row")}),flush=True)
    return x,v,T,evidence
def shard_preflight(urls):
    records=[];total=np.zeros(6,np.uint64);nbytes=0;first=None
    for i,url in enumerate(urls):
        with P.RangeFile(url) as rf:
            with h5py.File(rf,"r",driver="fileobj") as f:
                h=local_header(f)
                if first is None:first=h
                need(h["NumFilesPerSnapshot"]==len(urls),"preflight file count")
                need(all(h[k]==first[k] for k in h if k!="NumPart_ThisFile"),"preflight shard header mismatch")
                for typ,n in enumerate(h["NumPart_ThisFile"]):
                    if not n:continue
                    group=f["PartType"+str(typ)]
                    need(group["Coordinates"].shape==(n,3),"preflight coordinate count")
                    if "Masses" in group:need(group["Masses"].shape==(n,),"preflight mass shape")
                    else:need(h["MassTable"][typ]>0,"preflight missing mass")
                    if typ==4:
                        need(group["Velocities"].shape==(n,3) and group["StellarFormationTime"].shape==(n,),"preflight stellar fields")
                        validate_id_fields(group,n)
                rec={"index":i,"url":url,"header":h,"size":rf.size,"etag":rf.info["etag"],"last_modified":rf.info["last_modified"],"metadata_bytes":rf.bytes,"range_requests":rf.requests,"prefix_sha256":rf.info["sha256"]}
                total+=np.asarray(h["NumPart_ThisFile"],np.uint64);nbytes+=rf.size
                need(rf.size<=MAX_SHARD and nbytes<=MAX_TOTAL,"preflight transfer budget")
                records.append(rec)
        print("SHARD_HEADER",i,json.dumps({"size":rec["size"],"counts":h["NumPart_ThisFile"],"epoch":h["Time"],"redshift":h["Redshift"],"metadata_bytes":rec["metadata_bytes"]}),flush=True)
    need(np.array_equal(total,np.asarray(first["total64"],np.uint64)),"preflight summed particle counts")
    source=SOURCE_MANIFEST[MODEL]
    need(len(records)==source["shards"],"source manifest shard count changed")
    need(records[0]["size"]==source["first_size"] and records[0]["etag"]==source["first_etag"] and records[0]["last_modified"]==source["first_modified"] and records[0]["prefix_sha256"]==source["first_prefix_sha256"],"previously probed first shard identity changed")
    return {"files":records,"total_counts":total.tolist(),"total_download_bytes":nbytes}
def download(url,path,prior=None):
    raw,meta=P.get(url,4096,(0,4095))
    size=meta["total_bytes"];need(size<=MAX_SHARD and size>4096,"shard byte limit")
    if prior:need(size==prior["size"] and meta["etag"]==prior["etag"] and meta["last_modified"]==prior["last_modified"],"preflight shard identity changed")
    need(shutil.disk_usage(path.parent).free>size+1024**3,"insufficient temporary disk")
    # Full shard is temporary. Verify status, length and identity before use.
    req=P.urllib.request.Request(url,headers={"User-Agent":P.UA,"Accept-Encoding":"identity"})
    for trial in range(2):
        try:
            dig=hashlib.sha256();n=0;deadline=time.monotonic()+720
            with P.OPENER.open(req,timeout=60) as res, path.open("wb") as out:
                need(res.status==200 and res.geturl()==meta["final_url"],"download response")
                need(res.headers.get("ETag")==meta["etag"] and res.headers.get("Last-Modified")==meta["last_modified"],"remote object identity changed")
                if res.headers.get("Content-Length"):need(int(res.headers["Content-Length"])==size,"download length differs")
                while True:
                    need(time.monotonic()<deadline,"download deadline")
                    block=res.read(4*1024**2)
                    if not block:break
                    n+=len(block);need(n<=size,"oversized download")
                    dig.update(block);out.write(block)
            need(n==size,"truncated shard")
            meta.update(download_sha256=dig.hexdigest(),download_bytes=n,attempt=trial+1)
            return meta
        except (OSError,TimeoutError) as exc:
            path.unlink(missing_ok=True)
            if trial:raise
            print("DOWNLOAD_RETRY",url,type(exc).__name__,flush=True)
    raise RuntimeError("unreachable")
def edges(step,nlog):
    return np.concatenate((np.linspace(0,30,round(30/step)+1),np.geomspace(30,600,nlog+1)[1:]))
class RingGrid:
    def __init__(self,step,nlog):
        self.edges=edges(step,nlog);self.n=len(self.edges)-1;self.size=self.n*self.n
        self.a=np.zeros((3,3,self.size),float)
        self.count=np.zeros(3,np.int64);self.mass=np.zeros(3)
    def add(self,r,z,s,m):
        ix=np.searchsorted(self.edges,r,side="right")-1;iy=np.searchsorted(self.edges,z,side="right")-1
        sh=np.searchsorted(SHELLS,s,side="left")
        need(np.all((ix>=0)&(ix<self.n)&(iy>=0)&(iy<self.n)&(sh<3)),"ring grid support")
        idx=ix*self.n+iy
        for k in range(3):
            use=sh==k
            if not np.any(use):continue
            ii=idx[use];mm=m[use]
            self.a[k,0]+=np.bincount(ii,weights=mm,minlength=self.size)
            self.a[k,1]+=np.bincount(ii,weights=mm*r[use],minlength=self.size)
            self.a[k,2]+=np.bincount(ii,weights=mm*z[use],minlength=self.size)
            self.count[k]+=int(use.sum());self.mass[k]+=float(mm.sum())
    def rings(self,cut):
        a=self.a[:cut].sum(axis=0);m=a[0];sel=m>0
        need(np.isclose(m.sum(),self.mass[:cut].sum(),rtol=1e-10),"ring mass conservation")
        return a[1,sel]/m[sel],a[2,sel]/m[sel],m[sel]
def ring_force(Rad,r,z,mass,e):
    A=(Rad+r)**2+z*z+e*e
    k=4*Rad*r/A
    need(np.all((k>=0)&(k<1)),"elliptic parameter")
    K=ellipk(k);E=ellipe(k)
    dK=np.empty_like(k);small=k<1e-5
    dK[small]=np.pi/8*(1+9*k[small]/8+75*k[small]**2/64)
    kk=k[~small];dK[~small]=(E[~small]/(1-kk)-K[~small])/(2*kk)
    dk=4*r/A-2*(Rad+r)*k/A
    return float((2*G/np.pi)*np.sum(mass*(dK*dk/np.sqrt(A)-K*(Rad+r)/A**1.5)))
def ring_potential(Rad,r,z,mass,e):
    A=(Rad+r)**2+z*z+e*e
    return float(-2*G/np.pi*np.sum(mass*ellipk(4*Rad*r/A)/np.sqrt(A)))
def preflight():
    r=np.array([0.,4.,8.,12.,30.]);z=np.array([0.,.2,0.,.6,2.]);m=np.full(5,1e9);e=.1
    R0=8.
    f=ring_force(R0,r,z,m,e)
    ph=np.linspace(0,2*np.pi,262144,endpoint=False);a=R0-r[:,None]*np.cos(ph)
    d2=R0**2+r[:,None]**2-2*R0*r[:,None]*np.cos(ph)+z[:,None]**2+e**2
    direct=float(-G*np.sum(m*np.mean(a/d2**1.5,axis=1)))
    h=1e-4;fd=-(ring_potential(R0+h,r,z,m,e)-ring_potential(R0-h,r,z,m,e))/(2*h)
    need(abs(f-direct)<1e-7*max(1,abs(direct)),"direct angular force check")
    need(abs(f-fd)<1e-5*max(1,abs(f)),"finite difference force check")
    grid=RingGrid(.05,16);rr=np.array([7.1,8.2,100.,200.,500.]);zz=np.zeros(5)
    grid.add(rr,zz,rr,m)
    need(grid.count.tolist()==[3,1,1] and np.isclose(grid.rings(3)[2].sum(),m.sum()),"shell membership/mass")
    return {"analytic_force":f,"direct_angular_force":direct,"finite_difference_force":fd,"shell_mass_check":True}
def curve(grid,cut,e):
    r,z,m=grid.rings(cut)
    a=np.array([ring_force(x,r,z,m,e) for x in GRID])
    need(np.isfinite(a).all() and np.all(a<0),"non-inward total radial force")
    return {"cutoff_kpc":float(SHELLS[cut-1]),"softening_kpc":e,"rings":len(m),"mass_Msun":float(m.sum()),"acceleration_kms2_per_kpc":a.tolist(),"vc_kms":np.sqrt(-GRID*a).tolist()}
def contrast(r,v):
    if len(r)<2:return None
    r=np.asarray(r);v=np.asarray(v)
    need(np.all(np.diff(r)>0),"radii not monotone")
    if TARGETS.min()<r[0] or TARGETS.max()>r[-1]:return None
    a=np.interp(TARGETS,r,v)
    return float(np.mean(a[2:])-np.mean(a[:2]))
def group_curve(a,ref):
    bins=[]
    for lo in range(6,18):
        x=a[(a[:,0]>=lo)&(a[:,0]<lo+1)]
        b={"edges":[lo,lo+1],"n":len(x)}
        if len(x)>=MIN_N:
            rad=float(x[:,0].mean());v=R.vc(rad,x[:,4],x[:,5],R.BASE)
            truth=float(np.interp(rad,GRID,ref))
            b.update(R=rad,vc=v,reference=truth,residual=v-truth,mean_vr=float(x[:,4].mean()),mean_vphi=float(x[:,5].mean()),mean_vz=float(x[:,6].mean()),rms_vr=float(np.sqrt(np.mean(x[:,4]**2))),rms_vphi=float(np.sqrt(np.mean(x[:,5]**2))))
        bins.append(b)
    good=[b for b in bins if "vc" in b]
    def ct(key):
        for t in TARGETS:
            if not any(x["edges"][1]==y["edges"][0] and x["R"]<=t<=y["R"] for x,y in zip(good,good[1:])):return None
        return contrast([b["R"] for b in good],[b[key] for b in good])
    c=ct("vc");r=ct("reference")
    return {"n":len(a),"bins":bins,"contrast":c,"reference_contrast_same_bin_interpolation":r,"contrast_bias":c-r if c is not None and r is not None else None,"rmse_kms":float(np.sqrt(np.mean([b["residual"]**2 for b in good]))) if good else None}
ID_FIELDS=("ParticleIDs","ParticleChildIDsNumber","ParticleIDGenerationNumber")
def validate_id_fields(group,n):
    for k in ID_FIELDS:
        need(k in group and group[k].shape==(n,) and group[k].dtype.kind in "iu" and group[k].dtype.itemsize<=8,"particle identity field missing or invalid: "+k)
def particle_keys(group,sl):
    values=[]
    for k in ID_FIELDS:
        a=np.asarray(group[k][sl])
        need(a.ndim==1 and a.dtype.kind in "iu" and (a.dtype.kind=="u" or np.all(a>=0)),"invalid particle ID values: "+k)
        values.append(a.astype(np.uint64))
    return np.column_stack(values)
def canonical_keys(keys):
    need(keys.ndim==2 and keys.shape[1]==3 and keys.dtype==np.uint64,"composite identity shape/type")
    return keys[np.lexsort((keys[:,2],keys[:,1],keys[:,0]))]
def key_stats(keys):
    q=canonical_keys(keys)
    n=len(q)
    base=int(np.unique(q[:,0]).size)
    pair=int(np.unique(q[:,:2],axis=0).shape[0])
    triple=int(np.unique(q,axis=0).shape[0])
    return {"fields":list(ID_FIELDS),"rows":n,"unique_base_ids":base,"unique_base_child_pairs":pair,"unique_full_triples":triple,"repeated_base_rows":n-base,"repeated_full_triple_rows":n-triple,"canonical_sha256":sha(q.astype("<u8").tobytes())}
def rank_keys(keys):
    # Deterministic ordering based on all identity fields, with exact
    # lexicographic tie-break rather than a potentially colliding hash alone.
    h=(keys[:,0]*np.uint64(11400714819323198485)) ^ (keys[:,1]*np.uint64(14029467366897019727)) ^ (keys[:,2]*np.uint64(1609587929392839161))
    return np.lexsort((keys[:,2],keys[:,1],keys[:,0],h))
def identity_tests():
    k=np.array([[2**60+1,0,0],[2**60+1,1,1],[2**60+1,1,2],[2**60+2,0,0]],dtype=np.uint64)
    a=key_stats(k);b=key_stats(k[::-1]);d=key_stats(np.concatenate((k,k[:1])))
    need(a["unique_base_ids"]==2 and a["unique_base_child_pairs"]==3 and a["unique_full_triples"]==4,"lineage key fixture")
    need(a["canonical_sha256"]==b["canonical_sha256"],"canonical membership hash order")
    need(d["repeated_full_triple_rows"]==1,"duplicate triple fixture")
    need(np.array_equal(k[rank_keys(k)],k[::-1][rank_keys(k[::-1])]),"deterministic lineage priority")
    with h5py.File("identity-fixture.h5","w",driver="core",backing_store=False) as f:
        for i,name in enumerate(ID_FIELDS):f[name]=k[:,i]
        validate_id_fields(f,len(k))
        need(np.array_equal(particle_keys(f,slice(None)),k),"HDF5 lineage field fixture")
        del f[ID_FIELDS[2]]
        try:validate_id_fields(f,len(k))
        except ValueError:pass
        else:raise ValueError("missing generation field accepted")
    return {"lineage_splits_distinguished":True,"duplicate_triple_detected":True,"canonical_order_invariant":True,"priority_order_invariant":True,"uint64_hdf5_roundtrip":True,"missing_field_rejected":True,"cases":6}

def tracer_groups(a,ids,ref):
    out={"all_azimuth":group_curve(a,ref)}
    # deterministic ID ordering, not a data-dependent fit
    for obs in (0,90,180,270):
        phi=(a[:,2]-obs+180)%360-180
        neg=(phi>=-30)&(phi<0);pos=(phi>=0)&(phi<=30)
        bal=np.zeros(len(a),bool)
        for lo in range(6,18):
            rb=(a[:,0]>=lo)&(a[:,0]<lo+1)
            i=np.flatnonzero(neg&rb);j=np.flatnonzero(pos&rb);n=min(len(i),len(j))
            # stable pseudorandom order from multiplicative uint64 hash, same IDs across cases
            bal[i[rank_keys(ids[i])[:n]]]=True;bal[j[rank_keys(ids[j])[:n]]]=True
        groups={"wedge":neg|pos,"negative":neg,"nonnegative":pos,"balanced_radial":bal}
        for k,mask in groups.items():out[str(obs)+"/"+k]=group_curve(a[mask],ref)
        x=out[str(obs)+"/negative"]["contrast"];y=out[str(obs)+"/nonnegative"]["contrast"]
        out[str(obs)+"/sector_difference"]=y-x if x is not None and y is not None else None
    return out
def main():
    global BASE,MODEL
    parser=argparse.ArgumentParser();parser.add_argument("--out",type=Path,required=True);parser.add_argument("--model",choices=tuple(SOURCE_MANIFEST),required=True);args=parser.parse_args()
    MODEL=args.model
    BASE=P.FIRE+MODEL+"/"
    out=args.out;out.mkdir(parents=True,exist_ok=False)
    result={"status":"execution_error","source":BASE,"model":MODEL,"source_manifest":SOURCE_MANIFEST[MODEL],"transport_budget_bytes":MAX_TOTAL,"scope":"same raw cosmological snapshot, independent axisymmetrized softened particle-force calculation; not exact simulation solver or Cepheid mock","raw_catalogue_archived":False,"published_force_model_checked":False,"shards":[]}
    try:
        R.tests();result["preflight"]=preflight();result["preflight"]["host_layout_tests"]=host_tests();result["preflight"]["identity_tests"]=identity_tests()
        center,bulk,T,host=host_frame();result["host"]=host
        listing=P.listing(BASE+"output/snapdir_600/")
        urls=[x for x in listing["links"] if re.search(r"/snapshot_600\.\d+\.hdf5$",x)]
        urls.sort(key=lambda x:int(re.search(r"\.(\d+)\.hdf5$",x).group(1)))
        need(len(urls)==SOURCE_MANIFEST[MODEL]["shards"] and [int(re.search(r"\.(\d+)\.hdf5$",x).group(1)) for x in urls]==list(range(len(urls))),"snapshot shard listing incomplete")
        result["listing"]={"sha256":listing["sha256"],"urls":urls}
        result["shard_preflight"]=shard_preflight(urls)
        save(out/"progress.json",result)
        fine=RingGrid(.025,256);coarse=RingGrid(.05,128)
        allcounts=np.zeros(6,np.uint64);masses=np.zeros((6,3));mass15=np.zeros(6)
        total_bytes=0;tracers=[];ids=[];ages=[];L=np.zeros(3);inner_count=0;header=None
        with tempfile.TemporaryDirectory(prefix="fire2-",dir=os.environ.get("RUNNER_TEMP")) as tmp:
            for i,url in enumerate(urls):
                path=Path(tmp)/"snapshot.hdf5"
                rec={"index":i,"url":url,"status":"started"};result["shards"].append(rec)
                meta=download(url,path,result["shard_preflight"]["files"][i])
                rec.update(meta);total_bytes+=meta["download_bytes"];need(total_bytes<=MAX_TOTAL,"total transfer budget")
                # First full acquisition for these targets: record complete SHA256 and verify the previously observed prefix.
                with path.open("rb") as prefix_file:
                    need(sha(prefix_file.read(65536))==result["shard_preflight"]["files"][i]["prefix_sha256"],"downloaded prefix differs from preflight")
                with h5py.File(path,"r") as f:
                    hh=local_header(f);rec["header"]=hh
                    need(hh==result["shard_preflight"]["files"][i]["header"],"downloaded header differs from preflight")
                    need(hh["NumFilesPerSnapshot"]==len(urls),"header shard count differs")
                    if header is None:
                        header=hh;result["header_reference"]=hh
                        cosmo=FlatLambdaCDM(H0=100*hh["HubbleParam"],Om0=hh["Omega0"],Tcmb0=0)
                        agrid=np.geomspace(1e-4,hh["Time"],20001)
                        # Analytic flat matter+Lambda time; Astropy endpoint cross-check.
                        ol=hh["OmegaLambda"];om=hh["Omega0"];H=(100*hh["HubbleParam"]*u.km/u.s/u.Mpc).to_value(1/u.Gyr)
                        need(ol>0 and om>0,"invalid flat cosmology")
                        cosmic=lambda a:2/(3*H*np.sqrt(ol))*np.arcsinh(np.sqrt(ol/om)*a**1.5)
                        now=cosmic(hh["Time"])
                        need(abs(now-cosmo.age(1/hh["Time"]-1).to_value(u.Gyr))<1e-6,"cosmology age check")
                    else:
                        need(all(hh[k]==header[k] for k in hh if k!="NumPart_ThisFile"),"shard header mismatch")
                    a=hh["Time"];h=hh["HubbleParam"];box=hh["BoxSize"]/h
                    need(box>1200,"box too small for truncation")
                    for typ,n in enumerate(hh["NumPart_ThisFile"]):
                        n=int(n)
                        if n==0:continue
                        grp=f["PartType"+str(typ)]
                        need(grp["Coordinates"].shape==(n,3),"coordinate count")
                        if "Masses" in grp:need(grp["Masses"].shape==(n,),"mass count")
                        else:need(hh["MassTable"][typ]>0,"missing masses")
                        if typ==4:
                            need(grp["Velocities"].shape==(n,3) and grp["StellarFormationTime"].shape==(n,),"star field count")
                            validate_id_fields(grp,n)
                        for start in range(0,n,CHUNK):
                            sl=slice(start,min(n,start+CHUNK))
                            x=np.asarray(grp["Coordinates"][sl],float)/h-center
                            x=(x+box/2)%box-box/2
                            x=x*a@T.T
                            mass=(np.asarray(grp["Masses"][sl],float) if "Masses" in grp else np.full(len(x),hh["MassTable"][typ]))*1e10/h
                            need(np.isfinite(x).all() and np.isfinite(mass).all() and np.all(mass>0),"nonfinite or nonpositive source masses")
                            dist=np.linalg.norm(x,axis=1);rad=np.hypot(x[:,0],x[:,1]);zz=np.abs(x[:,2]);m=dist<600
                            mass15[typ]+=float(mass[dist<15].sum())
                            for k,cut in enumerate(SHELLS):masses[typ,k]+=float(mass[dist<cut].sum())
                            fine.add(rad[m],zz[m],dist[m],mass[m]);coarse.add(rad[m],zz[m],dist[m],mass[m])
                            if typ==4:
                                v=(np.asarray(grp["Velocities"][sl],float)*np.sqrt(a)-bulk)@T.T
                                form=np.asarray(grp["StellarFormationTime"][sl],float)
                                pid=particle_keys(grp,sl)
                                need(np.isfinite(v).all() and np.isfinite(form).all() and np.all((form>0)&(form<=a+1e-5)),"invalid star age/velocity")
                                age=np.maximum(0,now-cosmic(form))
                                inner=(dist<10)&(age<1)
                                L+=np.sum(np.cross(x[inner],v[inner])*mass[inner,None],axis=0);inner_count+=int(inner.sum())
                                young=(age<=.5)&(rad>=6)&(rad<18)&(zz<=.5)&(np.abs(v[:,2]+.1*h*x[:,2])<=100)
                                q=x[young];w=v[young];r=rad[young]
                                vr=np.sum(q[:,:2]*w[:,:2],axis=1)/r
                                vt=(q[:,0]*w[:,1]-q[:,1]*w[:,0])/r
                                ph=np.rad2deg(np.arctan2(q[:,1],q[:,0]))
                                tracers.append(np.column_stack((r,q[:,2],ph,np.zeros(len(r)),vr,vt,w[:,2])))
                                ids.append(pid[young]);ages.append(age[young])
                            allcounts[typ]+=len(x)
                        print("PARTTYPE",i,typ,n,flush=True)
                path.unlink()
                rec["status"]="processed"
                print("SHARD_COMPLETE",i,meta["download_bytes"],meta["download_sha256"],flush=True)
                save(out/"progress.json",result)
        need(header is not None and np.array_equal(allcounts,np.asarray(header["total64"],np.uint64)),"snapshot global counts differ")
        need(np.isclose(fine.mass.sum(),masses[:,-1].sum(),rtol=1e-10) and np.array_equal(fine.count,coarse.count),"complete mass accounting")
        need(1e10<mass15[4]<3e11 and inner_count>100,"host stellar mass/inner sample sanity")
        alignment=abs(float(L[2]/np.linalg.norm(L)))
        need(alignment>=np.cos(np.deg2rad(15)),"published host rotation not aligned with young angular momentum")
        arr=np.concatenate(tracers);pid=np.concatenate(ids);age=np.concatenate(ages)
        need(len(arr)==len(pid)==len(age)>0,"young particle arrays missing or mismatched")
        identity=key_stats(pid);result["young_particle_identity"]=identity
        print("PARTICLE_IDENTITY",json.dumps(identity),flush=True)
        flipped=bool(L[2]<0)
        if flipped:arr[:,[1,2,5,6]]*=-1
        need(float(np.median(arr[:,5]))>0,"prograde orientation")
        result["population"]={"total_counts":allcounts.tolist(),"mass_by_type_and_cutoff_Msun":masses.tolist(),"mass_within_15kpc_Msun":mass15.tolist(),"shell_particle_counts":fine.count.tolist(),"shell_mass_Msun":fine.mass.tolist(),"young_inner_count":inner_count,"angular_momentum_alignment_abs_cos":alignment,"orientation_flipped_yz":flipped,"selected_young_particles":len(pid),"download_bytes":total_bytes}
        save(out/"progress.json",result)
        refs={"fine_600_e01":curve(fine,3,.1),"coarse_600_e01":curve(coarse,3,.1),"fine_300_e01":curve(fine,2,.1),"fine_150_e01":curve(fine,1,.1),"fine_600_e005":curve(fine,3,.05),"fine_600_e02":curve(fine,3,.2)}
        primary=np.array(refs["fine_600_e01"]["vc_kms"])
        comp={}
        for k,v in refs.items():
            vc=np.array(v["vc_kms"]);v["contrast"]=contrast(GRID,vc)
            comp[k]={"max_abs_speed_delta_kms":float(np.max(np.abs(vc-primary))),"contrast_delta_kms":float(v["contrast"]-refs["fine_600_e01"]["contrast"])}
        gate=comp["coarse_600_e01"]["max_abs_speed_delta_kms"]<=1 and comp["fine_300_e01"]["max_abs_speed_delta_kms"]<=1
        result["force"]={"radii_kpc":GRID.tolist(),"curves":refs,"sensitivity":comp,"resolution_cutoff_gate":gate,"tolerance_kms":1.}
        save(out/"progress.json",result)
        need(identity["repeated_full_triple_rows"]==0,"young particle composite identity not unique; force-only evidence retained")
        cases={}
        for name,lo,hi in (("primary_20_300Myr",.02,.3),("age_0_100Myr",0,.1),("age_0_500Myr",0,.5)):
            use=(age>=lo)&(age<=hi);x=arr[use].copy();j=pid[use]
            need(len(j)>0,"no stars in age selection")
            # physical relative velocities include Hubble flow; its effect is radial/vertical only
            x[:,4]+=.1*h*x[:,0];x[:,6]+=.1*h*x[:,1]
            cases[name]={"n":len(j),"selected_id_sha256":key_stats(j)["canonical_sha256"],"identity_fields":list(ID_FIELDS),"groups":tracer_groups(x,j,primary)}
            if name=="primary_20_300Myr":cases[name]["without_Hubble"]=tracer_groups(arr[use],j,primary)
        result["tracer_cases"]=cases
        need(cases["primary_20_300Myr"]["groups"]["all_azimuth"]["contrast"] is not None,"primary radial contrast unsupported")
        result["status"]="external_particle_force_pilot_completed" if gate else "external_particle_force_numerical_gate_failed"
        need(gate,"force reference resolution/cutoff gate failed; provisional results retained")
    except Exception as exc:
        if result["status"]!="external_particle_force_numerical_gate_failed":result["status"]="execution_error"
        result["error"]=type(exc).__name__+": "+str(exc)[:700]
        raise
    finally:
        save(out/"results.json",result)
        files=sorted(out.glob("*.json"))
        (out/"SHA256SUMS").write_text("".join(sha(f.read_bytes())+"  "+f.name+"\n" for f in files))
        print("WP6D_SCIENCE_STATUS",result["status"],flush=True)
        if "population" in result:print("POPULATION",json.dumps(result["population"]),flush=True)
        if "force" in result:print("FORCE",json.dumps({"reference_contrast":result["force"]["curves"]["fine_600_e01"]["contrast"],"sensitivity":result["force"]["sensitivity"]}),flush=True)
        for name,v in result.get("tracer_cases",{}).items():
            print("TRACERS",name,json.dumps({k:(x if not isinstance(x,dict) else {y:x[y] for y in ("n","contrast","reference_contrast_same_bin_interpolation","contrast_bias","rmse_kms")}) for k,x in v["groups"].items()}),flush=True)
if __name__=="__main__":main()
