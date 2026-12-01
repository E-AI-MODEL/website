"""Stage only the six explicitly withheld source inputs into a scratch copy."""
import argparse, json, urllib.request, urllib.parse
from pathlib import Path
from verify_bundle import hashes,need,safe
def restore(root,local_source=None,fetch=False):
    idx=json.loads((root/"SOURCE-INDEX.json").read_text())
    need(idx["repository"]=="E-AI-MODEL/website" and idx["commit"]=="e1571938e8e8191457eab63a0508a020c53f25b4","unexpected source identity")
    rows=[r for r in idx["files"] if r["role"]=="source_input_reference"]
    need(len(rows)==6,"unexpected source input coverage")
    for r in rows:
        path=r["path"];safe(path)
        target=root/path;target.parent.mkdir(parents=True,exist_ok=True)
        if not target.exists():
            if local_source is not None:
                raw=(local_source/path).read_bytes()
            else:
                need(fetch,"no source input route chosen")
                url="https://raw.githubusercontent.com/"+idx["repository"]+"/"+idx["commit"]+"/"+urllib.parse.quote(idx["repository_path"]+path)
                with urllib.request.urlopen(url,timeout=30) as f:raw=f.read(r["bytes"]+1)
            need(len(raw)==r["bytes"],"source input length mismatch "+path)
            target.write_bytes(raw)
        need(hashes(target)==(r["bytes"],r["sha256"],r["git_blob"]),"source input identity mismatch "+path)
    print("Verified",len(rows),"pinned input extracts; no full source catalogues retrieved.")
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("root",type=Path);g=p.add_mutually_exclusive_group(required=True);g.add_argument("--local-source",type=Path);g.add_argument("--fetch",action="store_true");a=p.parse_args()
    restore(a.root,a.local_source,a.fetch)
