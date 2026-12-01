"""WP5a second acquisition route. No changes to frozen reconstruction or model fits."""
import argparse, collections, concurrent.futures, hashlib, io, json, math, re, urllib.parse, urllib.request, xml.etree.ElementTree as ET
from pathlib import Path
import numpy as np
from astropy.io.votable import parse as parse_votable
import reconstruct as R

MIRRORS=["https://vizier.cfa.harvard.edu/viz-bin/asu-xml","https://vizier.idia.ac.za/viz-bin/asu-xml","https://vizier.cds.unistra.fr/viz-bin/asu-xml"]
TAPS=["https://gaia.aip.de/tap/sync","https://gea.esac.esa.int/tap-server/tap/sync","https://gaia.ari.uni-heidelberg.de/tap/sync"]
CM=dict(zip(R.C_FIELDS,"Source Class ModeClass MulModeClass PF e_PF P1O e_P1O P2O Gmagavg BPmagavg RPmagavg e_Gmagavg e_BPmagavg e_RPmagavg RVavg e_RVavg NclEpRV".split(),strict=True))
GM=dict(zip(R.G_FIELDS,"RA_ICRS DE_ICRS GLON GLAT RUWE Plx e_Plx pmRA pmDE e_pmRA e_pmDE pmRApmDEcor RV e_RV o_RV n_RV".split(),strict=True))
SM={"source_id":"GaiaDR3","dist_pc":"Dist","dist_err_pc":"e_Dist","quality":"Q"}
EXPECTED={"cepheid":15021,"skowron":3424}
MAX_BYTES=20000000
TIMEOUT=40
BATCH=512
ASU_BATCH=128
ID_LIMIT=2**63
LOG=[]
def need(ok,msg):
    if not ok:raise ValueError(msg)
def save(path,obj):
    Path(path).write_text(json.dumps(obj,indent=2,allow_nan=False)+"\n")
def sha(b):return hashlib.sha256(b).hexdigest()
def ih(ids):return sha(("\n".join(sorted(ids,key=int))+"\n").encode())
def scalar(v,identifier=False):
    if np.ma.is_masked(v) or v is None:return ""
    if isinstance(v,(bytes,np.bytes_)):v=v.decode("ascii")
    if identifier:
        # Never convert a floating value to an ID. Invalid/missing Skowron IDs
        # are counted separately; all Gaia parent and join IDs must be positive.
        if isinstance(v,(float,np.floating)):raise ValueError("floating-point Gaia ID")
        return str(v).strip()
    if isinstance(v,(float,np.floating)):
        return repr(float(v)) if np.isfinite(v) else ""
    return str(v).strip()
def valid_id(v):return bool(re.fullmatch(r"[0-9]+",v)) and 0<int(v)<ID_LIMIT
def index(rows):
    out={}
    for r in rows:
        k=r["source_id"];need(valid_id(k),"invalid Gaia ID")
        need(k not in out,"duplicate Gaia ID");out[k]=r
    return out
def decode(raw,mapping):
    # Explicitly reject server ERROR/OVERFLOW before reading a table.
    x=ET.fromstring(raw)
    need(x.tag.rsplit("}",1)[-1].upper()=="VOTABLE","not a VOTable response")
    for e in x.iter():
        if e.tag.rsplit("}",1)[-1].upper()=="INFO":
            name=e.attrib.get("name","").upper()
            value=e.attrib.get("value","").upper()
            need(value not in ("ERROR","OVERFLOW") and name not in ("ERROR","OVERFLOW"),"VO query ERROR/OVERFLOW: "+str(e.text or e.attrib.get("value",""))[:400])
    tables=list(parse_votable(io.BytesIO(raw),verify="warn").iter_tables())
    need(len(tables)==1,"expected one VOTable table")
    table=tables[0].to_table(use_names_over_ids=True)
    byname={k.lower():k for k in table.colnames}
    need(len(byname)==len(table.colnames),"duplicate column names")
    need(all(v.lower() in byname for v in mapping.values()),"missing columns; returned: "+str(table.colnames)[:500])
    rows=[]
    for row in table:
        rows.append({k:scalar(row[byname[v.lower()]],k=="source_id") for k,v in mapping.items()})
    units={k:str(table[byname[v.lower()]].unit or "") for k,v in mapping.items()}
    if "dist_pc" in mapping:need(units["dist_pc"]=="pc" and units["dist_err_pc"]=="pc","Skowron distance units")
    return rows,units
