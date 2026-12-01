"""Read all necessary source rows for a frozen Au6 checkpoint group.

No full mock HDF5 downloads. No raw fields or selected-row arrays committed.
"""
import argparse, hashlib, json, os, tempfile, time
from pathlib import Path
import h5py
import numpy as np
import auriga_pilot as A
import auriga_transport_recovery as T
import auriga_remote_manifest as M
import auriga_checkpoints as C
import probe_sources as P

HERE=Path(__file__).resolve().parent
MANIFEST=HERE/"au6-manifest-results/manifest.json"
CONTRACT=HERE/"AU6-SOURCE-CONTRACT.json"
GROUP_BUDGET=4*1024**3
GROUP_REQUESTS=5000
BLOCK=4*1024**2
CHUNK=A.CHUNK
MAX_SELECTED_BYTES=C.MAX_SELECTED_BYTES
COUNT_KEYS=("rows","age_finite_nonnegative","age_0_500","invalid_true_astrometry_young","truth_geometry_young","obs_proxy_truth_rows","obs_valid_both_geometry")

def need(ok,msg):
    if not ok:raise ValueError(msg)
def write(path,x):C.write(path,x)
def git_blob(path):
    raw=Path(path).read_bytes()
    return hashlib.sha1(b"blob "+str(len(raw)).encode()+b"\0"+raw).hexdigest()
def load_inputs():
    manifest=json.loads(MANIFEST.read_text())
    contract=json.loads(CONTRACT.read_text())
    need(C.sha_file(MANIFEST)==contract["manifest_sha256"],"manifest hash")
    need(git_blob(MANIFEST)==contract["manifest_blob"],"manifest Git blob")
    need(git_blob(HERE/"au6-manifest-results/results.json")==contract["manifest_result_blob"],"manifest evidence changed")
    need(git_blob(T.ORIGINAL)==contract["force_result_blob"],"force archive changed")
    need(contract["source_identity"]==M.PIN==manifest["source_identity"],"source identity")
    need(contract["version"]=="au6-source-contract-v1","source contract version")
    need(contract["families"]=={"bright":{"count":99,"total":117667825,"ChosenLim":16},"faint":{"count":178,"total":687039995,"ChosenLim":20}},"source family contract")
    files=C.manifest_files(manifest)
    need(len(files)==277 and len(contract["fields"])==9,"catalogue contract")
    codefiles=("auriga_batch_scan.py","auriga_checkpoints.py","auriga_remote_manifest.py","auriga_transport_recovery.py","auriga_pilot.py","fire_particle_pilot.py","probe_sources.py")
    hashes={k:C.sha_file(HERE/k) for k in codefiles}
    hashes["frozen_estimator"]=C.sha_file(HERE.parent/"wp5a/reconstruct.py")
    plan=C.plan_batches(manifest,C.sha_file(MANIFEST),C.sha_file(CONTRACT),C.sha_bytes(C.encoded(hashes)))
    need(len(plan["groups"])==contract["batch_count"]==35,"frozen plan count")
    largest=[min((r for r in files if r["family"]==k),key=lambda r:(-r["bytes"],r["manifest_file_id"]))["manifest_file_id"] for k in ("bright","faint")]
    chosen=sorted({g["group_id"] for g in plan["groups"] for i in largest if i in g["file_ids"]})
    need(chosen==contract["first_groups"]==[0,6],"first group rule")
    return manifest,contract,files,plan,hashes

def scalar_map(g):
    return {k:P.scalar(v) for k,v in g.attrs.items()}

