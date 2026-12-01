"""Exact source-resident Au6 checkpoint partition and reassembly.

The real source adapter must establish header scope and units from actual
manifest samples. This module never discovers or guesses a source schema.
"""
import argparse, hashlib, json, tempfile
from pathlib import Path
import numpy as np
import auriga_pilot as A
import auriga_transport_recovery as T
import auriga_remote_manifest as M

VERSION="au6-checkpoint-v1"
MAX_MEMBERS=8
MAX_SOURCE_MEMBER_BYTES=8*1024**3
MAX_CHECKPOINT_BYTES=1024**3
MAX_SELECTED_BYTES=768*1024**2
KEYS=("truth","age","ids","paired_truth","paired_obs","paired_ids","paired_age")

def need(ok,msg):
    if not ok:raise ValueError(msg)
def encoded(x):
    return (json.dumps(x,sort_keys=True,separators=(",",":"),allow_nan=False)+"\n").encode()
def sha_bytes(b):return hashlib.sha256(b).hexdigest()
def sha_file(p):
    h=hashlib.sha256()
    with Path(p).open("rb") as f:
        for b in iter(lambda:f.read(1024**2),b""):h.update(b)
    return h.hexdigest()
def write(p,x):Path(p).write_bytes(encoded(x))

def manifest_files(manifest):
    need(manifest.get("complete") is True,"incomplete manifest")
    need(manifest.get("source_identity")==M.PIN and manifest.get("source")==A.MOCK,"source identity mismatch")
    need(not manifest.get("unknown_files"),"unclassified manifest files")
    entries=manifest["entries"]
    files=[r for r in entries if r["kind"]=="file"]
    need(len(files)>0 and len(files)==manifest["file_count"],"manifest count")
    need([r["manifest_file_id"] for r in files]==list(range(len(files))),"manifest IDs not canonical")
    need(len(set(r["member"] for r in files))==len(files),"duplicate member path")
    fam={}
    offset=0
    for r in entries:
        need(r["header_offset"]==offset and r["data_offset"]==offset+512,"manifest offset continuity")
        need(r["bytes"]>=0 and r["next_header_offset"]==offset+512+((r["bytes"]+511)//512)*512,"manifest member boundary")
        need(r["kind"] in ("file","directory"),"manifest member kind")
        offset=r["next_header_offset"]
    need(offset==manifest["end_marker_offset"],"manifest end marker")
    need(offset+1024+manifest["trailing_padding_bytes"]==M.PIN["archive_size"],"manifest archive size")
    for r in files:
        need(r["family"] in ("bright","faint") and isinstance(r["family_index"],int),"manifest family")
        need(0<r["bytes"]<=MAX_SOURCE_MEMBER_BYTES,"member exceeds scheduling limit")
        fam.setdefault(r["family"],[]).append(r)
    need(set(fam)=={"bright","faint"},"both families required")
    for k,v in fam.items():
        indices=sorted(r["family_index"] for r in v)
        need(len(indices)==len(set(indices)),"duplicate family index")
        expected=manifest["families"][k]
        need(indices==expected["indices"] and len(v)==expected["count"] and sum(r["bytes"] for r in v)==expected["total_member_bytes"],"manifest family coverage")
    return files

def plan_batches(manifest,manifest_sha,contract_sha,code_sha,max_members=MAX_MEMBERS):
    need(1<=max_members<=MAX_MEMBERS,"partition size")
    for h in (manifest_sha,contract_sha,code_sha):
        need(isinstance(h,str) and len(h)==64 and all(c in "0123456789abcdef" for c in h),"invalid provenance hash")
    files=manifest_files(manifest)
    groups=[];ids=[];size=0
    for r in files:
        if ids and (len(ids)>=max_members or size+r["bytes"]>MAX_SOURCE_MEMBER_BYTES):
            groups.append({"group_id":len(groups),"file_ids":ids,"source_member_bytes":size});ids=[];size=0
        ids.append(r["manifest_file_id"]);size+=r["bytes"]
    if ids:groups.append({"group_id":len(groups),"file_ids":ids,"source_member_bytes":size})
    need([i for g in groups for i in g["file_ids"]]==list(range(len(files))),"partition coverage")
    return {"version":VERSION,"manifest_sha256":manifest_sha,"contract_sha256":contract_sha,"code_sha256":code_sha,"source_identity":manifest["source_identity"],"file_count":len(files),"groups":groups}

def empty():
    return dict(zip(KEYS,[np.empty((0,7),float),np.empty(0,float),np.empty((0,3),np.uint64),np.empty((0,7),float),np.empty((0,7),float),np.empty((0,3),np.uint64),np.empty(0,float)]))
def concat(parts):
    return {k:np.concatenate([p[k] for p in parts],axis=0) if parts else empty()[k] for k in KEYS}
def row_keys(ids):
    out=np.empty(len(ids),dtype=[("file","<u8"),("row","<u8")])
    out["file"]=ids[:,0];out["row"]=ids[:,1]
    return out
def validate_arrays(x,records):
    need(set(x)==set(KEYS),"checkpoint keys")
    a,age,ids,pt,po,pi,pa=[x[k] for k in KEYS]
    n=len(age);m=len(pa)
    for k,v,shape,dtype in (("truth",a,(n,7),np.float64),("age",age,(n,),np.float64),("ids",ids,(n,3),np.uint64),("paired_truth",pt,(m,7),np.float64),("paired_obs",po,(m,7),np.float64),("paired_ids",pi,(m,3),np.uint64),("paired_age",pa,(m,),np.float64)):
        need(v.shape==shape and v.dtype==np.dtype(dtype),"checkpoint shape/type "+k)
        if dtype==np.float64:need(np.isfinite(v).all(),"nonfinite checkpoint "+k)
    need(sum(v.nbytes for v in x.values())<=MAX_SELECTED_BYTES,"derived arrays exceed checkpoint memory bound")
    need(np.all((age>=0)&(age<=.5)) and np.all((pa>=0)&(pa<=.5)),"age selection changed")
    need(A.geom(a).all() and A.geom(pt).all() and A.geom(po).all(),"geometry selection changed")
    keys=row_keys(ids);pkeys=row_keys(pi)
    need(len(np.unique(keys))==n,"duplicate selected source row")
    need(len(np.unique(pkeys))==m,"duplicate paired source row")
    order=np.argsort(keys);sorted_keys=keys[order]
    hit=np.searchsorted(sorted_keys,pkeys)
    need(np.all(hit<n),"paired source row absent")
    if m:
        idx=order[hit]
        need(np.array_equal(ids[idx],pi) and np.array_equal(a[idx],pt) and np.array_equal(age[idx],pa),"paired truth rows/ages not identical")
    counts={r["manifest_file_id"]:r["counts"] for r in records}
    need(len(counts)==len(records),"duplicate checkpoint member")
    need(all(int(i) in counts for i in np.unique(ids[:,0])) and all(int(i) in counts for i in np.unique(pi[:,0])),"selected row outside group")
    for i,c in counts.items():
        use=ids[:,0]==i;pair=pi[:,0]==i
        need(np.all(ids[use,1]<c["rows"]) and np.all(pi[pair,1]<c["rows"]),"source row out of bounds")
        need(int(use.sum())==c["truth_geometry_young"] and int(pair.sum())==c["obs_valid_both_geometry"],"checkpoint selected counts differ")
        need(0<=c["obs_valid_both_geometry"]<=c["obs_proxy_truth_rows"]<=c["truth_geometry_young"]<=c["age_0_500"]<=c["age_finite_nonnegative"]<=c["rows"],"selection accounting")
        need(0<=c["invalid_true_astrometry_young"]<=c["age_0_500"] and c["truth_geometry_young"]+c["invalid_true_astrometry_young"]<=c["age_0_500"],"invalid astrometry accounting")
    return {"selected_rows":n,"paired_rows":m,"derived_bytes":sum(v.nbytes for v in x.values()),"selected_identity_sha256":A.F.key_stats(ids)["canonical_sha256"],"paired_identity_sha256":A.F.key_stats(pi)["canonical_sha256"]}

def record_checks(records,group,files):
    need([r["manifest_file_id"] for r in records]==group["file_ids"],"checkpoint file coverage/order")
    for r in records:
        source=files[r["manifest_file_id"]]
        need(r["member"]==source["member"] and r["family"]==source["family"],"member identity mismatch")
        need(r["status"]=="processed","unfinished member")
        h=r["header"]
        need(h["family"]==r["family"] and h["rows"]==r["counts"]["rows"],"normalized source metadata mismatch")
        need(h["family_total"]>=h["rows"]>=0 and h["family_files"]>0,"invalid source count contract")
        need(isinstance(h["frame"],dict) and h["frame"],"missing verified frame")
        need(isinstance(r["range_transcript_sha256"],str) and len(r["range_transcript_sha256"])==64,"missing source range evidence")
        need(isinstance(r["has_observation_fields"],bool),"observation support missing")
        need(r["has_observation_fields"] or r["counts"]["obs_valid_both_geometry"]==0,"paired rows without observation support")

def checkpoint(directory,plan,group_id,files,records,arrays):
    directory=Path(directory);directory.mkdir(parents=True,exist_ok=False)
    group=plan["groups"][group_id];need(group["group_id"]==group_id,"group identity")
    record_checks(records,group,files)
    stats=validate_arrays(arrays,records)
    np.savez_compressed(directory/"selected.npz",**arrays)
    need((directory/"selected.npz").stat().st_size<=MAX_CHECKPOINT_BYTES,"checkpoint disk bound")
    meta={"version":VERSION,"group_id":group_id,"plan_sha256":sha_bytes(encoded(plan)),"manifest_sha256":plan["manifest_sha256"],"contract_sha256":plan["contract_sha256"],"code_sha256":plan["code_sha256"],"members":records,"array_stats":stats,"npz_sha256":sha_file(directory/"selected.npz")}
    write(directory/"audit.json",meta)
    return meta

def load_checkpoint(directory,plan,files):
    directory=Path(directory)
    meta=json.loads((directory/"audit.json").read_text())
    need(meta["version"]==VERSION and meta["plan_sha256"]==sha_bytes(encoded(plan)),"checkpoint plan mismatch")
    need(all(meta[k]==plan[k] for k in ("manifest_sha256","contract_sha256","code_sha256")),"checkpoint provenance mismatch")
    gid=meta["group_id"];need(isinstance(gid,int) and 0<=gid<len(plan["groups"]),"group ID invalid")
    record_checks(meta["members"],plan["groups"][gid],files)
    p=directory/"selected.npz"
    need(p.stat().st_size<=MAX_CHECKPOINT_BYTES and sha_file(p)==meta["npz_sha256"],"checkpoint bytes/hash mismatch")
    with np.load(p,allow_pickle=False) as archive:
        need(set(archive.files)==set(KEYS),"checkpoint archive keys")
        arrays={k:archive[k] for k in KEYS}
    need(validate_arrays(arrays,meta["members"])==meta["array_stats"],"checkpoint audit mismatch")
    return meta,arrays

def merge(plan,manifest,checkpoints,ref):
    files=manifest_files(manifest)
    # The caller binds the exact plan hash; ensure independently that all IDs
    # are covered once even if the scheduling member bound differs.
    need(plan["version"]==VERSION and plan["source_identity"]==manifest["source_identity"] and plan["file_count"]==len(files),"plan source mismatch")
    need([g["group_id"] for g in plan["groups"]]==list(range(len(plan["groups"]))),"group IDs not canonical")
    need([i for g in plan["groups"] for i in g["file_ids"]]==list(range(len(files))),"plan coverage")
    need(all(0<len(g["file_ids"])<=MAX_MEMBERS and g["source_member_bytes"]==sum(files[i]["bytes"] for i in g["file_ids"])<=MAX_SOURCE_MEMBER_BYTES for g in plan["groups"]),"plan scheduling bounds")
    groups={}
    for path in checkpoints:
        meta,arrays=load_checkpoint(path,plan,files);gid=meta["group_id"]
        need(gid not in groups,"duplicate checkpoint group")
        groups[gid]=(meta,arrays)
    need(set(groups)==set(range(len(plan["groups"]))),"missing checkpoint group")
    members=[r for i in range(len(groups)) for r in groups[i][0]["members"]]
    need([r["manifest_file_id"] for r in members]==list(range(len(files))),"final member coverage")
    headers={};frame=None
    for r in members:
        h=r["header"];k=r["family"]
        signature=(h["family_total"],h["family_files"])
        if k not in headers:headers[k]={"signature":signature,"rows":0,"files":0}
        need(headers[k]["signature"]==signature,"conflicting family header totals")
        headers[k]["rows"]+=h["rows"];headers[k]["files"]+=1
        if frame is None:frame=h["frame"]
        need(h["frame"]==frame,"inconsistent verified epoch/frame")
    for k,v in headers.items():
        need((v["rows"],v["files"])==v["signature"],"family header total/count mismatch")
    need(sum(g[0]["array_stats"]["derived_bytes"] for g in groups.values())<=MAX_SELECTED_BYTES,"merged derived sample memory budget")
    arrays=concat([groups[i][1] for i in range(len(groups))])
    stats=validate_arrays(arrays,members)
    # Reuse the original exact full-array estimator and rank selection.
    result={"scope":"checkpoint reassembly; scientific status depends on source contract","mock":{"members":members,"family_accounting":headers},"checkpoint_stats":stats,"checkpoint_plan_sha256":sha_bytes(encoded(plan)),"checkpoint_hashes":[groups[i][0]["npz_sha256"] for i in range(len(groups))]}
    T.finish(result,np.asarray(ref,float),[[arrays[k]] for k in KEYS],{"total":sum(v["rows"] for v in headers.values())},all(r["has_observation_fields"] for r in members))
    return result

def fixture():
    # Synthetic archive geometry covers the exact pinned archive length for
    # planner tests; none of these fictitious offsets is used for network IO.
    entries=[];offset=0
    # Construct a small isolated fixture pin and restore it afterwards.
    original=M.PIN
    M.PIN={**original,"archive_size":sum([1024,2048,3072,4096,5120])+5*512+1024}
    try:
        for i,size in enumerate([1024,2048,3072,4096,5120]):
            family="bright" if i<2 else "faint";index=i if i<2 else i-2
            name="mock_"+("" if family=="bright" else "faint_")+"030.%d.hdf5"%index
            entries.append({"kind":"file","member":name,"family":family,"family_index":index,"manifest_file_id":i,"bytes":size,"header_offset":offset,"data_offset":offset+512,"next_header_offset":offset+512+size})
            offset+=512+size
        manifest={"complete":True,"source":A.MOCK,"source_identity":M.PIN,"unknown_files":[],"entries":entries,"file_count":len(entries),"end_marker_offset":offset,"trailing_padding_bytes":0,"families":{k:{"count":sum(r["family"]==k for r in entries),"indices":[r["family_index"] for r in entries if r["family"]==k],"total_member_bytes":sum(r["bytes"] for r in entries if r["family"]==k)} for k in ("bright","faint")}}
        ref=220+np.sin(A.GRID/3)
        records=[];parts=[]
        for i,r in enumerate(entries):
            rad=np.repeat(np.arange(6.5,18,.999999),96)
            phi=np.tile(np.linspace(-179,179,96),len(rad)//96)
            age=np.tile(np.array([.05,.15,.4,.25]),len(rad)//4)
            a=np.column_stack((rad,np.zeros(len(rad)),phi,np.zeros(len(rad)),np.sin(phi/20)*15+i,220+np.cos(phi/30)*10+i,np.zeros(len(rad))))
            ids=np.column_stack((np.full(len(rad),i,np.uint64),np.arange(len(rad),dtype=np.uint64),np.arange(len(rad),dtype=np.uint64)%17))
            choose=(np.arange(len(rad))%3)==0
            pt=a[choose].copy();po=pt.copy();po[:,5]+=.25
            x=dict(zip(KEYS,(a,age,ids,pt,po,ids[choose],age[choose])))
            count={"rows":len(a),"age_finite_nonnegative":len(a),"age_0_500":len(a),"invalid_true_astrometry_young":0,"truth_geometry_young":len(a),"obs_proxy_truth_rows":int(choose.sum()),"obs_valid_both_geometry":int(choose.sum())}
            records.append({"manifest_file_id":i,"member":r["member"],"family":r["family"],"status":"processed","header":{"family":r["family"],"rows":len(a),"family_total":len(a)*(2 if i<2 else 3),"family_files":2 if i<2 else 3,"frame":{"fixture":True}},"counts":count,"range_transcript_sha256":"0"*64,"has_observation_fields":True})
            parts.append(x)
        plan=plan_batches(manifest,sha_bytes(encoded(manifest)),"1"*64,"2"*64,max_members=2)
        direct={"mock":{"members":records}}
        combined=concat(parts)
        T.finish(direct,ref,[[combined[k]] for k in KEYS],{"total":sum(r["counts"]["rows"] for r in records)},True)
        tests={}
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);paths=[]
            for g in plan["groups"]:
                i=g["group_id"];f=g["file_ids"];path=root/str(i)
                checkpoint(path,plan,i,entries,[records[j] for j in f],concat([parts[j] for j in f]))
                paths.append(path)
            actual=merge(plan,manifest,list(reversed(paths)),ref)
            for k in ("tracer_cases","paired_observed"):
                need(encoded(actual[k])==encoded(direct[k]),"partitioned output differs: "+k)
            tests["monolithic_equals_partitioned_all_groups"]=True
            tests["reversed_checkpoint_order_invariant"]=True
            need(actual["mock"]["unique_young_parents"]==17,"repeated parents lost")
            tests["repeated_parent_ids_preserved"]=True
            def reject(label,fn):
                try:fn()
                except (ValueError,AssertionError):tests[label]=True
                else:raise ValueError("invalid fixture accepted: "+label)
            reject("missing_group_rejected",lambda:merge(plan,manifest,paths[:-1],ref))
            reject("duplicate_group_rejected",lambda:merge(plan,manifest,paths+[paths[0]],ref))
            altered={k:v.copy() for k,v in parts[0].items()};altered["ids"][1]=altered["ids"][0]
            reject("duplicate_row_rejected",lambda:validate_arrays(altered,[records[0]]))
            altered={k:v.copy() for k,v in parts[0].items()};altered["paired_ids"][0,2]+=1
            reject("invalid_pair_rejected",lambda:validate_arrays(altered,[records[0]]))
            badplan={**plan,"manifest_sha256":"3"*64}
            reject("wrong_manifest_rejected",lambda:load_checkpoint(paths[0],badplan,entries))
            badplan={**plan,"groups":plan["groups"][:-1]}
            reject("incomplete_plan_rejected",lambda:merge(badplan,manifest,paths[:-1],ref))
            # Rebuild a self-consistent checkpoint with wrong source family total;
            # only the final all-member header-count gate can detect it.
            badpaths=[]
            for g in plan["groups"]:
                f=g["file_ids"];i=g["group_id"];path=root/("bad"+str(i))
                rr=json.loads(json.dumps([records[j] for j in f]))
                for r in rr:
                    if r["family"]=="faint":r["header"]["family_total"]+=1
                checkpoint(path,plan,i,entries,rr,concat([parts[j] for j in f]));badpaths.append(path)
            reject("wrong_family_total_rejected",lambda:merge(plan,manifest,badpaths,ref))
            with (paths[0]/"selected.npz").open("ab") as f:f.write(b"tamper")
            reject("tampered_checkpoint_rejected",lambda:load_checkpoint(paths[0],plan,entries))
        return {"status":"checkpoint_fixtures_completed","scientific_external_comparison_completed":False,"tests":tests,"passed":sum(tests.values()),"expected":11,"selected_fixture_rows":len(combined["age"]),"paired_fixture_rows":len(combined["paired_age"]),"groups":len(plan["groups"])}
    finally:M.PIN=original

def main():
    parser=argparse.ArgumentParser();parser.add_argument("--out",type=Path,required=True);args=parser.parse_args()
    args.out.mkdir(parents=True,exist_ok=False)
    result={"status":"execution_error","scientific_external_comparison_completed":False}
    try:
        result=fixture()
        need(result["passed"]==result["expected"]==11,"fixture count")
    except Exception as exc:
        result["error"]=type(exc).__name__+": "+str(exc)
        raise
    finally:
        write(args.out/"results.json",result)
        (args.out/"SHA256SUMS").write_text(sha_file(args.out/"results.json")+"  results.json\n")
        print("AU6_CHECKPOINT_FIXTURES",json.dumps(result),flush=True)
if __name__=="__main__":main()