def request(endpoint,params,mapping,kind,expected=None,ids=None,post=True):
    encoded=urllib.parse.urlencode(params).encode()
    rec={"kind":kind,"endpoint":endpoint,"request_sha256":sha(encoded),"expected_rows":expected}
    if ids is not None:rec["requested_ids_sha256"]=ih(ids)
    else:rec["query_parameters"]=params
    try:
        u=endpoint if post else endpoint+"?"+encoded.decode()
        req=urllib.request.Request(u,data=encoded if post else None,headers={"User-Agent":"EAI astronomy research; bounded public catalogue query","Accept":"application/x-votable+xml, text/xml, application/xml"})
        with urllib.request.urlopen(req,timeout=TIMEOUT) as f:
            raw=f.read(MAX_BYTES+1);need(len(raw)<=MAX_BYTES,"response too large")
            rec.update(http_status=f.status,content_type=f.headers.get("Content-Type"),response_bytes=len(raw),response_sha256=sha(raw))
        rows,units=decode(raw,mapping)
        rec.update(rows=len(rows),units=units)
        if expected is not None:need(len(rows)==expected,f"row count {len(rows)} != {expected}")
        if ids is not None:need(set(index(rows))==set(ids),"batch membership mismatch")
        rec.update(status="success",canonical_rows_sha256=sha(json.dumps(sorted(rows,key=lambda x:x.get("source_id","")),sort_keys=True,separators=(",",":")).encode()))
        return rows
    except Exception as e:
        rec.update(status="failed",error=type(e).__name__+": "+str(e)[:700])
        print("SOURCE FAILURE",kind,endpoint,rec["error"],flush=True)
        return None
    finally:LOG.append(rec)
def asu(endpoint,table,mapping,kind,n,ids=None):
    p={"-source":table,"-out":",".join(mapping.values()),"-out.max":str(max(n+1,10))}
    if ids is not None:p["Source"]=",".join(ids)
    return request(endpoint,p,mapping,kind,n,ids,post=False)
def tap(endpoint,query,mapping,kind,n=None,ids=None):
    p={"REQUEST":"doQuery","LANG":"ADQL","FORMAT":"votable","MAXREC":str(max(10,(n if n is not None else 15021)+1)),"QUERY":query}
    return request(endpoint,p,mapping,kind,n,ids,post=True)
def cepheid():
    for endpoint in MIRRORS:
        a=asu(endpoint,"I/358/vcep",CM,"cepheid_parent",EXPECTED["cepheid"])
        if a is not None:
            index(a);return a
    # A small variability table, no join with the billion-row source table.
    q="SELECT "+",".join(R.C_FIELDS)+" FROM gaiadr3.vari_cepheid"
    mapping={k:k for k in R.C_FIELDS}
    for endpoint in TAPS:
        a=tap(endpoint,q,mapping,"cepheid_parent_native",EXPECTED["cepheid"])
        if a is not None:
            index(a);return a
    return None
def skowron():
    for endpoint in MIRRORS:
        a=asu(endpoint,"J/ApJS/278/57/table1",SM,"skowron_parent",EXPECTED["skowron"])
        if a is not None:return a
    return None
def gaia_batch(route,ids):
    typ,endpoint=route
    if typ=="tap":
        keys=["source_id"]+R.G_FIELDS
        q="SELECT "+",".join(keys)+" FROM gaiadr3.gaia_source WHERE source_id IN ("+",".join(ids)+")"
        return tap(endpoint,q,{k:k for k in keys},"gaia_source_batch",len(ids),ids)
    return asu(endpoint,"I/355/gaiadr3",{"source_id":"Source",**GM},"gaia_source_batch_mirror",len(ids),ids)
def join_sources(parent):
    ids=sorted(index(parent),key=int);need(ids,"no DCEP")
    routes=[("tap",u) for u in TAPS]+[("asu",u) for u in MIRRORS]
    chosen=None
    for route in routes:
        first=gaia_batch(route,ids[:8])
        if first is not None:chosen=route;break
    if chosen is None:return None
    width=BATCH if chosen[0]=="tap" else ASU_BATCH
    batches=[ids[i:i+width] for i in range(0,len(ids),width)]
    # Use one backend and exact identity checks; no silent substitution or
    # mixing precisions across catalog mirrors. One retry only per batch.
    def process(ids):
        r=gaia_batch(chosen,ids)
        return r if r is not None else gaia_batch(chosen,ids)
    data=[]
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        for a in pool.map(process,batches):
            if a is not None:data.extend(a)
    actual=index(data)
    need(set(actual).issubset(ids),"unexpected Gaia sources")
    LOG.append({"kind":"join_completion","route":chosen,"requested":len(ids),"received":len(actual),"missing":len(ids)-len(actual),"status":"success" if len(ids)==len(actual) else "incomplete"})
    if set(actual)!=set(ids):return None
    return [{**r,**actual[r["source_id"]]} for r in parent]
