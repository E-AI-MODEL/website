"""Bounded public-data access audit. Never treat a partial shard as full science."""
import argparse, hashlib, io, json, re, time, urllib.error, urllib.parse, urllib.request
from html.parser import HTMLParser
from pathlib import Path
import numpy as np
import h5py

AURIGA="https://wwwmpa.mpa-garching.mpg.de/auriga/"
A6=AURIGA+"RobTestRunEPS/Auriga_L3_halo_6/Auriga_L3_halo_6_"
FIRE="https://users.flatironinstitute.org/~mgrudic/fire2_public_release/core/"
MODELS=("m12f_res7100","m12i_res7100","m12m_res7100")
TEXT_LIMIT=2*1024*1024
MAX_BYTES=24*1024*1024
MAX_REQ=192
BLOCK=65536
UA="EAI astronomy research; bounded public archive metadata probe"
ALLOWED={"wwwmpa.mpa-garching.mpg.de","dataweb.cosma.dur.ac.uk","users.flatironinstitute.org"}

def need(ok,msg):
    if not ok: raise ValueError(msg)
def host(url):
    p=urllib.parse.urlsplit(url)
    need(p.scheme=="https" and p.hostname in ALLOWED and p.username is None and p.password is None,"unapproved source origin")
    return p.hostname
class Redirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        host(newurl)
        return super().redirect_request(req,fp,code,msg,headers,newurl)
OPENER=urllib.request.build_opener(Redirect())
def sha(b):return hashlib.sha256(b).hexdigest()
def get(url,limit,byte_range=None):
    host(url)
    headers={"User-Agent":UA,"Accept-Encoding":"identity"}
    if byte_range is not None:headers["Range"]="bytes=%d-%d"%byte_range
    req=urllib.request.Request(url,headers=headers)
    with OPENER.open(req,timeout=18) as res:
        final=res.geturl();host(final)
        info={"url":url,"final_url":final,"http_status":res.status,"content_type":res.headers.get("Content-Type"),"content_length":res.headers.get("Content-Length"),"content_range":res.headers.get("Content-Range"),"etag":res.headers.get("ETag"),"last_modified":res.headers.get("Last-Modified")}
        if byte_range is not None:
            need(res.status==206,"Range not honored (HTTP %s)"%res.status)
            m=re.fullmatch(r"bytes (\d+)-(\d+)/(\d+)",info["content_range"] or "")
            need(m is not None,"missing/invalid Content-Range")
            lo,hi,total=map(int,m.groups())
            need(lo==byte_range[0] and hi==min(byte_range[1],total-1) and 0<=lo<=hi<total,"unexpected Content-Range")
            need(hi-lo+1<=limit,"range beyond limit")
            raw=res.read(hi-lo+2)
            need(len(raw)==hi-lo+1,"truncated or oversized range")
            info["total_bytes"]=total
        else:
            if info["content_length"] is not None:need(int(info["content_length"])<=limit,"source exceeds text limit")
            raw=res.read(limit+1);need(len(raw)<=limit,"source exceeds byte limit")
        info.update(bytes=len(raw),sha256=sha(raw))
        return raw,info
class Links(HTMLParser):
    def __init__(self):super().__init__();self.links=[]
    def handle_starttag(self,tag,attrs):
        if tag=="a":
            href=dict(attrs).get("href")
            if href:self.links.append(href)
def listing(url):
    raw,info=get(url,TEXT_LIMIT);p=Links();p.feed(raw.decode("utf-8","replace"))
    base=urllib.parse.urlsplit(info["final_url"]);out=[]
    for href in p.links:
        u=urllib.parse.urljoin(info["final_url"],href);v=urllib.parse.urlsplit(u)
        if v.scheme!="https" or v.netloc!=base.netloc or v.query or v.fragment:continue
        if not v.path.startswith(base.path.rstrip("/")+"/") or v.path==base.path:continue
        if u not in out:out.append(u)
    info["links"]=out[:3000];info["link_count"]=len(out)
    return info
def record_error(rec,e):
    rec.update(status="failed",error=type(e).__name__+": "+str(e)[:600])
    if isinstance(e,urllib.error.HTTPError):rec["http_status"]=e.code
    return rec
def attempt(label,url,fn):
    rec={"label":label,"url":url,"status":"failed"}
    try:
        rec.update(fn(url));rec["status"]="success"
    except Exception as e:record_error(rec,e)
    print("PROBE",label,json.dumps({k:v for k,v in rec.items() if k not in ("links","datasets","header","potential_children")}),flush=True)
    return rec
