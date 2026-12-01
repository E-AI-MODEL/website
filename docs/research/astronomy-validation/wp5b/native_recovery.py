"""Read the same Gaia DR3 scalar columns from the official AIP/ESA TAP services.
No partial joins, no mixing of providers, no relaxation of the WP5a value hash.
"""
import json
import time
import urllib.parse
import xml.etree.ElementTree as ET

ENDPOINTS=[("https://gaia.aip.de/tap/async","5m"),("https://gea.esac.esa.int/tap-server/tap/async",None)]
def result_urls(raw,job,U):
    # A UWS response may expose more than one serialization of one result.
    # Accept only same-origin links, verify the actual table afterwards.
    root=ET.fromstring(raw); urls=[]
    for el in root.iter():
        if el.tag.rsplit("}",1)[-1]!="result":continue
        href=el.attrib.get("{http://www.w3.org/1999/xlink}href") or el.attrib.get("href")
        if href:
            url=urllib.parse.urljoin(job.rstrip("/")+"/",href)
            try:url=U.same_host(url,job)
            except ValueError:continue
            if url not in urls:urls.append(url)
    return urls

def tests(U):
    job="https://gaia.aip.de/tap/async/example"
    raw=b'<job xmlns:xlink="http://www.w3.org/1999/xlink"><results><result id="csv" xlink:href="results/csv"/><result id="result" xlink:href="results/result"/><result id="duplicate" xlink:href="results/result"/><result id="external" xlink:href="https://example.com/result"/></results></job>'
    if result_urls(raw,job,U)!=[job+"/results/csv",job+"/results/result"]:raise ValueError("UWS result URL parser")
    if result_urls(b"<job/>",job,U)!=[]:raise ValueError("empty result listing")
    return {"multiple_formats_deduplicated":True,"external_origin_rejected":True,"empty_listing_supported":True}

def acquire_one(ids,I,A,U,endpoint,queue):
    query="SELECT "+", ".join("g."+f+" AS "+f for f in I.FIELDS)+" FROM gaiadr3.vari_cepheid AS c JOIN gaiadr3.gaia_source AS g ON c.source_id=g.source_id WHERE c.type_best_classification='DCEP' ORDER BY g.source_id"
    params={"REQUEST":"doQuery","LANG":"ADQL","FORMAT":"votable","MAXREC":str(len(ids)+1),"QUERY":query,"RUNID":"EAI_WP5b_DR3"}
    if queue:params["QUEUE"]=queue
    rec={"kind":"native_astrometry_join","endpoint":endpoint,"queue":queue,"query":query,"expected_rows":len(ids),"requested_ids_sha256":A.ih(ids),"status":"failed","result_attempts":[]}
    job=None;phase=None
    try:
        job,status=U.submit_job(endpoint,params)
        job=U.same_host(job.rstrip("/"),endpoint)
        A.need(job.startswith(endpoint+"/") and "/" not in job[len(endpoint)+1:],"unexpected UWS job URL")
        rec.update(job_url=job,submit_http=status)
        phase=U.job_phase(job)
        if phase=="PENDING":
            U.read_url(job+"/phase",{"PHASE":"RUN"},limit=1000000)
        deadline=time.monotonic()+360
        while time.monotonic()<deadline:
            phase=U.job_phase(job)
            if phase in ("COMPLETED","ERROR","ABORTED","UNKNOWN","HELD","SUSPENDED"):break
            time.sleep(30)
        rec["phase"]=phase
        A.need(phase=="COMPLETED","UWS not completed: "+str(phase))
        urls=[]
        for path in (job,job+"/results"):
            try:
                raw,final,status=U.read_url(path,limit=1000000)
                U.same_host(final,endpoint)
                rec.setdefault("metadata",[]).append({"path":path,"http_status":status,"sha256":A.sha(raw),"bytes":len(raw)})
                urls.extend(result_urls(raw,job,U))
            except Exception as e:
                rec.setdefault("metadata_errors",[]).append({"path":path,"error":type(e).__name__+": "+str(e)[:250]})
        # The standard TAP result path is attempted even when the listing is
        # empty. Full VOTable content and exact membership are always checked.
        urls=list(dict.fromkeys([job+"/results/result"]+urls))
        A.need(len(urls)<=12,"unexpected number of result formats")
        for url in urls:
            detail={"url":url}
            try:
                raw,final,status=U.read_url(url,limit=20_000_000,timeout=60)
                U.same_host(final,endpoint)
                detail.update(http_status=status,bytes=len(raw),response_sha256=A.sha(raw))
                rows,units=A.decode(raw,{k:k for k in I.FIELDS})
                actual=A.index(rows)
                detail.update(rows=len(actual),units=units)
                A.need(set(actual)==set(ids),"native result ID membership mismatch")
                ordered=[actual[k] for k in sorted(actual,key=int)]
                canonical=A.sha(json.dumps(ordered,sort_keys=True,separators=(",",":")).encode())
                rec.update(status="success",rows=len(actual),canonical_rows_sha256=canonical,units=units,result_url=url)
                detail["status"]="success"
                rec["result_attempts"].append(detail)
                return actual
            except Exception as exc:
                detail.update(status="failed",error=type(exc).__name__+": "+str(exc)[:300])
                rec["result_attempts"].append(detail)
        raise ValueError("no complete valid VOTable among UWS result URLs")
    except Exception as exc:
        rec["error"]=type(exc).__name__+": "+str(exc)[:500]
        if job and job.startswith(endpoint+"/") and phase in ("PENDING","QUEUED","EXECUTING"):
            try:
                U.read_url(job+"/phase",{"PHASE":"ABORT"},limit=1000000)
                rec["abort_requested"]=True
            except Exception as e:rec["abort_error"]=str(e)[:200]
        return None
    finally:
        U.LOG.append(rec)
        print("NATIVE",endpoint,rec["status"],rec.get("error",""),flush=True)

def acquire(ids,I,A,U):
    A.need(len(ids)==13077 and len(set(ids))==len(ids) and all(A.valid_id(k) for k in ids),"invalid full parent IDs")
    U.LOG.append({"kind":"native_recovery_preflight","status":"passed","checks":tests(U)})
    for endpoint,queue in ENDPOINTS:
        actual=acquire_one(ids,I,A,U,endpoint,queue)
        if actual is not None:return actual
    return None
