"""WP5a third source route. Frozen reconstruction, original publisher table, bounded TAP."""
import argparse
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

import acquire_votable as A
import reconstruct as R

N = 13077
DCEP_HASH = "364ff6354a511032fe0cf58d25a3bf1f250b84b26044f52bef6ea37f68c93970"
PARENT_HASH = "5907e427f86df77fb6bb618a37a371b95a84e26186ff89b90e55ea272df5d5bb"
PUBLISHER = "https://content.cld.iop.org/journals/0067-0049/278/2/57/revision1/apjsadc3f3t1_mrt.txt"
ASYNC = ["https://gea.esac.esa.int/tap-server/tap/async", "https://gaia.aip.de/tap/async", "https://gaia.ari.uni-heidelberg.de/tap/async"]
DATALAB = "https://datalab.noirlab.edu/tap/sync"
LOG = []

def read_url(url, params=None, limit=20_000_000, timeout=40):
    data = urllib.parse.urlencode(params).encode() if params is not None else None
    req = urllib.request.Request(url, data=data, headers={"User-Agent":"EAI astronomy research; public catalogue verification"})
    with urllib.request.urlopen(req, timeout=timeout) as res:
        raw = res.read(limit+1)
        A.need(len(raw)<=limit,"response exceeds bound")
        return raw, res.geturl(), res.status

def parse_mrt(raw, expected=3424):
    text = raw.decode("ascii")
    for pat in (r"33\s*-\s*51\s+I19\s+---\s+gaia-id\b",
                r"189\s*-\s*194\s+I6\s+pc\s+d-av\b",
                r"196\s*-\s*199\s+I4\s+pc\s+e_d-av\b",
                r"212\s*-\s*219\s+F8\.3\s+---\s+Q\b"):
        A.need(re.search(pat,text), "unexpected publisher byte description")
    lines = text.splitlines()
    separators = [i for i,s in enumerate(lines) if re.fullmatch(r"-{20,}",s.strip())]
    A.need(separators, "publisher separator absent")
    data = [s for s in lines[separators[-1]+1:] if s.strip()]
    A.need(len(data)==expected, f"publisher row count {len(data)} != {expected}")
    rows = []
    for s in data:
        A.need(199<=len(s.rstrip("\r"))<=240,"invalid publisher row width")
        s=s.ljust(219)
        k=s[32:51].strip()
        d=s[188:194].strip()
        e=s[195:199].strip()
        q=s[211:219].strip()
        for v in (d,e):
            A.need(not v or re.fullmatch(r"[0-9]+",v), "invalid publisher distance field")
        A.need(not q or re.fullmatch(r"[+-]?[0-9]+(?:\.[0-9]*)?",q), "invalid publisher Q")
        rows.append({"source_id":k,"dist_pc":d,"dist_err_pc":e,"quality":q})
    return rows

def publisher():
    rec={"kind":"skowron_publisher","endpoint":PUBLISHER,"expected_rows":3424}
    try:
        raw,url,status=read_url(PUBLISHER,limit=2_000_000)
        rec.update(http_status=status,final_url=url,response_bytes=len(raw),response_sha256=A.sha(raw))
        rows=parse_mrt(raw)
        rec.update(status="success",rows=len(rows),missing_quality_sentinel=sum(bool(r["quality"]) and float(r["quality"])==9999 for r in rows),units={"dist_pc":"pc","dist_err_pc":"pc"},canonical_rows_sha256=A.sha(json.dumps(rows,sort_keys=True,separators=(",",":")).encode()))
        return rows
    except Exception as exc:
        rec.update(status="failed",error=type(exc).__name__+": "+str(exc)[:400])
        return None
    finally:
        LOG.append(rec)

def gate(rows):
    A.need(len(rows)==N,"joined DCEP row count")
    idx=A.index(rows)
    A.need(all(r["type_best_classification"]=="DCEP" for r in rows),"classification mismatch")
    A.need(A.ih(idx)==DCEP_HASH,"DCEP membership differs from second acquisition")
    return sorted(rows,key=lambda r:int(r["source_id"]))

def same_host(url,base):
    u,b=urllib.parse.urlsplit(url),urllib.parse.urlsplit(base)
    A.need(u.scheme=="https" and u.netloc==b.netloc,"unexpected UWS origin")
    return url

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