def prefix(url):
    raw,info=get(url,4096,(0,4095))
    info["prefix_hex_first_64"]=raw[:64].hex()
    info["hdf5_magic_at_zero"]=raw.startswith(b"\x89HDF\r\n\x1a\n")
    return info
def reader(url):
    raw,info=get(url,256*1024)
    text=raw.decode("utf-8","replace")
    need("fread" in text or "fscanf" in text,"not recognized as grid reader")
    # Retain short evidence of the presence of relevant conventions, not
    # copyrighted full source. Full source must be inspected before decoding.
    info.update(source_line_count=len(text.splitlines()),keywords={k:len(re.findall(k,text,re.I)) for k in ("fread","fscanf","kpc","km/s","double","float","acc","potential","polar","cart")},format_verified=False)
    return info
class RangeFile(io.RawIOBase):
    def __init__(self,url):
        super().__init__();self.url=url;self.pos=0;self.cache={};self.bytes=0;self.requests=0
        raw,info=get(url,BLOCK,(0,BLOCK-1))
        self.info=info;self.size=info["total_bytes"];self.cache[0]=raw
        self.bytes=len(raw);self.requests=1
        self.identity=(info.get("etag"),info.get("last_modified"),self.size)
        need(raw.startswith(b"\x89HDF\r\n\x1a\n"),"HDF5 magic mismatch")
    def readable(self):return True
    def seekable(self):return True
    def tell(self):return self.pos
    def seek(self,offset,whence=0):
        self.pos=(offset if whence==0 else self.pos+offset if whence==1 else self.size+offset)
        need(self.pos>=0,"negative seek");return self.pos
    def block(self,start):
        if start not in self.cache:
            hi=min(start+BLOCK,self.size)-1
            need(self.requests<MAX_REQ and self.bytes+hi-start+1<=MAX_BYTES,"remote metadata byte/request budget exhausted")
            raw,info=get(self.url,BLOCK,(start,hi))
            self.requests+=1;self.bytes+=len(raw)
            need((info.get("etag"),info.get("last_modified"),info["total_bytes"])==self.identity,"remote object identity changed")
            self.cache[start]=raw
        return self.cache[start]
    def readinto(self,b):
        n=min(len(b),max(0,self.size-self.pos));written=0
        while written<n:
            start=self.pos//BLOCK*BLOCK
            chunk=self.block(start);offset=self.pos-start;take=min(n-written,len(chunk)-offset)
            need(take>0,"empty HDF5 range")
            b[written:written+take]=chunk[offset:offset+take]
            self.pos+=take;written+=take
        return n
def scalar(value):
    a=np.asarray(value)
    if a.size>32:return {"shape":list(a.shape),"dtype":str(a.dtype)}
    def normal(x):
        if isinstance(x,bytes):return x.decode("utf-8","replace")[:200]
        if isinstance(x,float) and not np.isfinite(x):return str(x)
        if isinstance(x,(list,tuple)):return [normal(t) for t in x]
        return x
    return normal(a.tolist())
def hdf(url):
    result={}
    with RangeFile(url) as remote:
        result.update(remote.info)
        try:
            with h5py.File(remote,"r",driver="fileobj") as f:
                result["groups"]=list(f.keys())
                result["header"]={k:scalar(v) for k,v in f["Header"].attrs.items()} if "Header" in f else {}
                datasets={}
                # FIRE raw particles and AuriGaia mock fields are distinct.
                selected=["PartType4/Coordinates","PartType4/Velocities","PartType4/ParticleIDs","PartType4/StellarFormationTime","PartType4/Masses","HCoordinates","HVelocities","HCoordinatesObs","HVelocitiesObs","Age","ParticleID","GravPotential"]
                for key in selected:
                    if key not in f or not isinstance(f[key],h5py.Dataset):continue
                    d=f[key]
                    datasets[key]={"shape":list(d.shape),"dtype":str(d.dtype),"attributes":{k:scalar(v) for k,v in d.attrs.items()}}
                result["datasets"]=datasets
                result["fire_required_present"]=all(k in datasets for k in selected[:4])
                result["auriga_required_present"]=all(k in datasets for k in ("HCoordinates","HVelocities","Age","ParticleID"))
                result["row_checks"]={}
                for key in ("PartType4/Coordinates","PartType4/Velocities","PartType4/StellarFormationTime","HCoordinates","HVelocities"):
                    if key not in datasets or not datasets[key]["shape"] or datasets[key]["shape"][0]==0:continue
                    try:
                        a=np.asarray(f[key][0])
                        result["row_checks"][key]={"shape":list(a.shape),"finite":bool(np.isfinite(a).all()),"sha256":sha(a.tobytes())}
                    except Exception as exc:result["row_checks"][key]={"error":type(exc).__name__+": "+str(exc)[:240]}
        finally:
            result.update(range_requests=remote.requests,range_bytes=remote.bytes)
    return result
