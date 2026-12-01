"""Recover Au6 mock transport without relaxing the original scientific gates."""
import argparse, collections, hashlib, io, json, os, re, shutil, tarfile, tempfile, time
from pathlib import Path, PurePosixPath
import h5py
import numpy as np
import auriga_pilot as A
import probe_sources as P

BLOCK=4*1024**2
BUDGET=64*1024**3
REQUESTS=20000
CACHE_BLOCKS=32
DEADLINE=6000
PREFIX=65536
ORIGINAL_RESULT_BLOB="2ef14be9eb02c7d4dbe766a0e743061d88c1e574"
ORIGINAL=Path(__file__).resolve().parent/"au6-first-attempt/results.json"
def need(ok,msg):
    if not ok:raise ValueError(msg)
def sha(b):return hashlib.sha256(b).hexdigest()
def metadata(res):
    P.host(res.geturl())
    return {"final_url":res.geturl(),"http_status":res.status,**{k.lower().replace("-","_"):res.headers.get(k) for k in ("Content-Length","Content-Range","Content-Type","Content-Encoding","Content-Disposition","ETag","Last-Modified","Accept-Ranges")}}
def request(range_header=None):
    P.host(A.MOCK)
    h={"User-Agent":P.UA,"Accept-Encoding":"identity"}
    if range_header:h["Range"]=range_header
    return P.OPENER.open(P.urllib.request.Request(A.MOCK,headers=h),timeout=60)
def probe(result):
    with request("bytes=0-65535") as res:
        m=metadata(res)
        result["transport_probe"]=m
        raw=res.read(PREFIX)
        m.update(prefix_bytes=len(raw),prefix_sha256=sha(raw),prefix_magic=raw[:12].hex(),tar_magic=raw[257:263].hex())
        if res.status==206:
            hit=re.fullmatch(r"bytes 0-(\d+)/(\d+)",m["content_range"] or "")
            need(hit and int(hit[1])==len(raw)-1 and len(raw)==min(PREFIX,int(hit[2])),"invalid probe Content-Range")
            m["archive_size"]=int(hit[2])
        elif res.status==200:
            m["archive_size"]=int(m["content_length"]) if m["content_length"] is not None else None
        else:raise ValueError("unexpected archive status")
        print("AU6_TRANSPORT_PROBE",json.dumps(m),flush=True)
        return m
class RemoteTar(io.RawIOBase):
    def __init__(self,m):
        super().__init__();self.meta=m;self.size=m["archive_size"];self.pos=0
        self.bytes=0;self.requests=0;self.cache=collections.OrderedDict();self.deadline=time.monotonic()+DEADLINE
        self.transcript=hashlib.sha256();self.member_digest=hashlib.sha256()
        need(m["http_status"]==206 and self.size>0,"archive range unsupported")
        need((m["content_encoding"] or "identity")=="identity","encoded range response")
        need((m["etag"] and not m["etag"].startswith("W/")) or m["last_modified"],"no stable archive identity validator")
        need(m["tar_magic"] in ("757374617200","757374617220"),"seekable ustar format not verified")
    def readable(self):return True
    def seekable(self):return True
    def tell(self):return self.pos
    def seek(self,offset,whence=0):
        self.pos=(offset if whence==0 else self.pos+offset if whence==1 else self.size+offset)
        need(self.pos>=0,"negative seek");return self.pos
    def block(self,start):
        if start in self.cache:
            self.cache.move_to_end(start)
            return self.cache[start]
        hi=min(start+BLOCK,self.size)-1
        need(start<=hi and self.requests<REQUESTS and self.bytes+hi-start+1<=BUDGET and time.monotonic()<self.deadline,"range transport budget exhausted")
        with request("bytes=%d-%d"%(start,hi)) as res:
            m=metadata(res)
            need(res.status==206,"range request no longer honored")
            need(m["content_range"]=="bytes %d-%d/%d"%(start,hi,self.size),"range bounds changed")
            need(all(m[k]==self.meta[k] for k in ("etag","last_modified","final_url","content_encoding")),"archive identity changed")
            raw=res.read(hi-start+2);need(len(raw)==hi-start+1,"truncated range")
        self.requests+=1;self.bytes+=len(raw)
        line=("%d:%d:%s\n"%(start,hi,sha(raw))).encode()
        self.transcript.update(line);self.member_digest.update(line)
        self.cache[start]=raw
        if len(self.cache)>CACHE_BLOCKS:self.cache.popitem(last=False)
        return raw
    def readinto(self,b):
        n=min(len(b),max(0,self.size-self.pos));written=0
        while written<n:
            start=self.pos//BLOCK*BLOCK
            raw=self.block(start);offset=self.pos-start;take=min(n-written,len(raw)-offset)
            need(take>0,"empty range block")
            b[written:written+take]=raw[offset:offset+take]
            self.pos+=take;written+=take
        return written
