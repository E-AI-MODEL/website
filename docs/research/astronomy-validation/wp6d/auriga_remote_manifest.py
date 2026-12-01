"""Index immutable public Au6 tar and test scientific HDF5 fields through ranges only."""
import argparse, hashlib, json, re, tarfile
from pathlib import Path, PurePosixPath
import h5py
import numpy as np
import auriga_transport_recovery as T
import auriga_pilot as A
import probe_sources as P

PIN={"archive_size":167388712960,"etag":"H_Au06_L3_Ext_Angle030.tar","last_modified":"Fri, 12 Oct 2018 21:50:47 GMT","prefix_sha256":"dd3e8fd3f89793c27f231efccfa75e9e2074cbed508d611902c716d0522a30d9"}
INDEX_BYTES=128*1024**2
SAMPLE_BYTES=512*1024**2
MAX_REQUESTS=4000
N_TEST=4096
MAX_TAR_PADDING=1024**2
def need(ok,msg):
    if not ok:raise ValueError(msg)
def sha(b):return hashlib.sha256(b).hexdigest()
def write(path,obj):
    path.write_text(json.dumps(obj,indent=2,allow_nan=False)+"\n")
def configure(block,budget):
    T.BLOCK=block;T.BUDGET=budget;T.REQUESTS=MAX_REQUESTS;T.DEADLINE=5400
def read_at(remote,offset,n):
    need(offset>=0 and n>=0 and offset+n<=remote.size,"range outside archive")
    remote.seek(offset);data=remote.read(n);need(len(data)==n,"short range read")
    return data
def classify(name):
    match=re.fullmatch(r"mock_(?:(bright|faint)_)?030\.(\d+)\.hdf5",PurePosixPath(name).name)
    if not match:return None,None
    return match[1] or "bright",int(match[2])