def match_s(rows):
    good=collections.defaultdict(list);invalid=0
    for r in rows:
        if not valid_id(r["source_id"]):invalid+=1;continue
        good[r["source_id"]].append(r)
    unique={k:v[0] for k,v in good.items() if len(v)==1 and np.isfinite(R.val(v[0],"dist_pc")) and R.val(v[0],"dist_pc")>0}
    return unique,{"catalogue_rows":len(rows),"invalid_or_missing_ids":invalid,"ambiguous_ids":sum(len(v)>1 for v in good.values()),"usable_unique_positive_distances":len(unique)}
def non_distance(rows,s):
    return [r for r in rows if not R.masked(r,s["mask"]) and R.val(r,"ruwe")<1.4 and np.isfinite(R.val(r,"radial_velocity")) and R.val(r,"rv_nb_transits")>=s["epoch"] and all(np.isfinite(R.val(r,k)) for k in ("ra","dec","pmra","pmdec","radial_velocity"))]
def accepted(a,s):
    return a[0]>6 and abs(a[2] if s["wedge_frame"]=="gc" else a[3]-180)<=s["wedge"] and abs(a[1])<=.5 and abs(a[6])<=100
def matrix(values):
    return np.array(values,dtype=float).reshape(-1,7)
def distance_compare(rows,sk,primary):
    s=R.BASE
    opt={};ir={};ratios={}
    for r in non_distance(rows,s):
        d=R.distance(r,s["mode"])
        if not np.isfinite(d) or d<=0:continue
        k=r["source_id"];a=R.transform(r,d,s);opt[k]=a
        if k in sk:
            di=R.val(sk[k],"dist_pc")/1000
            ir[k]=R.transform(r,di,s);ratios[k]=di/d
    selected={k for k,a in opt.items() if accepted(a,s)}
    need(len(selected)==primary["counts"]["after_vz"] and ih(selected)==primary["selected_id_sha256"],"optical membership differs from frozen reconstruction")
    common=sorted(selected&ir.keys(),key=int)
    ir_selected={k for k,a in ir.items() if accepted(a,s)}
    o=matrix([opt[k] for k in common]);i=matrix([ir[k] for k in common])
    ratio=np.array([ratios[k] for k in common])
    result={"candidate_optical_sample":len(selected),"matched_fixed_optical_sample":len(common),"matched_optical_sample_sha256":ih(common),"matched_IR_reselected_sample":len(ir_selected),"matched_IR_reselected_sha256":ih(ir_selected),"IR_pass_both":len(ir_selected&selected),"IR_only":len(ir_selected-selected),"optical_only_with_IR_distance":len((selected&ir.keys())-ir_selected),"published_Feng_overlap_reference":760,"exact_Feng_overlap_established":False}
    result["distance_ratio_IR_to_optical"]={"median":float(np.median(ratio)),"q05_q95":np.quantile(ratio,[.05,.95]).tolist()} if len(ratio) else None
    result["fixed_optical_membership"]={"optical":R.summarize_bins(o,s),"IR":R.summarize_bins(i,s),"note":"Same stars; radial bin membership may change."}
    result["IR_reselected"]=R.summarize_bins(matrix([ir[k] for k in sorted(ir_selected,key=int)]),s)
    pairs=[]
    for j in range(6,18):
        mask=(o[:,0]>=j)&(o[:,0]<j+1)
        a,b=o[mask],i[mask]
        v={"edges":[j,j+1],"n":len(a)}
        if len(a)>=5:
            v.update(delta_mean_R=float(np.mean(b[:,0]-a[:,0])),delta_mean_vphi=float(np.mean(b[:,5]-a[:,5])),delta_vc=R.vc(float(b[:,0].mean()),b[:,4],b[:,5],s)-R.vc(float(a[:,0].mean()),a[:,4],a[:,5],s))
        pairs.append(v)
    result["same_stars_same_optical_bin_membership"]=pairs
    return result