class Subfile(io.RawIOBase):
    def __init__(self,source,offset,size):
        super().__init__();self.source=source;self.offset=offset;self.size=size;self.pos=0
    def readable(self):return True
    def seekable(self):return True
    def tell(self):return self.pos
    def seek(self,offset,whence=0):
        self.pos=offset if whence==0 else self.pos+offset if whence==1 else self.size+offset
        need(self.pos>=0,"negative subfile seek");return self.pos
    def readinto(self,b):
        n=min(len(b),max(0,self.size-self.pos))
        if not n:return 0
        self.source.seek(self.offset+self.pos)
        raw=self.source.read(n);need(len(raw)==n,"truncated subfile")
        b[:n]=raw;self.pos+=n;return n
def schema(member):
    with h5py.File(member,"r") as f:
        return {"groups":list(f.keys()),"header":{k:P.scalar(v) for k,v in f["Header"].attrs.items()},"parameters":{k:P.scalar(v) for k,v in f["Parameters"].attrs.items()},"datasets":{k:{"shape":list(v.shape),"dtype":str(v.dtype),"chunks":v.chunks,"compression":v.compression,"units":P.scalar(v.attrs.get("Units",""))} for k,v in f["Stardata"].items() if isinstance(v,h5py.Dataset)}}
def member_index(m):
    name=PurePosixPath(m.name)
    need(not name.is_absolute() and ".." not in name.parts and m.isfile(),"unexpected tar path/member type")
    hit=re.fullmatch(r"mock_030\.(\d+)\.hdf5",name.name)
    need(hit and 0<=int(hit[1])<96,"unexpected mock member "+m.name)
    need(0<m.size<=A.MAX_MEMBER,"mock member size limit")
    need(not m.issparse(),"sparse tar member unsupported")
    return int(hit[1])
def fixtures():
    raw=io.BytesIO()
    with h5py.File(raw,"w") as f:f["test"]=np.arange(12).reshape(4,3)
    payload=raw.getvalue()
    source=io.BytesIO()
    with tarfile.open(fileobj=source,mode="w",format=tarfile.USTAR_FORMAT) as tar:
        for i in (0,1):
            t=tarfile.TarInfo("mock_030.%d.hdf5"%i);t.size=len(payload);tar.addfile(t,io.BytesIO(payload))
    source.seek(0)
    with tarfile.open(fileobj=source,mode="r:") as tar:
        members=tar.getmembers()
        need([member_index(m) for m in members]==[0,1],"tar index fixture")
        for m in members:
            with Subfile(source,m.offset_data,m.size) as sub:
                with h5py.File(sub,"r",driver="fileobj") as f:need(np.array_equal(f["test"][...],np.arange(12).reshape(4,3)),"HDF5 range subfile fixture")
    return {"tar_member_index":True,"hdf5_seekable_subfile":True}
