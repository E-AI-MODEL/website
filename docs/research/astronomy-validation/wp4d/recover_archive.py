"""Recover original WP4d outputs, without recalculating any predictions."""
import hashlib,json,math,subprocess,tempfile,zipfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
ROOT=HERE/"results"
CFG=json.loads((HERE/"protocol.json").read_text())
MAN=json.loads((HERE/"artifact-manifest.json").read_text())
TOL=1e-12
FIELDS={"family","id","domain_probability","coarse_probability","included","reason"}
def need(ok,msg):
    if not ok: raise ValueError(msg)
def selection_map(rows):
    result={}
    for r in rows:
        need(set(r)==FIELDS,"selection schema changed")
        k=(r["family"],r["id"])
        need(k not in result,"duplicate selection identity")
        need(r["family"] in ("reid","pulsar"),"unexpected family")
        for field in ("domain_probability","coarse_probability"):
            need(math.isfinite(r[field]) and -TOL<=r[field]<=1+TOL,f"invalid probability: {k}, {field}={r[field]!r}; allowed only 1e-12 boundary roundoff")
        t=CFG["geometry"]["min_support_mass"]
        need(type(r["included"]) is bool and r["included"]==(r["domain_probability"]>=t)==(r["coarse_probability"]>=t),"selection threshold mismatch")
        need(abs(r["domain_probability"]-r["coarse_probability"])<.002,"selection grid tolerance")
        need(r["reason"]==("domain_probability>=0.95" if r["included"] else "insufficient_distance_support"),"selection reason")
        result[k]=r
    return result
def compare(ref,rows):
    a,b=selection_map(ref),selection_map(rows)
    need(a.keys()==b.keys(),"selection identities differ")
    diffs=[];changed=0
    for k in a:
        for f in ("family","id","included","reason"):
            need(a[k][f]==b[k][f],f"selection metadata mismatch: {k}, {f}")
        for f in ("domain_probability","coarse_probability"):
            d=abs(a[k][f]-b[k][f])
            if d:
                changed+=1
                diffs.append((d,k,f))
    largest=max(diffs,default=(0,("",""),""))
    need(largest[0]<=TOL,f"selection probability difference exceeds roundoff tolerance: {largest}")
    return {"changed_probability_fields":changed,"max_abs_probability_difference":largest[0],"list_order_identical":[(x["family"],x["id"]) for x in ref]==[(x["family"],x["id"]) for x in rows]}
def probability_audit(rows):
    values=[r[f] for r in rows for f in ("domain_probability","coarse_probability")]
    return {"minimum":min(values),"maximum":max(values),"outside_unit_interval_fields":sum(not 0<=v<=1 for v in values),"max_boundary_excess":max(0.,-min(values),max(values)-1.)}
def counts(rows):
    return {f:{"included":sum(r["included"] for r in rows if r["family"]==f),"total":sum(r["family"]==f for r in rows)} for f in ("reid","pulsar")}
def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()
def tests():
    from copy import deepcopy
    row={"family":"reid","id":"synthetic","domain_probability":.98,"coarse_probability":.98,"included":True,"reason":"domain_probability>=0.95"}
    b=deepcopy(row);b["domain_probability"]+=2e-16
    need(compare([row],[b])["changed_probability_fields"]==1,"roundoff acceptance")
    row2={**row,"id":"synthetic2"}
    need(compare([row,row2],[row2,row])["list_order_identical"] is False,"order independence")
    for change in [{"included":False},{"reason":"changed"},{"domain_probability":.98001},{"id":"other"}]:
        try: compare([row],[{**row,**change}])
        except ValueError: pass
        else: raise ValueError("negative control accepted: "+str(change))
    try: compare([row],[row,row])
    except ValueError: pass
    else: raise ValueError("duplicate accepted")
    full={**row,"domain_probability":1.,"coarse_probability":1.}
    above={**full,"domain_probability":math.nextafter(1.,math.inf)}
    need(compare([full],[above])["changed_probability_fields"]==1,"one ULP above 1")
    need(probability_audit([above])["outside_unit_interval_fields"]==1,"record boundary excess")
    zero={**row,"domain_probability":0.,"coarse_probability":0.,"included":False,"reason":"insufficient_distance_support"}
    below={**zero,"domain_probability":math.nextafter(0.,-math.inf)}
    need(compare([zero],[below])["changed_probability_fields"]==1,"one ULP below 0")
    for base,value in [(full,1+2*TOL),(zero,-2*TOL),(full,math.nan),(full,math.inf),(zero,-math.inf)]:
        try:selection_map([{**base,"domain_probability":value}])
        except ValueError:pass
        else:raise ValueError("out-of-range control accepted")
    left={**zero,"domain_probability":math.nextafter(.95,0.),"coarse_probability":math.nextafter(.95,0.)}
    right={**row,"domain_probability":.95,"coarse_probability":.95}
    try:compare([left],[right])
    except ValueError:pass
    else:raise ValueError("changed membership at threshold accepted")
    print("Archive comparison: four positive and eleven negative synthetic controls passed.",flush=True)