def source_metadata(f,row,contract):
    h=scalar_map(f["Header"]);p=scalar_map(f["Parameters"])
    fam=row["family"];expected=contract["families"][fam]
    n=int(A.val(f["Header"].attrs,("NumPartThisFile",)))
    need(n==h["NumPartThisFile"] and n>=0,"invalid source row count")
    need(h["NumPartTotal"]==expected["total"] and h["NumFilesPerSnapshot"]==expected["count"],"source family count/total differs")
    need({k:v for k,v in h.items() if k not in ("NumPartThisFile","NumPartTotal","NumFilesPerSnapshot")}==contract["common_header"],"source header differs")
    need(p["ChosenLim"]==expected["ChosenLim"] and {k:v for k,v in p.items() if k!="ChosenLim"}==contract["common_parameters"],"source parameters differ")
    # Source x coordinate is signed negative in the heliocentric-axis frame
    # (publisher cartesian_plot.py). A.astrometry expects positive radius
    # in the reflected Sun-aligned frame, with centre in +heliocentric x.
    need(p["solarradius"]==-.008 and contract["normalized_solarradius_mpc"]==.008,"signed Sun position contract")
    solar={k:float(p[k]) for k in ("solarradius","solarheight","solarazimuth","usun","vsun","wsun","vlsr")}
    solar["solarradius"]=-solar["solarradius"]
    need(abs(solar["solarheight"]*1000-.02)<1e-8 and solar["solarazimuth"]==30 and 0<solar["vlsr"]<500,"source solar frame")
    g=f["Stardata"];fields={}
    for k,spec in contract["fields"].items():
        d=g[k]
        need(list(d.shape)==[n]+spec["tail_shape"] and str(d.dtype)==spec["dtype"] and P.scalar(d.attrs["Units"])==spec["units"],"field shape/type/units differ: "+k)
        fields[k]={"shape":list(d.shape),"dtype":str(d.dtype),"units":spec["units"],"storage_bytes":int(d.id.get_storage_size()),"chunks":list(d.chunks) if d.chunks else None,"compression":d.compression}
    frame={"header":contract["common_header"],"parameters":contract["common_parameters"],"normalized_solar":solar}
    return {"family":fam,"rows":n,"family_total":expected["total"],"family_files":expected["count"],"frame":frame},solar,fields

def process(f,row,contract):
    header,p,fields=source_metadata(f,row,contract)
    n=header["rows"];g=f["Stardata"];index=row["manifest_file_id"]
    count=dict.fromkeys(COUNT_KEYS,0);count["rows"]=n
    parts=[];derived=0
    # Read each age chunk exactly once. Only chunks with young stars need
    # additional source data. The selection below is the original pilot
    # process_member logic, not a new astronomical model.
    for start in range(0,n,CHUNK):
        stop=min(start+CHUNK,n);sl=slice(start,stop);ag=np.asarray(g["Age"][sl],float).reshape(-1)
        valid_age=np.isfinite(ag)&(ag>=0);count["age_finite_nonnegative"]+=int(valid_age.sum())
        young=valid_age&(ag<=.5);count["age_0_500"]+=int(young.sum())
        if not young.any():continue
        hp=np.asarray(g["HCoordinates"][sl])[young];hv=np.asarray(g["HVelocities"][sl])[young]
        par=np.asarray(g["ParticleID"][sl]).reshape(-1)[young]
        need(par.dtype==np.dtype("uint64"),"parent identity type changed")
        rows=np.arange(start,stop,dtype=np.uint64)[young]
        ids=np.column_stack((np.full(len(rows),index,np.uint64),rows,par))
        ag=ag[young];arr,valid=A.astrometry(hp,hv,p)
        count["invalid_true_astrometry_young"]+=int((~valid).sum())
        selected=valid&A.geom(arr);count["truth_geometry_young"]+=int(selected.sum())
        if not selected.any():continue
        x=C.empty();x["truth"]=arr[selected];x["age"]=ag[selected];x["ids"]=ids[selected]
        mag=np.asarray(g["Gmagnitude"][sl],float).reshape(-1)[young]
        teff=np.asarray(g["EffectiveTemperature"][sl],float).reshape(-1)[young]
        proxy=selected&(mag>4)&(mag<13)&(teff>3550)&(teff<6900)
        count["obs_proxy_truth_rows"]+=int(proxy.sum())
        if proxy.any():
            op=np.asarray(g["HCoordinatesObs"][sl])[young][proxy]
            ov=np.asarray(g["HVelocitiesObs"][sl])[young][proxy]
            err=np.asarray(g["HCoordinateErrors"][sl])[young][proxy,2]
            oa,ok=A.astrometry(op,ov,p)
            paired=ok&A.geom(oa)&np.isfinite(err)&(err>=0)&(op[:,2]>0)&(err<=.1*op[:,2])
            count["obs_valid_both_geometry"]+=int(paired.sum())
            x.update(paired_truth=arr[proxy][paired],paired_obs=oa[paired],paired_ids=ids[proxy][paired],paired_age=ag[proxy][paired])
        derived+=sum(v.nbytes for v in x.values())
        need(derived<=MAX_SELECTED_BYTES,"member selected arrays exceed memory budget")
        parts.append(x)
    return header,fields,count,C.concat(parts)