def main():
    parser=argparse.ArgumentParser();parser.add_argument("--out",type=Path,required=True);args=parser.parse_args()
    out=args.out;out.mkdir(parents=True,exist_ok=False)
    result={"status":"access_probe_completed","scientific_external_comparison_completed":False,"paired_stars_force_verified":False,"raw_catalogue_archived":False,"limits":{"max_text_bytes":TEXT_LIMIT,"max_HDF5_bytes":MAX_BYTES,"max_HDF5_requests":MAX_REQ},"probes":[]}
    def add(label,url,fn):
        r=attempt(label,url,fn);result["probes"].append(r);return r
    try:
        add("auriga_reader",AURIGA+"RobTestRunEPS/ReadPotential_SetupGrid.c",reader)
        add("auriga_Au6_polar_grid",A6+"PotAcc3GridPolar.b",prefix)
        add("auriga_Au6_cartesian_grid",A6+"PotAcc3GridCart.b",prefix)
        root=add("auriga_mock_listing","https://dataweb.cosma.dur.ac.uk:8443/gaia-mocks/",listing)
        # Discover links only in the published mock directory. Do not select
        # files based on scientific outputs. Limit browsing to explicit Au6
        # HITS/030 candidates if present, never arbitrary external hosts.
        def au_match(u):
            n=urllib.parse.unquote(urllib.parse.urlsplit(u).path).lower()
            return bool(re.search(r"(?:au|halo)[_-]?0?6(?:[_./-]|$)",n))
        candidates=[u for u in root.get("links",[]) if au_match(u)]
        children=[]
        for u in sorted(candidates)[:4]:
            if u.endswith("/"):
                x=add("auriga_Au6_subdirectory",u,listing);children.extend(x.get("links",[]))
            else:children.append(u)
        mocks=[u for u in children if au_match(u) and "030" in u and ("hits" in u.lower() or re.search(r"/h_au",u.lower())) and "noext" not in u.lower() and u.lower().endswith((".hdf5",".h5"))]
        if mocks:add("auriga_Au6_HITS030_first_file",sorted(mocks)[0],hdf)
        else:result["auriga_mock_selection"]="no explicit matching file link found within bounded inspection; query account or documented directory layout may be needed"
        for model in MODELS:
            base=FIRE+model+"/"
            add(model+"_listing",base,listing)
            pot=add(model+"_potential_listing",base+"potential/",listing)
            for u in pot.get("links",[]):
                if u.rstrip("/").rsplit("/",1)[-1] in ("EXP","10kpc"):
                    add(model+"_potential_product_listing",u,listing)
            snap=add(model+"_snapshot600_listing",base+"output/snapdir_600/",listing)
            files=sorted(u for u in snap.get("links",[]) if re.search(r"/snapshot_600\.\d+\.hdf5$",u))
            if files:
                first=min(files,key=lambda u:int(re.search(r"\.(\d+)\.hdf5$",u).group(1)))
                snap["snapshot_shard_links"]=len(files)
                snap["snapshot_numbered_indices"]=sorted(int(re.search(r"\.(\d+)\.hdf5$",u).group(1)) for u in files)
                add(model+"_snapshot600_first_shard",first,hdf)
            else:
                # The standard GIZMO split snapshot filename is a probe,
                # not an assertion that the directory contains that object.
                add(model+"_snapshot600_shard0_probe",base+"output/snapdir_600/snapshot_600.0.hdf5",hdf)
    except Exception as exc:
        result.update(status="execution_error",error=type(exc).__name__+": "+str(exc)[:600]);raise
    finally:
        result["successful_probes"]=sum(x["status"]=="success" for x in result["probes"])
        result["failed_probes"]=sum(x["status"]=="failed" for x in result["probes"])
        result["hdf5_metadata_probes"]=sum(bool(x.get("datasets")) for x in result["probes"])
        result["interpretation"]="source access and schema only; no verified complete stellar sample or force evaluation"
        path=out/"access.json";path.write_text(json.dumps(result,indent=2,allow_nan=False)+"\n")
        (out/"SHA256SUMS").write_text(sha(path.read_bytes())+"  access.json\n")
        print("WP6D_ACCESS_STATUS",result["status"],"SUCCESS",result["successful_probes"],"FAIL",result["failed_probes"],"HDF5",result["hdf5_metadata_probes"],flush=True)
if __name__=="__main__":main()