def main():
    tests()
    p=(HERE/"protocol.json").read_bytes()
    need(hashlib.sha1(f"blob {len(p)}\0".encode()+p).hexdigest()==MAN["protocol_blob"],"protocol identity")
    expected={"wp4d-preflight",*("wp4d-"+n for n in CFG["scenarios"])}
    need(len(MAN["artifacts"])==36 and {a["name"] for a in MAN["artifacts"]}==expected,"artifact membership")
    ROOT.mkdir(exist_ok=False)
    with tempfile.TemporaryDirectory() as tmp:
        for a in MAN["artifacts"]:
            archive=Path(tmp)/"artifact.zip"
            with archive.open("wb") as f:
                subprocess.run(["gh","api",f"/repos/E-AI-MODEL/website/actions/artifacts/{a['id']}/zip"],stdout=f,check=True)
            need("sha256:"+digest(archive)==a["digest"],"artifact digest mismatch: "+a["name"])
            name="preflight.json" if a["name"]=="wp4d-preflight" else "result.json"
            with zipfile.ZipFile(archive) as z:
                need(z.namelist()==[name],"unexpected artifact contents: "+a["name"])
                raw=z.read(name)
            out=ROOT/a["name"]/name
            out.parent.mkdir()
            out.write_bytes(raw)
    pre=json.loads((ROOT/"wp4d-preflight/preflight.json").read_text())
    need(pre["status"]=="passed_no_external_model_scores","original preflight status")
    need(counts(pre["selection"])==pre["selection_counts"],"preflight counts")
    print("PREFLIGHT PROBABILITY RANGE "+json.dumps(probability_audit(pre["selection"]),allow_nan=False),flush=True)
    selection_map(pre["selection"])
    scores=[];comparisons=[]
    for name in CFG["scenarios"]:
        f=ROOT/("wp4d-"+name)/"result.json"
        d=json.loads(f.read_text())
        need(d["scenario"]==name and d["refit"] is False and d["raw_pulsar_data_archived"] is False,"result scope: "+name)
        need(set(d["levels"][-1]["models"])==set(CFG["models"]),"model membership")
        need(d["selection_counts"]==pre["selection_counts"]==counts(d["selection"]),"changed selection counts: "+name)
        c=compare(pre["selection"],d["selection"])
        comparisons.append({"scenario":name,**c,"probability_range":probability_audit(d["selection"])})
        need(d["status"] in ("integration_stable","integration_inconclusive"),"unexpected status")
        scores.append({"scenario":name,"status":d["status"],"counts":d["selection_counts"],"integration_tests":d["integration_tests"],"power":d["levels"][-1]["power"],"selected_distance_support":d["levels"][-1]["selected_distance_support"],"models":{m:{k:v[k] for k in ("posterior_sha256","reid","pulsar","pulsar_corrected_diagnostic")} for m,v in d["levels"][-1]["models"].items()},"sha256":digest(f)})
    audit={"source_run":MAN["source_run"],"original_artifact_digests_verified":len(MAN["artifacts"]),"original_json_files_preserved":36,"selection_probability_abs_tolerance":TOL,"all_selection_identities_memberships_reasons_match":True,"comparisons":comparisons,"max_abs_probability_difference":max(c["max_abs_probability_difference"] for c in comparisons),"changed_probability_fields":sum(c["changed_probability_fields"] for c in comparisons),"recomputed_predictions":False,"preflight_probability_range":probability_audit(pre["selection"]),"probability_values_clamped":False,"max_boundary_excess":max([probability_audit(pre["selection"])["max_boundary_excess"]]+[c["probability_range"]["max_boundary_excess"] for c in comparisons])}
    (ROOT/"archive-recovery.json").write_text(json.dumps(audit,indent=2,allow_nan=False)+"\n")
    result={"preflight":{k:v for k,v in pre.items() if k!="selection"},"scenarios":scores,"completed":len(scores),"integration_stable":sum(x["status"]=="integration_stable" for x in scores),"refit":False,"raw_pulsar_data_archived":False,"archive_recovery":audit}
    (ROOT/"index.json").write_text(json.dumps(result,indent=2,allow_nan=False)+"\n")
    paths=sorted(f for f in ROOT.rglob("*") if f.is_file() and f.name!="SHA256SUMS")
    (ROOT/"SHA256SUMS").write_text("".join(digest(f)+"  "+str(f.relative_to(ROOT))+"\n" for f in paths))
    print(json.dumps({"completed":result["completed"],"integration_stable":result["integration_stable"],"archive_recovery":audit},allow_nan=False),flush=True)
if __name__=="__main__": main()