def equivalence_fixture(contract):
    # Compare exact selected arrays and accounting with the old science
    # reader using identical fixture fields and the two header conventions.
    rng=np.random.default_rng(20261201);n=2048
    # Astropy constructs physically meaningful heliocentric inputs in the
    # same conventions as the publisher's documented fields.
    from astropy.coordinates import Galactic,ICRS
    import astropy.units as u
    c=Galactic(l=rng.uniform(0,360,n)*u.deg,b=rng.uniform(-8,8,n)*u.deg,
               distance=rng.uniform(.1,2.0,n)*u.kpc,pm_l_cosb=rng.normal(0,1,n)*u.mas/u.yr,
               pm_b=rng.normal(0,1,n)*u.mas/u.yr,radial_velocity=rng.normal(0,15,n)*u.km/u.s).transform_to(ICRS())
    hp=np.column_stack((c.ra.rad,c.dec.rad,1/(1000*c.distance.to_value(u.kpc)))).astype("float32")
    hv=np.column_stack((c.pm_ra_cosdec.to_value(u.arcsec/u.yr),c.pm_dec.to_value(u.arcsec/u.yr),c.radial_velocity.to_value(u.km/u.s))).astype("float32")
    hp[1,2]=-1;hv[2,0]=np.nan
    fields={"Age":rng.uniform(0,.8,n).astype("float32"),"ParticleID":np.arange(n,dtype=np.uint64)%127,
            "HCoordinates":hp,"HVelocities":hv,"HCoordinatesObs":hp.copy(),"HVelocitiesObs":hv.copy(),
            "HCoordinateErrors":np.abs(hp)*.001,"Gmagnitude":np.full(n,10,np.float32),"EffectiveTemperature":np.full(n,5000,np.float32)}
    fields["HVelocitiesObs"][:,2]+=.1
    fields["Age"][1:3]=.1
    row={"family":"bright","manifest_file_id":13}
    with tempfile.TemporaryDirectory() as tmp:
        path=Path(tmp)/"source.h5";old=Path(tmp)/"old.h5"
        for target,legacy in ((path,False),(old,True)):
            with h5py.File(target,"w") as f:
                h=f.create_group("Header");p=f.create_group("Parameters");g=f.create_group("Stardata")
                h.attrs.update(contract["common_header"]);h.attrs["NumPartThisFile"]=n
                h.attrs["NumFilesPerSnapshot"]=96 if legacy else 99
                h.attrs["NumPartTotal"]=n if legacy else contract["families"]["bright"]["total"]
                p.attrs.update(contract["common_parameters"]);p.attrs["ChosenLim"]=16
                if legacy:p.attrs["solarradius"]=.008
                for k,v in fields.items():
                    d=g.create_dataset(k,data=v);d.attrs["Units"]=contract["fields"][k]["units"]
        with h5py.File(path,"r") as f:
            _,_,counts,selected=process(f,row,contract)
        _,_,old_counts,has_obs,old_parts=A.process_member(old,row["manifest_file_id"],None)
        legacy=dict(zip(C.KEYS,[A.combined(part,shape,dtype) for part,(shape,dtype) in zip(old_parts,[((0,7),float),((0,),float),((0,3),np.uint64),((0,7),float),((0,7),float),((0,3),np.uint64),((0,),float)])]))
        need(has_obs and old_counts==counts,"original/new source selection accounting differs")
        need(counts["truth_geometry_young"]>0 and counts["obs_valid_both_geometry"]>0,"empty equivalence fixture")
        need(all(np.array_equal(legacy[k],selected[k]) for k in C.KEYS),"original/new selected arrays differ")
        # Negative source contract fixture: signed radius must be source negative.
        with h5py.File(path,"r+") as f:
            f["Parameters"].attrs["solarradius"]=.008
            try:source_metadata(f,row,contract)
            except ValueError:pass
            else:raise ValueError("invalid signed radius accepted")
    return {"original_selection_and_accounting_exact":True,"positive_source_radius_rejected":True,"fixture_counts":counts}

