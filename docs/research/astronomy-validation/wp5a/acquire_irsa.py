"""WP5a: independent IRSA Gaia DR3 retrieval by exact integer source ID."""
import argparse
import io
import json
import subprocess
import tempfile
from pathlib import Path
import numpy as np
from astropy.table import Table
import acquire_votable as A
import acquire_async as U
import reconstruct as R

ENDPOINT="https://irsa.ipac.caltech.edu/TAP/sync"
FIELDS=["source_id"]+R.G_FIELDS
QUERY="SELECT "+", ".join("g."+f+" AS "+f for f in FIELDS)+" FROM TAP_UPLOAD.ids AS u, gaia_dr3_source AS g WHERE g.source_id=u.source_id ORDER BY g.source_id"
LOG=[]

def upload(ids):
    A.need(len(set(ids))==len(ids) and all(A.valid_id(k) for k in ids),"invalid input IDs")
    buf=io.BytesIO()
    Table({"source_id":np.array([int(k) for k in ids],dtype=np.int64)}).write(buf,format="votable",tabledata_format="tabledata")
    raw=buf.getvalue()
    rows,_=A.decode(raw,{"source_id":"source_id"})
    A.need(list(A.index(rows))==ids,"upload lost integer ID precision")
    return raw

def request(ids,timeout):
    body=upload(ids)
    rec={"kind":"irsa_exact_id_upload","endpoint":ENDPOINT,"expected_rows":len(ids),"requested_ids_sha256":A.ih(ids),"upload_sha256":A.sha(body),"query":QUERY}
    try:
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)
            (p/"ids.xml").write_bytes(body)
            proc=subprocess.run(["curl","--silent","--show-error","--connect-timeout","20","--max-time",str(timeout),"--max-filesize","20000000","--output",str(p/"response.xml"),"--write-out","%{http_code}","--form","REQUEST=doQuery","--form","LANG=ADQL","--form","FORMAT=VOTABLE","--form","MAXREC="+str(len(ids)+1),"--form","UPLOAD=ids,param:table","--form","table=@"+str(p/"ids.xml")+";type=application/x-votable+xml","--form-string","QUERY="+QUERY,ENDPOINT],capture_output=True,text=True,timeout=timeout+15)
            rec.update(curl_exit=proc.returncode,http_status=proc.stdout.strip(),stderr=proc.stderr[:400])
            if (p/"response.xml").exists():
                rec["response_bytes"]=(p/"response.xml").stat().st_size
            A.need(proc.returncode==0 and proc.stdout.strip()=="200","IRSA HTTP or transport failure")
            A.need(0<rec.get("response_bytes",0)<=20_000_000,"invalid response length")
            raw=(p/"response.xml").read_bytes()
        rec["response_sha256"]=A.sha(raw)
        rows,units=A.decode(raw,{k:k for k in FIELDS})
        actual=A.index(rows)
        rec.update(rows=len(rows),units=units)
        A.need(set(actual)==set(ids),"IRSA response does not contain exactly requested IDs")
        rec.update(status="success",canonical_rows_sha256=A.sha(json.dumps(sorted(rows,key=lambda r:int(r["source_id"])),sort_keys=True,separators=(",",":")).encode()))
        return actual
    except Exception as e:
        rec.update(status="failed",error=type(e).__name__+": "+str(e)[:600])
        return None
    finally:
        LOG.append(rec)
        print("IRSA",rec["expected_rows"],rec["status"],rec.get("error",""),flush=True)

def parent():
    q="SELECT "+",".join(R.C_FIELDS)+" FROM gaiadr3.vari_cepheid"
    for endpoint in A.TAPS[:2]:
        rows=A.tap(endpoint,q,{k:k for k in R.C_FIELDS},"cepheid_parent_native",15021)
        if rows is None:continue
        A.need(A.ih(A.index(rows))==U.PARENT_HASH,"parent membership differs")
        dcep=[r for r in rows if r["type_best_classification"]=="DCEP"]
        A.need(len(dcep)==U.N and A.ih(A.index(dcep))==U.DCEP_HASH,"DCEP membership differs")
        return dcep
    return None

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--out",type=Path,required=True)
    a=p.parse_args()
    out=a.out
    out.mkdir(parents=True,exist_ok=False)
    pre=U.tests()
    ids=["1234567890123456789","1234567890123456790"]
    upload(ids)
    try:upload([ids[0],ids[0]])
    except ValueError:pass
    else:raise ValueError("duplicate upload ID accepted")
    pre["IRSA_upload_int64_roundtrip_and_duplicate_rejection"]=True
    A.save(out/"preflight.json",pre)
    summary={"status":"source_access_blocked","exact_Feng_reproduction":False,"raw_catalogue_archived":False,"gaia_join_complete":False,"skowron_parent":None,"IR_status":"source_access_blocked"}
    sk=None
    try:
        skrows=U.publisher()
        if skrows is not None:
            sk,stats=A.match_s(skrows)
            summary.update(skowron_parent=stats,IR_status="available")
        dcep=parent()
        if dcep is not None:
            ids=sorted(A.index(dcep),key=int)
            pilot=request(ids[:8],90)
            if pilot is not None:
                actual=request(ids,330)
                if actual is not None:
                    rows=U.gate([{**r,**actual[r["source_id"]]} for r in dcep])
                    # The pilot is only a transport/identity check, not a substitute for the full table.
                    summary.update(gaia_join_complete=True,parent_DCEP_rows=len(rows))
                    cases={k:{"settings":s,**R.reconstruct(rows,s)} for k,s in R.SCENARIOS.items()}
                    summary.update(status="candidate_reconstruction_completed",cases=cases,rv_model_vs_combined=R.rv_compare(rows))
                    if sk is not None:
                        summary["skowron_comparison"]=A.distance_compare(rows,sk,cases["primary"])
                        summary["IR_status"]="candidate_comparison_completed"
    except Exception as e:
        summary.update(status="execution_error",execution_error=type(e).__name__+": "+str(e)[:600])
        raise
    finally:
        A.save(out/"summary.json",summary)
        A.save(out/"source-access.json",{"attempts":LOG+U.LOG+A.LOG,"raw_catalogue_archived":False})
        files=sorted(out.glob("*.json"))
        (out/"SHA256SUMS").write_text("".join(A.sha(f.read_bytes())+"  "+f.name+"\n" for f in files))
        print("SCIENTIFIC_STATUS",summary["status"],"IR_STATUS",summary["IR_status"],flush=True)
        if "cases" in summary:print("PRIMARY_COUNTS",json.dumps(summary["cases"]["primary"]["counts"]),flush=True)

if __name__=="__main__":main()