def submit_job(endpoint,params):
    # Capture the UWS creation redirect instead of downloading the redirected job page.
    request=urllib.request.Request(endpoint,data=urllib.parse.urlencode(params).encode(),headers={"User-Agent":"EAI astronomy research; UWS submission"})
    try:
        response=urllib.request.build_opener(NoRedirect()).open(request,timeout=40)
    except urllib.error.HTTPError as exc:
        if exc.code not in (302,303):raise
        response=exc
    with response as res:
        location=res.headers.get("Location")
        A.need(res.code in (201,302,303) and location,"unexpected UWS creation status: "+str(res.code))
        return same_host(urllib.parse.urljoin(endpoint+"/",location),endpoint),res.code

def job_phase(job):
    raw,_,_=read_url(job+"/phase",limit=4096)
    return raw.decode("ascii").strip().upper()

def async_join(endpoint):
    rec={"kind":"native_async_join","endpoint":endpoint,"query":R.QUERY,"expected_rows":N}
    job=None
    phase=None
    try:
        params={"REQUEST":"doQuery","LANG":"ADQL","FORMAT":"votable","MAXREC":str(N+1),"QUERY":R.QUERY}
        job,status=submit_job(endpoint,params)
        job=same_host(job.rstrip("/"),endpoint)
        A.need(job.startswith(endpoint+"/") and "/" not in job[len(endpoint)+1:],"unexpected UWS job URL")
        rec.update(job_url=job,submit_http=status)
        phase=job_phase(job)
        if phase=="PENDING":
            read_url(job+"/phase",{"PHASE":"RUN"},limit=1_000_000)
        deadline=time.monotonic()+240
        while time.monotonic()<deadline:
            phase=job_phase(job)
            if phase in ("COMPLETED","ERROR","ABORTED","UNKNOWN","HELD","SUSPENDED"):break
            time.sleep(8)
        rec["phase"]=phase
        A.need(phase=="COMPLETED","UWS not completed: "+str(phase))
        info,_,_=read_url(job,limit=1_000_000)
        xml=ET.fromstring(info)
        results=[el for el in xml.iter() if el.tag.rsplit("}",1)[-1]=="result"]
        A.need(len(results)==1,"UWS result count")
        href=results[0].attrib.get("{http://www.w3.org/1999/xlink}href")
        A.need(href,"UWS result href absent")
        url=same_host(urllib.parse.urljoin(job+"/",href),endpoint)
        raw,_,status=read_url(url)
        rec.update(http_status=status,response_bytes=len(raw),response_sha256=A.sha(raw))
        rows,units=A.decode(raw,{k:k for k in R.FIELDS})
        rows=gate(rows)
        rec.update(status="success",rows=len(rows),units=units,canonical_rows_sha256=A.sha(json.dumps(rows,sort_keys=True,separators=(",",":")).encode()))
        return rows
    except Exception as exc:
        rec.update(status="failed",error=type(exc).__name__+": "+str(exc)[:500])
        if job and job.startswith(endpoint+"/") and phase in ("PENDING","QUEUED","EXECUTING"):
            try:
                read_url(job+"/phase",{"PHASE":"ABORT"},limit=1_000_000)
                rec["abort_requested"]=True
            except Exception as exc2:
                rec["abort_error"]=str(exc2)[:200]
        return None
    finally:
        LOG.append(rec)

def datalab():
    # Parent already obtained from AIP; verify against the previous exact membership.
    parent=None
    q="SELECT "+",".join(R.C_FIELDS)+" FROM gaiadr3.vari_cepheid"
    for endpoint in [A.TAPS[0],A.TAPS[1]]:
        parent=A.tap(endpoint,q,{k:k for k in R.C_FIELDS},"cepheid_parent_native",15021)
        if parent is not None:break
    if parent is None:return None
    A.need(A.ih(A.index(parent))==PARENT_HASH,"parent membership changed")
    dcep=[r for r in parent if r["type_best_classification"]=="DCEP"]
    A.need(len(dcep)==N and A.ih(A.index(dcep))==DCEP_HASH,"DCEP parent mismatch")
    ids=sorted(A.index(dcep),key=int)
    fields=["source_id"]+R.G_FIELDS
    def batch(sub):
        query="SELECT "+",".join(fields)+" FROM gaia_dr3.gaia_source WHERE source_id IN ("+",".join(sub)+")"
        return A.tap(DATALAB,query,{k:k for k in fields},"datalab_source_batch",len(sub),sub)
    if batch(ids[:8]) is None:return None
    received=[]
    for start in range(0,N,512):
        a=batch(ids[start:start+512])
        if a is None:
            LOG.append({"kind":"datalab_completion","status":"incomplete","requested":N,"received":len(received)})
            return None
        received.extend(a)
        time.sleep(1)
    idx=A.index(received)
    A.need(set(idx)==set(ids),"Data Lab full membership mismatch")
    LOG.append({"kind":"datalab_completion","status":"success","requested":N,"received":len(idx)})
    return gate([{**r,**idx[r["source_id"]]} for r in dcep])

