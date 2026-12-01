"""Assemble research-only candidate ZIPs, preserve original files and audit all historical hashes."""
import argparse, collections, hashlib, json, re, shutil, zipfile
from pathlib import Path
from verify_bundle import hashes,need,safe,verify
HERE=Path(__file__).resolve().parent
def write(p,x):p.write_text(json.dumps(x,indent=2,sort_keys=True,allow_nan=False)+"\n")
def historical_checks(source,records):
    known={r["path"]:r for r in records}
    report=[];issues=[]
    for r in records:
        if Path(r["path"]).name not in ("SHA256SUMS","ARCHIVE-SHA256SUMS"):continue
        parent=Path(r["path"]).parent;count=0
        for line in (source/r["path"]).read_text().splitlines():
            if not line.strip():continue
            hit=re.fullmatch(r"([0-9a-f]{64}) [ *](.+)",line)
            if not hit:
                issues.append({"manifest":r["path"],"line":line,"reason":"invalid checksum syntax"});continue
            name=hit[2];safe(name);key=(parent/name).as_posix()
            record=known.get(key)
            count+=1
            if record is None or record["sha256"]!=hit[1]:
                issues.append({"manifest":r["path"],"path":key,"expected":hit[1],"actual":None if record is None else record["sha256"]})
        report.append({"path":r["path"],"entries":count})
    return {"manifests":report,"entries":sum(r["entries"] for r in report),"issues":issues}
def bundle(source,out,index,role):
    dest=out/role;dest.mkdir()
    for r in index["files"]:
        if r["role"]!=role:continue
        path=dest/r["path"];path.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(source/r["path"],path)
    write(dest/"SOURCE-INDEX.json",index)
    if role=="review":
        for name in ("README-WP7.md","review-questions.md","verify_bundle.py","restore_inputs.py","run_checks.py"):
            target=dest/"wp7"/name;target.parent.mkdir(exist_ok=True);shutil.copyfile(HERE/name,target)
        shutil.copyfile(HERE/"README-WP7.md",dest/"README-WP7.md")
    else:
        (dest/"README-CONTEXT.md").write_text("Author context. Read after the first assessment. This archive contains original interpretive reports and narrative, not new independent evidence. Verify against SOURCE-INDEX.json and SHA256SUMS. Use the review archive's verify_bundle.py with --role author_context.\n")
    (dest/"SHA256SUMS").write_text("".join(hashes(f)[1]+"  "+f.relative_to(dest).as_posix()+"\n" for f in sorted(dest.rglob("*")) if f.is_file() and f.relative_to(dest).as_posix()!="SHA256SUMS"))
    # All historical nested SHA256SUMS are included above; only the new root
    # manifest is excluded. No file may be silently dropped.
    v=verify(dest,role)
    path=out/("wp7-"+role.replace("_","-")+".zip")
    with zipfile.ZipFile(path,"w",compression=zipfile.ZIP_DEFLATED,compresslevel=4) as z:
        for f in sorted(dest.rglob("*")):
            if not f.is_file():continue
            info=zipfile.ZipInfo(f.relative_to(dest).as_posix(),date_time=(2026,12,1,0,0,0))
            info.compress_type=zipfile.ZIP_DEFLATED;info.external_attr=0o100644<<16
            z.writestr(info,f.read_bytes(),compress_type=zipfile.ZIP_DEFLATED,compresslevel=4)
    check=out/("verified-"+role)
    with zipfile.ZipFile(path) as z:
        need(len(z.namelist())==len(set(z.namelist())),"duplicate ZIP names")
        for name in z.namelist():safe(name)
        z.extractall(check)
    need(verify(check,role)==v,"extracted ZIP verification differs")
    v.update(zip=path.name,zip_sha256=hashes(path)[1],zip_bytes=path.stat().st_size)
    return v,check
def main():
    p=argparse.ArgumentParser();p.add_argument("--source",type=Path,required=True);p.add_argument("--out",type=Path,required=True);a=p.parse_args()
    a.out.mkdir(parents=True,exist_ok=False)
    report={"status":"execution_error","external_review_completed":False,"external_distribution_authorized":False}
    try:
        index=json.loads((HERE/"FROZEN-INVENTORY.json").read_text());records=index["files"]
        need(len(records)==1227 and sum(r["bytes"] for r in records)==319805703,"frozen inventory totals")
        need(len({r["path"] for r in records})==len(records),"duplicate inventory")
        actual={p.relative_to(a.source).as_posix() for p in a.source.rglob("*") if p.is_file()}
        need(not any(p.is_symlink() for p in a.source.rglob("*")),"symlink in frozen tree")
        need(actual=={r["path"] for r in records},"frozen snapshot missing/extra file")
        for r in records:
            safe(r["path"]);n,h,b=hashes(a.source/r["path"])
            need(n==r["bytes"] and b==r["git_blob"],"frozen Git blob differs "+r["path"])
            r["sha256"]=h
        report.update(source_commit=index["commit"],source_tree=index["tree"],original_files=len(records),original_bytes=sum(r["bytes"] for r in records),roles=dict(collections.Counter(r["role"] for r in records)))
        report["historical_checksums"]=historical_checks(a.source,records)
        report["packages"]=[]
        for role in ("review","author_context"):
            v,_=bundle(a.source,a.out,index,role);report["packages"].append(v)
        (a.out/"ZIP-SHA256SUMS").write_text("".join(x["zip_sha256"]+"  "+x["zip"]+"\n" for x in report["packages"]))
        need(not report["historical_checksums"]["issues"],"historical checksum discrepancies; retained in report")
        report["status"]="review_candidate_built_and_verified"
    except Exception as e:
        report["error"]=type(e).__name__+": "+str(e)[:1000]
        raise
    finally:
        write(a.out/"build-report.json",report)
        print("WP7_BUILD",json.dumps({k:v for k,v in report.items() if k!="historical_checksums"}),flush=True)
if __name__=="__main__":main()