def finish(result,ref,agg,common,obs_all):
    total=sum(x["counts"]["rows"] for x in result["mock"]["members"])
    need(common is not None and total==common["total"],"mock catalogue total count mismatch")
    result["mock"]["total_rows"]=total
    a,age,ids,pt,po,pi,pa=[A.combined(agg[i],sh,dtype) for i,(sh,dtype) in enumerate([((0,7),float),((0,),float),((0,3),np.uint64),((0,7),float),((0,7),float),((0,3),np.uint64),((0,),float)])]
    need(len(a)==len(age)==len(ids)>0 and np.unique(ids[:,:2],axis=0).shape[0]==len(ids),"mock row identity")
    need(0<float(np.median(a[:,5]))<500,"mock prograde orientation")
    result["mock"]["selected_young"]=len(a);result["mock"]["unique_young_parents"]=int(np.unique(ids[:,2]).size)
    cases={}
    for name,lo,hi in A.AGES:
        use=(age>=lo)&(age<=hi);x=a[use];j=ids[use]
        need(len(x)>0,"no stars in age selection")
        cases[name]={"n":len(x),"parent_count":int(np.unique(j[:,2]).size),"selected_row_sha256":A.F.key_stats(j)["canonical_sha256"],"groups":A.F.tracer_groups(x,j,ref)}
    result["tracer_cases"]=cases
    need(cases["primary_20_300Myr"]["groups"]["all_azimuth"]["contrast"] is not None,"primary mock contrast unsupported")
    use=(pa>=.02)&(pa<=.3)
    if obs_all and np.any(use):
        j=pi[use];truth=A.F.tracer_groups(pt[use],j,ref);observed=A.F.tracer_groups(po[use],j,ref)
        result["paired_observed"]={"status":"diagnostic_completed","n":len(j),"parent_count":int(np.unique(j[:,2]).size),"truth":truth,"observed":observed,"scope":"DR2 RV/positive parallax/10% precision proxy; both geometry selections, same rows"}
    else:result["paired_observed"]={"status":"not_supported","reason":"missing observed fields in at least one shard or empty paired sample"}
    for name,v in cases.items():
        print("AURIGA_TRACERS",name,json.dumps({"n":v["n"],"parent_count":v["parent_count"],"all":v["groups"]["all_azimuth"]["contrast"],"bias":v["groups"]["all_azimuth"]["contrast_bias"],"wedges":[v["groups"][str(o)+"/wedge"]["contrast"] for o in (0,90,180,270)]}),flush=True)
def range_science(result,ref,out,m):
    result["mock"]={"url":A.MOCK,"mode":"selective_byte_ranges_complete_required_fields","full_archive_sha256_verified":False,"archive_size":m["archive_size"],"range_budget_bytes":BUDGET,"members":[]}
    agg=[[] for _ in range(7)];common=None;obs_all=True;seen=set()
    with RemoteTar(m) as remote:
        try:
            with tarfile.open(fileobj=remote,mode="r:") as tar:
                members=[x for x in tar.getmembers() if not x.isdir()]
                indexed=sorted((member_index(x),x) for x in members)
                need([x for x,_ in indexed]==list(range(96)),"archive index does not contain all 96 shards exactly once")
                result["mock"]["tar_index"]=[{"index":i,"name":t.name,"offset":t.offset_data,"bytes":t.size} for i,t in indexed]
                for i,t in indexed:
                    need(t.offset_data+t.size<=remote.size,"tar member outside archive")
                    remote.member_digest=hashlib.sha256()
                    remote.cache.clear()
                    b0=remote.bytes;q0=remote.requests
                    rec={"index":i,"member":t.name,"bytes":t.size,"status":"started"}
                    result["mock"]["members"].append(rec)
                    with Subfile(remote,t.offset_data,t.size) as sub:
                        if i==0:
                            result["mock"]["first_schema"]=schema(sub)
                            A.save(out,result)
                            sub.seek(0)
                        ident,sc,counts,has_obs,parts=A.process_member(sub,i,common)
                    if common is None:common=ident;result["mock"]["header"]=common
                    for dest,part in zip(agg,parts):dest.extend(part)
                    obs_all &= has_obs
                    rec.update(status="processed",counts=counts,has_observation_fields=has_obs,range_bytes=remote.bytes-b0,range_requests=remote.requests-q0,range_transcript_sha256=remote.member_digest.hexdigest())
                    seen.add(i)
                    print("AURIGA_SHARD",i,json.dumps(counts),flush=True)
                    A.save(out,result)
                need(seen==set(range(96)),"incomplete mock shard set")
        finally:
            result["mock"].update(download_bytes=remote.bytes,range_requests=remote.requests,range_transcript_sha256=remote.transcript.hexdigest(),processed_shards=len(seen))
    finish(result,ref,agg,common,obs_all)