def tests():
    from astropy.table import Table
    def sample(v):
        t=Table({"Source":np.array(v,dtype=np.int64),"PF":[1.]*len(v)})
        b=io.BytesIO();t.write(b,format="votable",tabledata_format="tabledata");return b.getvalue()
    ids=["1234567890123456789","1234567890123456790"]
    raw=sample([int(x) for x in ids])
    x,_=decode(raw,{"source_id":"Source","pf":"PF"})
    need(list(index(x))==ids,"loss of integer ID precision")
    for bad in [b"<html>not a table</html>",raw.replace(b"</VOTABLE>",b'<INFO name="QUERY_STATUS" value="OVERFLOW"/></VOTABLE>')]:
        try:decode(bad,{"source_id":"Source","pf":"PF"})
        except (ValueError,ET.ParseError):pass
        else:raise ValueError("bad VO response accepted")
    need(not valid_id("1.2e18") and not valid_id("0"),"invalid ID")
    try:scalar(1.234e18,True)
    except ValueError:pass
    else:raise ValueError("floating ID accepted")
    try:index([x[0],x[0]])
    except ValueError:pass
    else:raise ValueError("duplicate accepted")
    z,stats=match_s([{"source_id":ids[0],"dist_pc":"2000"},{"source_id":ids[0],"dist_pc":"3000"},{"source_id":ids[1],"dist_pc":"1000"},{"source_id":"0","dist_pc":"1000"}])
    need(list(z)==[ids[1]] and stats["ambiguous_ids"]==1 and stats["invalid_or_missing_ids"]==1,"ambiguous Skowron match")
    return {"original_reconstruction":R.tests(),"VOTable_64bit":True,"bad_response_overflow_duplicate_float_ID_rejected":True,"ambiguous_match_rejected":True}
def main():
    ap=argparse.ArgumentParser();ap.add_argument("--out",type=Path,required=True);a=ap.parse_args()
    out=a.out;out.mkdir(parents=True,exist_ok=False)
    pre=tests();save(out/"preflight.json",pre)
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        c=pool.submit(cepheid);s=pool.submit(skowron)
        parent=c.result();dist=s.result()
    summary={"status":"source_access_blocked","exact_Feng_reproduction":False,"raw_catalogue_archived":False,"cepheid_parent":None,"skowron_parent":None,"gaia_join_complete":False}
    if dist is not None:
        sk,stat=match_s(dist);summary["skowron_parent"]=stat
    else:sk=None
    if parent is not None:
        dcep=[r for r in parent if r["type_best_classification"]=="DCEP"]
        summary["cepheid_parent"]={"rows":len(parent),"classification_counts":dict(collections.Counter(r["type_best_classification"] for r in parent)),"DCEP_rows":len(dcep),"all_ids_sha256":ih(index(parent)),"DCEP_ids_sha256":ih(index(dcep))}
        joined=join_sources(dcep)
        if joined is not None:
            cases={k:{"settings":s,**R.reconstruct(joined,s)} for k,s in R.SCENARIOS.items()}
            summary.update(status="candidate_reconstruction_completed",gaia_join_complete=True,parent_DCEP_rows=len(joined),cases=cases,rv_model_vs_combined=R.rv_compare(joined))
            if sk is not None:summary["skowron_comparison"]=distance_compare(joined,sk,cases["primary"])
    save(out/"source-access.json",{"expected":EXPECTED,"attempts":LOG,"raw_catalogue_archived":False})
    save(out/"summary.json",summary)
    print("SCIENTIFIC_STATUS",summary["status"],flush=True)
    print(json.dumps({k:v for k,v in summary.items() if k not in ("cases","skowron_comparison","rv_model_vs_combined")}),flush=True)
    if "cases" in summary:print("PRIMARY_COUNTS",json.dumps(summary["cases"]["primary"]["counts"]),flush=True)
    if "skowron_comparison" in summary:
        print("SKOWRON_MATCH",json.dumps({k:v for k,v in summary["skowron_comparison"].items() if not isinstance(v,(list,dict))}),flush=True)
    files=sorted(out.glob("*.json"))
    (out/"SHA256SUMS").write_text("".join(sha(p.read_bytes())+"  "+p.name+"\n" for p in files))
if __name__=="__main__":main()
