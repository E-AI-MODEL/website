"""Verify extracted review or author-context package before staging inputs."""
import argparse, hashlib, json, re
from pathlib import Path, PurePosixPath
def need(ok,msg):
    if not ok: raise ValueError(msg)
def hashes(path):
    b=path.read_bytes()
    return len(b),hashlib.sha256(b).hexdigest(),hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
def safe(path):
    p=PurePosixPath(path)
    need(not p.is_absolute() and ".." not in p.parts and str(p)==path and path not in ("",".") and "\\" not in path,"unsafe path "+path)
    return p
def verify(root,role):
    root=Path(root)
    idx=json.loads((root/"SOURCE-INDEX.json").read_text())
    need(idx["version"]=="wp7-source-index-v1","index version")
    records=idx["files"]
    need(len(records)==1227 and len({r["path"] for r in records})==len(records),"source index coverage")
    for r in records:safe(r["path"])
    entries={}
    for line in (root/"SHA256SUMS").read_text().splitlines():
        m=re.fullmatch(r"([0-9a-f]{64})  (.+)",line)
        need(m is not None,"invalid package checksum")
        path=m[2];safe(path);need(path not in entries,"duplicate package checksum")
        entries[path]=m[1]
    actual={p.relative_to(root).as_posix() for p in root.rglob("*") if p.is_file()}
    need(not any(p.is_symlink() for p in root.rglob("*")),"symlink in package")
    need(actual==set(entries)|{"SHA256SUMS"},"unexpected/missing package files")
    for path,h in entries.items():need(hashes(root/path)[1]==h,"package checksum mismatch "+path)
    expected={r["path"] for r in records if r["role"]==role}
    all_original={r["path"] for r in records}
    need(actual&all_original==expected,"incorrect source-role coverage")
    for r in records:
        if r["role"]==role:need(hashes(root/r["path"])==(r["bytes"],r["sha256"],r["git_blob"]),"source content differs "+r["path"])
    return {"role":role,"verified_source_files":len(expected),"verified_package_files":len(entries),"source_commit":idx["commit"],"source_inputs_not_bundled":sum(r["role"]=="source_input_reference" for r in records)}
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("root",type=Path);p.add_argument("--role",choices=["review","author_context"],required=True);a=p.parse_args()
    print(json.dumps(verify(a.root,a.role),sort_keys=True))