def first_member_schema(result,out,m):
    # This route intentionally cannot claim a complete sample.
    result["mock"]={"url":A.MOCK,"mode":"first_member_schema_only","processed_shards":0,"members":[]}
    with request() as res:
        md=metadata(res);result["mock"]["sequential_headers"]=md
        need(res.status==200 and (md["content_encoding"] or "identity")=="identity","sequential archive response invalid")
        stream=A.CountedStream(res)
        try:
            with tempfile.TemporaryDirectory(prefix="au6-schema-",dir=os.environ.get("RUNNER_TEMP")) as tmp:
                with tarfile.open(fileobj=stream,mode="r|*",bufsize=1024**2) as tar:
                    for member in tar:
                        if member.isdir():continue
                        index=member_index(member)
                        rec={"index":index,"member":member.name,"bytes":member.size}
                        result["mock"]["members"].append(rec)
                        A.save(out,result)
                        need(shutil.disk_usage(tmp).free>member.size+1024**3,"temporary disk budget")
                        path=Path(tmp)/"member.hdf5";digest=hashlib.sha256();written=0
                        with tar.extractfile(member) as f,path.open("wb") as target:
                            while True:
                                b=f.read(4*1024**2)
                                if not b:break
                                written+=len(b);digest.update(b);target.write(b)
                        need(written==member.size,"truncated first member")
                        rec.update(status="schema_only",sha256=digest.hexdigest())
                        result["mock"]["first_schema"]=schema(path)
                        print("AU6_FIRST_SCHEMA",json.dumps(result["mock"]["first_schema"]),flush=True)
                        break
        finally:result["mock"].update(download_bytes=stream.n,stream_prefix_sha256=stream.digest.hexdigest())
    raise ValueError("complete archive transport blocked: range unsupported or unsuitable and sequential size outside original cap; first-member schema only")
def main():
    parser=argparse.ArgumentParser();parser.add_argument("--out",type=Path,required=True);args=parser.parse_args()
    out=args.out;out.mkdir(parents=True,exist_ok=False)
    result={"status":"execution_error","source":"Au6 L3 HITS extinction angle 030","scientific_external_comparison_completed":False,"raw_catalogue_archived":False,"scope":"original published force reference; transport recovery"}
    try:
        raw=ORIGINAL.read_bytes()
        need(hashlib.sha1(b"blob "+str(len(raw)).encode()+b"\0"+raw).hexdigest()==ORIGINAL_RESULT_BLOB,"original force archive changed")
        prior=json.loads(raw);need(prior["force"]["passed"] and len(prior["force"]["rows"])==121,"original force evidence")
        for k in ("force","grid_sources","reader","fixture"):result[k]=prior[k]
        ref=np.array([v["vc_kms"] for v in prior["force"]["rows"]])
        need(np.array_equal(np.array([v["R_kpc"] for v in prior["force"]["rows"]]),A.GRID),"original reference radii changed")
        result["force_archive_blob"]=ORIGINAL_RESULT_BLOB
        A.F.R.tests();result["transport_fixtures"]=fixtures()
        m=probe(result);A.save(out,result)
        if m["http_status"]==206 and m["tar_magic"] in ("757374617200","757374617220") and ((m["etag"] and not m["etag"].startswith("W/")) or m["last_modified"]):
            range_science(result,ref,out,m)
        elif m["archive_size"] is not None and 0<m["archive_size"]<=A.MAX_TAR:
            # Original route and all original scientific gates.
            A.mock_catalogue(result,ref,out)
        else:
            first_member_schema(result,out,m)
        result.update(status="auriga_mock_pilot_completed",scientific_external_comparison_completed=True)
    except Exception as exc:
        result["error"]=type(exc).__name__+": "+str(exc)[:700]
        raise
    finally:
        A.save(out,result);print("AURIGA_RECOVERY_STATUS",result["status"],flush=True)
if __name__=="__main__":main()