def tests():
    import io
    from astropy.table import Table
    h="""33- 51 I19 --- gaia-id
189-194 I6 pc d-av
196-199 I4 pc e_d-av
212-219 F8.3 --- Q
------------------------------
"""
    line=list(" "*219)
    for i,j,v in [(32,51,"1234567890123456789"),(188,194,"  3174"),(195,199," 131"),(211,219,"   1.528")]:
        line[i:j]=list(v)
    raw=(h+"".join(line)+"\n").encode()
    x=parse_mrt(raw,1)
    A.need(x==[{"source_id":"1234567890123456789","dist_pc":"3174","dist_err_pc":"131","quality":"1.528"}],"MRT exact parse")
    sentinel=list("".join(line))
    sentinel[211:219]=list("9999.   ")
    sentinel_row=parse_mrt((h+"".join(sentinel)+"\n").encode(),1)[0]
    A.need(float(sentinel_row["quality"])==9999,"documented missing-Q sentinel")
    for bad,n in [(raw,2),(raw.replace(b"pc d-av",b"km d-av"),1)]:
        try:parse_mrt(bad,n)
        except ValueError:pass
        else:raise ValueError("bad MRT accepted")
    try:gate([{"source_id":"1","type_best_classification":"DCEP"}])
    except ValueError:pass
    else:raise ValueError("partial membership accepted")
    return {"prior_preflight":A.tests(),"MRT_exact_64bit_and_units":True,"MRT_missing_Q_9999":True,"negative_row_count_units_and_membership":True}

def main():
    p=argparse.ArgumentParser();p.add_argument("--out",type=Path,required=True);a=p.parse_args()
    out=a.out;out.mkdir(parents=True,exist_ok=False)
    A.save(out/"preflight.json",tests())
    skrows=publisher()
    sk,stats=A.match_s(skrows) if skrows is not None else (None,None)
    summary={"status":"source_access_blocked","exact_Feng_reproduction":False,"raw_catalogue_archived":False,"gaia_join_complete":False,"skowron_parent":stats,"IR_status":"available" if sk is not None else "source_access_blocked"}
    rows=None
    for endpoint in ASYNC:
        rows=async_join(endpoint)
        if rows is not None:break
    if rows is None:
        try:rows=datalab()
        except Exception as exc:LOG.append({"kind":"datalab_completion","status":"failed","error":str(exc)[:400]})
    if rows is not None:
        cases={k:{"settings":s,**R.reconstruct(rows,s)} for k,s in R.SCENARIOS.items()}
        summary.update(status="candidate_reconstruction_completed",gaia_join_complete=True,parent_DCEP_rows=len(rows),cases=cases,rv_model_vs_combined=R.rv_compare(rows))
        if sk is not None:
            summary["skowron_comparison"]=A.distance_compare(rows,sk,cases["primary"])
            summary["IR_status"]="candidate_comparison_completed"
    A.save(out/"summary.json",summary)
    A.save(out/"source-access.json",{"attempts":LOG+A.LOG,"raw_catalogue_archived":False})
    files=sorted(out.glob("*.json"))
    (out/"SHA256SUMS").write_text("".join(A.sha(f.read_bytes())+"  "+f.name+"\n" for f in files))
    print("SCIENTIFIC_STATUS",summary["status"],"IR_STATUS",summary["IR_status"],flush=True)
    print(json.dumps({k:v for k,v in summary.items() if k not in ("cases","rv_model_vs_combined","skowron_comparison")}),flush=True)
    if "cases" in summary:print("PRIMARY_COUNTS",json.dumps(summary["cases"]["primary"]["counts"]),flush=True)

if __name__=="__main__":main()