def index_tar(remote,entries):
    offset=0;names=set()
    while offset+1024<=remote.size:
        raw=read_at(remote,offset,512)
        if raw==b"\0"*512:
            need(read_at(remote,offset+512,512)==b"\0"*512,"single tar zero block")
            padding=remote.size-offset-1024
            need(0<=padding<=MAX_TAR_PADDING,"unexpected trailing tar length")
            if padding:need(read_at(remote,offset+1024,padding)==b"\0"*padding,"nonzero tar padding")
            return {"end_marker_offset":offset,"trailing_padding_bytes":padding}
        m=tarfile.TarInfo.frombuf(raw,"utf-8","strict")
        name=PurePosixPath(m.name)
        need(not name.is_absolute() and ".." not in name.parts and m.name not in names,"unsafe or repeated tar path")
        names.add(m.name)
        need(m.size>=0,"negative member size")
        start=offset+512;end=start+((m.size+511)//512)*512
        need(end<=remote.size,"tar member outside archive")
        family,i=classify(m.name) if m.isfile() else (None,None)
        row={"member":m.name,"header_offset":offset,"data_offset":start,"bytes":m.size,"next_header_offset":end,"header_sha256":sha(raw),"kind":"file" if m.isfile() else "directory" if m.isdir() else "unsupported","family":family,"family_index":i}
        entries.append(row)
        need(m.isfile() or (m.isdir() and m.size==0),"extended or unsupported tar member type")
        need(not m.issparse(),"sparse member unsupported")
        offset=end
        need(len(entries)<=4000,"member count limit")
        if len(entries)%25==0:print("MANIFEST_HEADERS",len(entries),"NEXT_OFFSET",offset,flush=True)
    raise ValueError("archive ended before two zero blocks")
def manifest_checks(entries):
    files=[r for r in entries if r["kind"]=="file"]
    unknown=[r["member"] for r in files if r["family"] is None]
    families={}
    for j,r in enumerate(files):
        r["manifest_file_id"]=j
        if r["family"] is not None:
            families.setdefault(r["family"],[]).append(r)
    for k,v in families.items():
        ids=sorted(x["family_index"] for x in v)
        need(len(ids)==len(set(ids)),"duplicate numeric index in family "+k)
    return files,unknown,families
def verify_member(remote,row):
    raw=read_at(remote,row["header_offset"],512)
    need(sha(raw)==row["header_sha256"],"member header changed")
    m=tarfile.TarInfo.frombuf(raw,"utf-8","strict")
    need(m.isfile() and m.name==row["member"] and m.size==row["bytes"],"member metadata changed")
def sample(remote,row):
    remote.cache.clear()
    verify_member(remote,row)
    before=remote.bytes;rb=remote.requests
    remote.member_digest=hashlib.sha256()
    out={"manifest_file_id":row["manifest_file_id"],"member":row["member"],"family":row["family"],"status":"started"}
    with T.Subfile(remote,row["data_offset"],row["bytes"]) as sub:
        out["schema"]=T.schema(sub)
        sub.seek(0)
        with h5py.File(sub,"r",driver="fileobj") as f:
            g=f["Stardata"]
            for k,v in out["schema"]["datasets"].items():
                d=g[k];v.update(storage_bytes=int(d.id.get_storage_size()),contiguous_data_offset=d.id.get_offset())
            keys=("Age","ParticleID","HCoordinates","HVelocities","HCoordinatesObs","HVelocitiesObs","HCoordinateErrors","Gmagnitude","EffectiveTemperature")
            n=int(g["Age"].shape[0]);test=min(n,N_TEST)
            out.update(rows_in_age_dataset=n,rows_tested=test,missing_fields=[k for k in keys if k not in g],field_samples={})
            for k in keys:
                if k not in g:continue
                d=g[k]
                need(d.ndim>=1 and d.shape[0]==n,"field row count differs: "+k)
                ar=np.asarray(d[:test])
                out["field_samples"][k]={"shape":list(ar.shape),"sha256":sha(ar.tobytes()),"finite_count":int(np.isfinite(ar).sum()),"element_count":int(ar.size)}
            try:
                age=np.asarray(g["Age"][:test],float).reshape(-1)
                young=np.isfinite(age)&(age>=0)&(age<=.5)
                out["young_rows_in_test"]=int(young.sum())
                params=A.params(f)
                coords=np.asarray(g["HCoordinates"][:test])[young]
                vels=np.asarray(g["HVelocities"][:test])[young]
                pos,valid=A.astrometry(coords,vels,params)
                out["coordinate_test"]={"status":"computed","valid_young":int(valid.sum()),"geometry_young":int((valid&A.geom(pos)).sum()),"solar_parameters":params}
            except (ValueError,KeyError,TypeError) as exc:
                out["coordinate_test"]={"status":"schema_blocker","error":type(exc).__name__+": "+str(exc)[:500]}
    out.update(status="fields_read",range_bytes=remote.bytes-before,range_requests=remote.requests-rb,range_transcript_sha256=remote.member_digest.hexdigest())
    return out
def main():
    parser=argparse.ArgumentParser();parser.add_argument("--out",type=Path,required=True);args=parser.parse_args()
    out=args.out;out.mkdir(parents=True,exist_ok=False)
    result={"status":"execution_error","scientific_external_comparison_completed":False,"raw_catalogue_archived":False,"full_archive_downloaded":False,"scope":"complete tar-header manifest and representative remote HDF5 field reads, not full stellar scan","samples":[]}
    manifest={"source":A.MOCK,"source_identity":PIN,"entries":[],"complete":False}
    try:
        # Force result retained unchanged, not recomputed.
        raw=T.ORIGINAL.read_bytes()
        need(hashlib.sha1(b"blob "+str(len(raw)).encode()+b"\0"+raw).hexdigest()==T.ORIGINAL_RESULT_BLOB,"force reference changed")
        prior=json.loads(raw);need(prior["force"]["passed"] and len(prior["force"]["rows"])==121,"original force gate")
        result["force_archive_blob"]=T.ORIGINAL_RESULT_BLOB
        result["force_reference_contrast"]=prior["force"]["reference_contrast"]
        result["fixtures"]=T.fixtures()
        m=T.probe(result)
        need(all(m.get(k)==v for k,v in PIN.items()),"archive identity differs from successful range probe")
        configure(16384,INDEX_BYTES)
        with T.RemoteTar(m) as remote:
            try:
                end=index_tar(remote,manifest["entries"])
                manifest.update(end,complete=True)
            finally:
                manifest.update(index_range_bytes=remote.bytes,index_range_requests=remote.requests,index_transcript_sha256=remote.transcript.hexdigest())
                write(out/"manifest.json",manifest)
        files,unknown,families=manifest_checks(manifest["entries"])
        manifest.update(file_count=len(files),unknown_files=unknown,families={k:{"count":len(v),"indices":sorted(x["family_index"] for x in v),"total_member_bytes":sum(x["bytes"] for x in v)} for k,v in sorted(families.items())})
        write(out/"manifest.json",manifest)
        result["manifest_sha256"]=sha((out/"manifest.json").read_bytes())
        result["file_count"]=len(files);result["families"]=manifest["families"];result["unknown_files"]=unknown
        print("AU6_COMPLETE_MANIFEST",json.dumps({"file_count":len(files),"families":manifest["families"],"unknown_files":unknown,"index_bytes":manifest["index_range_bytes"]}),flush=True)
        need("bright" in families and "faint" in families,"expected bright/faint family not found")
        need(not unknown,"unclassified files: manifest retained for inspection")
        configure(262144,SAMPLE_BYTES)
        with T.RemoteTar(m) as remote:
            try:
                for family,v in sorted(families.items()):
                    ordered=sorted(v,key=lambda x:x["family_index"])
                    chosen=[ordered[0]] if len(v)==1 else [ordered[0],ordered[-1]]
                    for row in chosen:
                        rec=sample(remote,row);result["samples"].append(rec)
                        print("AU6_FIELD_SAMPLE",json.dumps({"member":rec["member"],"rows":rec["rows_in_age_dataset"],"tested":rec["rows_tested"],"missing":rec["missing_fields"],"coordinate_test":rec["coordinate_test"],"bytes":rec["range_bytes"]}),flush=True)
                        write(out/"results.json",result)
            finally:result.update(sample_range_bytes=remote.bytes,sample_range_requests=remote.requests,sample_transcript_sha256=remote.transcript.hexdigest())
        result["status"]="manifest_and_remote_field_test_completed"
    except Exception as exc:
        result["error"]=type(exc).__name__+": "+str(exc)[:1000]
        raise
    finally:
        if not (out/"manifest.json").exists():write(out/"manifest.json",manifest)
        write(out/"results.json",result)
        (out/"SHA256SUMS").write_text("".join(sha(f.read_bytes())+"  "+f.name+"\n" for f in sorted(out.glob("*.json"))))
        print("AU6_REMOTE_STATUS",result["status"],flush=True)
if __name__=="__main__":main()