def run_group(gid,contract,files,plan,out,artifact,result):
    group=plan["groups"][gid]
    need(group["group_id"]==gid,"group mismatch")
    result.update(group=group,plan_sha256=C.sha_bytes(C.encoded(plan)),members=[],scope="real complete source rows for one production group; not whole catalogue")
    meta=T.probe(result)
    need(all(meta.get(k)==v for k,v in M.PIN.items()),"archive identity changed")
    T.BLOCK=BLOCK;T.BUDGET=GROUP_BUDGET;T.REQUESTS=GROUP_REQUESTS;T.DEADLINE=5400
    arrays=[];derived=0;started=time.monotonic()
    with T.RemoteTar(meta) as remote:
        try:
            for i in group["file_ids"]:
                row=files[i]
                remote.cache.clear();remote.member_digest=hashlib.sha256()
                start_bytes=remote.bytes;start_requests=remote.requests;clock=time.monotonic()
                rec={"manifest_file_id":i,"member":row["member"],"family":row["family"],"source_member_bytes":row["bytes"],"status":"started"}
                result["members"].append(rec)
                M.verify_member(remote,row)
                with T.Subfile(remote,row["data_offset"],row["bytes"]) as sub:
                    with h5py.File(sub,"r",driver="fileobj") as f:
                        header,fields,counts,x=process(f,row,contract)
                derived+=sum(v.nbytes for v in x.values())
                need(derived<=MAX_SELECTED_BYTES,"group selected-array memory limit")
                rec.update(status="processed",header=header,fields=fields,counts=counts,has_observation_fields=True,
                           range_bytes=remote.bytes-start_bytes,range_requests=remote.requests-start_requests,
                           range_transcript_sha256=remote.member_digest.hexdigest(),seconds=time.monotonic()-clock)
                arrays.append(x)
                write(out/"progress.json",result)
                print("AU6_MEMBER_COMPLETE",json.dumps({k:rec[k] for k in ("manifest_file_id","family","counts","range_bytes","range_requests","seconds")}),flush=True)
            cp=C.checkpoint(artifact,plan,gid,files,result["members"],C.concat(arrays))
            # Immediately re-open the checkpoint with the same full contract.
            loaded,_=C.load_checkpoint(artifact,plan,files)
            need(loaded==cp,"checkpoint replay")
            result["checkpoint_audit"]=cp
            result["checkpoint_size_bytes"]=(artifact/"selected.npz").stat().st_size
            result["status"]="real_group_checkpoint_completed"
        finally:
            result.update(download_bytes=remote.bytes,range_requests=remote.requests,range_transcript_sha256=remote.transcript.hexdigest(),elapsed_seconds=time.monotonic()-started,processed_files=sum(r["status"]=="processed" for r in result["members"]))

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--group",type=int,required=True);parser.add_argument("--out",type=Path,required=True);parser.add_argument("--artifact",type=Path,required=True)
    args=parser.parse_args();args.out.mkdir(parents=True,exist_ok=False)
    result={"status":"execution_error","scientific_external_comparison_completed":False,"raw_catalogue_archived":False,"full_archive_downloaded":False,"group_id":args.group,"transfer_budget_bytes":GROUP_BUDGET}
    try:
        manifest,contract,files,plan,hashes=load_inputs()
        need(args.group in range(len(plan["groups"])),"group ID outside plan")
        write(args.out/"plan.json",plan)
        result["code_hashes"]=hashes
        result["fixtures"]=equivalence_fixture(contract)
        A.F.R.tests()
        run_group(args.group,contract,files,plan,args.out,args.artifact,result)
        print("AU6_REAL_GROUP",json.dumps({"group":args.group,"files":result["processed_files"],"download_bytes":result["download_bytes"],"requests":result["range_requests"],"checkpoint_bytes":result["checkpoint_size_bytes"],"stats":result["checkpoint_audit"]["array_stats"]}),flush=True)
    except Exception as exc:
        result["error"]=type(exc).__name__+": "+str(exc)[:1000]
        raise
    finally:
        write(args.out/"results.json",result)
        (args.out/"SHA256SUMS").write_text("".join(C.sha_file(f)+"  "+f.name+"\n" for f in sorted(args.out.glob("*.json"))))
        print("AU6_REAL_GROUP_STATUS",result["status"],flush=True)
if __name__=="__main__":main()
