"""Post-review star-level spatial resampling; pinned AIP optical sample only."""
import argparse, hashlib, json, math, sys, platform, traceback
from pathlib import Path
import numpy as np
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/"wp5b"))
import aip_diagnostics as D
from star_diagnostics import R,A,U,I,SOURCE_HASHES,need,curve,labels

LOCKS={
  "wp5b/aip-candidate-results/summary.json": "1cb216f2161ad490ac7171fdbc61c974b78a353e",
  "wp5a/acquire_irsa.py": "9d9912a31c7c3006f3e8d753024f1e991e9cf95a",
  "wp5a/acquire_votable.py": "80c430227973b541a459143d171475c396ed0b3f",
  "wp5a/acquire_async.py": "634e48d6bc09342eb74cab30fb7c1ed5c8828eab",
  "wp5a/reconstruct.py": "526d8e35279bf0ef6c4319668719512027927558",
  "wp5b/aip_diagnostics.py": "156fe4d3ebf79dee04a5e7b75c033656bd95797a",
  "wp5b/star_diagnostics.py": "b98718069a2e3a847e29b328cd9689099798b759",
  "wp5b/native_recovery.py": "06d740a848e20da4abe9005f9dae1665d94d4186",
  "wp5a/requirements-recovery.txt": "3f6e8bdb314f6506efc9338fd25e0f11f53aaa7f",
  "wp5b/aip-candidate-results/aip-reconstruction.json": "5ed6476fb2eb5503198d33706af2eb1a5c6cb752",
  "review-followup/trend/analysis.mjs": "49f0e7d37c1f6e6a36fc29b599f6b1d54a0d5a06",
  "review-followup/trend/results.json": "e3a2e33f6771caa54a5ad39ed6c6a1160cc02b6f"
}
ANCHORS=np.array([7.49,8.48,9.50,15.21,15.88])
TARGETS=np.array([10.52,11.42,13.50,14.46])
ALL=np.array([7.49,8.48,9.50,10.52,11.42,12.50,13.50,14.46,15.21,15.88])
N=2000
SEED=20261201
KEYS=("raw","linear","quadratic","all_linear")
SECTORS=("all","negative_30_to_0","nonnegative_0_to_30")
def gitblob(p):
    b=p.read_bytes()
    return hashlib.sha1(("blob "+str(len(b))+"\0").encode()+b).hexdigest()
def load(p): return json.loads((ROOT/p).read_text())
def interp(bins,rs):
    vals=[]
    for r in rs:
        v=None
        for b in bins:
            if "vc" in b and abs(b["R"]-r)<1e-10:
                v=b["vc"];break
        if v is None:
            for a,b in zip(bins,bins[1:]):
                if "vc" in a and "vc" in b and a["edges"][1]==b["edges"][0] and a["R"]<r<b["R"]:
                    v=a["vc"]+(b["vc"]-a["vc"])*(r-a["R"])/(b["R"]-a["R"]);break
        vals.append(v)
    return np.array(vals,float)
def contrast(v):
    return float(np.mean(v[2:])-np.mean(v[:2]))
def metric(bins):
    y=interp(bins,TARGETS)
    out=dict.fromkeys(KEYS)
    if not np.all(np.isfinite(y)):return out
    out["raw"]=contrast(y)
    for name,x,degree in (("linear",ANCHORS,1),("quadratic",ANCHORS,2),("all_linear",ALL,1)):
        z=interp(bins,x)
        if np.all(np.isfinite(z)):
            coef=np.polynomial.polynomial.polyfit((x-12)/4,z,degree)
            out[name]=contrast(y-np.polynomial.polynomial.polyval((TARGETS-12)/4,coef))
    return out
def weighted_bins(a,w):
    # Independent implementation of the archived weighted curve, retaining the original
    # radial labels and estimator; extra distinct-star gate for bootstrap support.
    out=[]
    lab=labels(a)
    for j in range(6,18):
        m=(lab==j)&(w>0)
        n=int(w[m].sum()); distinct=int(m.sum())
        b={"edges":[j,j+1],"n":n,"distinct_stars":distinct}
        if n>=5 and distinct>=5:
            x=a[m];v=w[m]
            avg=lambda q: float(np.average(q,weights=v))
            rad=avg(x[:,0]);rr=avg(x[:,4]**2);pp=avg(x[:,5]**2)
            v2=pp-rr*(1-rad/R.BASE["rd"]-2*rad/R.BASE["rsigma"])
            need(np.isfinite(v2) and v2>0,"invalid Jeans square speed")
            b.update(R=rad,vc=math.sqrt(v2))
        out.append(b)
    return out
def groups(a):
    return {"all":np.ones(len(a),bool),"negative_30_to_0":(a[:,2]>=-30)&(a[:,2]<0),"nonnegative_0_to_30":(a[:,2]>=0)&(a[:,2]<=30)}
def evaluate(a,w,masks):
    z={name:metric(weighted_bins(a[m],w[m])) for name,m in masks.items()}
    neg,pos=z[SECTORS[1]],z[SECTORS[2]]
    z["sector_difference"]={k:pos[k]-neg[k] if pos[k] is not None and neg[k] is not None else None for k in KEYS}
    return z
def assign(a,side,shift):
    if side is None:return np.arange(len(a))
    theta=np.deg2rad(a[:,2])
    xy=np.column_stack((a[:,0]*np.cos(theta),a[:,0]*np.sin(theta)))
    _,lab=np.unique(np.floor((xy-shift)/side).astype(np.int64),axis=0,return_inverse=True)
    return lab
def draw_weights(lab,rng):
    k=int(lab.max())+1
    counts=np.bincount(rng.integers(0,k,size=k),minlength=k)
    return counts[lab],int(np.count_nonzero(counts))
def check_equal(a,b,msg):
    need((a is None and b is None) or (a is not None and b is not None and abs(a-b)<1e-8),msg)
def preflight():
    checks={}
    for deg in (1,2):
        bins=[{"edges":[i,i+1],"R":i+.5,"vc":240-2*(i+.5)+(0.3*(i+.5-12)**2 if deg==2 else 0)} for i in range(6,18)]
        # Polynomial interpolation at target radii is not exact for a quadratic;
        # use exact target/anchor support for the algebraic null.
        xx=sorted(set(ALL.tolist()+ANCHORS.tolist()+TARGETS.tolist()))
        exact=[{"edges":[i,i+1],"R":x,"vc":240-2*x+(0.3*(x-12)**2 if deg==2 else 0)} for i,x in enumerate(xx)]
        got=metric(exact)["linear" if deg==1 else "quadratic"]
        need(abs(got)<1e-10,"trend null")
        checks["trend_null_degree_"+str(deg)]=got
    missing=[{"edges":[8,9],"R":8.5,"vc":230},{"edges":[9,10]},{"edges":[10,11],"R":10.5,"vc":230}]
    need(not np.isfinite(interp(missing,[9.5,7.5,11.5])).any(),"gap/extrapolation")
    a=np.array([[8.2,0,0,180,0,230,0],[8.2,0,0,180,0,230,0],[10.2,0,0,180,0,230,0]])
    lab=assign(a,1,0);w,_=draw_weights(lab,np.random.default_rng(SEED))
    need(lab[0]==lab[1] and lab[0]!=lab[2] and w[0]==w[1],"cluster weights")
    need("vc" not in weighted_bins(a[:1],np.array([10]))[2],"distinct-star gate")
    checks.update(gap_and_extrapolation=True,cluster_weights=True,distinct_star_gate=True)
    return checks
# Transport recovery, 1 Dec 2026. All scientific functions below remain unchanged.
# Prefer another official archive for the small variability table, but require
# byte-normalized equality to the original parent. AIP remains the only
# astrometry provider for the pinned AIP candidate. Never retry a throttled
# origin in this execution; retain HTTP status and Retry-After where supplied.
import time
import urllib.parse
import urllib.error
from astropy import units as physical_units

BLOCKED_ORIGINS=set()
PARENT_ENDPOINTS=("https://gaia.ari.uni-heidelberg.de/tap/async",
                  "https://gea.esac.esa.int/tap-server/tap/async",
                  D.AIP_ENDPOINT)
def origin(url):
    return urllib.parse.urlsplit(url).netloc

def record_error(rec, exc, endpoint):
    rec.update(status="failed",error=type(exc).__name__+": "+str(exc)[:500])
    if isinstance(exc,urllib.error.HTTPError):
        rec["http_status"]=exc.code
        if exc.headers and exc.headers.get("Retry-After"):
            rec["retry_after"]=exc.headers["Retry-After"]
        if exc.code==429:
            BLOCKED_ORIGINS.add(origin(endpoint))
            rec["throttled_origin_not_retried"]=True

def native_table(endpoint,query,fields,expected,kind,validator):
    rec={"kind":kind,"endpoint":endpoint,"query":query,"expected_rows":expected,"status":"failed","result_attempts":[]}
    if origin(endpoint) in BLOCKED_ORIGINS:
        rec.update(status="skipped_throttled_origin")
        U.LOG.append(rec)
        return None
    job=None;phase=None
    try:
        params={"REQUEST":"doQuery","LANG":"ADQL","FORMAT":"votable","MAXREC":str(expected+1),"QUERY":query,"RUNID":"EAI_review_spatial"}
        if endpoint==D.AIP_ENDPOINT:params["QUEUE"]="5m"
        job,code=U.submit_job(endpoint,params)
        job=U.same_host(job.rstrip("/"),endpoint)
        need(job.startswith(endpoint+"/") and "/" not in job[len(endpoint)+1:],"unexpected UWS job URL")
        rec.update(job_url=job,submit_http=code)
        phase=U.job_phase(job)
        if phase=="PENDING":
            U.read_url(job+"/phase",{"PHASE":"RUN"},limit=1000000)
        deadline=time.monotonic()+360
        while time.monotonic()<deadline:
            phase=U.job_phase(job)
            if phase in ("COMPLETED","ERROR","ABORTED","UNKNOWN","HELD","SUSPENDED"):break
            time.sleep(30)
        rec["phase"]=phase
        need(phase=="COMPLETED","UWS did not complete: "+phase)
        urls=[job+"/results/result"]
        # The standard result URL is normally sufficient; only query
        # metadata on a missing/invalid transport response.
        for stage in range(2):
            for url in list(dict.fromkeys(urls)):
                if origin(endpoint) in BLOCKED_ORIGINS:return None
                if any(x["url"]==url for x in rec["result_attempts"]):continue
                detail={"url":url}
                rec["result_attempts"].append(detail)
                try:
                    raw,final,code=U.read_url(url,limit=20_000_000,timeout=60)
                    U.same_host(final,endpoint)
                    detail.update(http_status=code,bytes=len(raw),response_sha256=A.sha(raw))
                    rows,units=A.decode(raw,{k:k for k in fields})
                except Exception as exc:
                    record_error(detail,exc,endpoint)
                    if origin(endpoint) in BLOCKED_ORIGINS:
                        rec["status"]="throttled";return None
                    continue
                # A decoded complete candidate must satisfy the original
                # value, membership and unit checks before acceptance.
                try:
                    need(len(rows)==expected,"native result row count mismatch")
                    info=validator(rows,units)
                except Exception as exc:
                    record_error(detail,exc,endpoint)
                    rec.update(status="source_mismatch",error=detail["error"])
                    return None
                detail.update(status="success",rows=len(rows),units=units)
                rec.update(status="success",rows=len(rows),units=units,result_url=url,**info)
                return rows
            if stage==0:
                for location in (job,job+"/results"):
                    try:
                        raw,final,_=U.read_url(location,limit=1000000)
                        U.same_host(final,endpoint)
                        urls.extend(D.Recovery.result_urls(raw,job,U))
                        need(len(set(urls))<=12,"unexpected UWS result count")
                    except Exception as exc:
                        record_error(rec,exc,endpoint)
                        if origin(endpoint) in BLOCKED_ORIGINS:return None
        raise ValueError("no valid VOTable result")
    except Exception as exc:
        record_error(rec,exc,endpoint)
        if job and phase in ("PENDING","QUEUED","EXECUTING") and origin(endpoint) not in BLOCKED_ORIGINS:
            try:U.read_url(job+"/phase",{"PHASE":"ABORT"},limit=1000000)
            except Exception as abort:rec["abort_error"]=str(abort)[:200]
        return None
    finally:
        U.LOG.append(rec)
        print("SPATIAL_SOURCE",kind,endpoint,rec["status"],rec.get("error",""),flush=True)

def validate_parent(rows,units):
    n,h=SOURCE_HASHES["cepheid_parent_native"]
    idx=A.index(rows)
    need(len(idx)==n and A.ih(idx)==U.PARENT_HASH,"parent membership differs")
    dcep=[r for r in rows if r["type_best_classification"]=="DCEP"]
    need(len(dcep)==U.N and A.ih(A.index(dcep))==U.DCEP_HASH,"DCEP membership differs")
    canonical=A.sha(json.dumps(sorted(rows,key=lambda x:x["source_id"]),sort_keys=True,separators=(",",":")).encode())
    need(canonical==h,"original parent value hash mismatch")
    expected={k:"" for k in R.C_FIELDS}
    for k in ("pf","pf_error","p1_o","p1_o_error","p2_o"):expected[k]="d"
    for k in ("int_average_g","int_average_bp","int_average_rp","int_average_g_error","int_average_bp_error","int_average_rp_error"):expected[k]="mag"
    for k in ("average_rv","average_rv_error"):expected[k]="km/s"
    for k,v in expected.items():
        a,b=physical_units.Unit(units[k]),physical_units.Unit(v)
        need(a.is_equivalent(b) and a.to(b)==1,"parent unit scale differs: "+k)
    return {"canonical_rows_sha256":canonical}

def recover_parent():
    q="SELECT "+",".join(R.C_FIELDS)+" FROM gaiadr3.vari_cepheid"
    for endpoint in PARENT_ENDPOINTS:
        rows=native_table(endpoint,q,R.C_FIELDS,15021,"cepheid_parent_native",validate_parent)
        if rows is not None:return [r for r in rows if r["type_best_classification"]=="DCEP"]
    return None

def recover_astrometry(ids):
    def validate(rows,units):
        actual=A.index(rows)
        need(set(actual)==set(ids),"AIP astrometry ID membership")
        D.verify_units(units)
        canonical=D.canonical(actual)
        need(canonical==D.AIP_HASH,"original AIP astrometry value hash mismatch")
        return {"canonical_rows_sha256":canonical}
    if origin(D.AIP_ENDPOINT) in BLOCKED_ORIGINS:
        U.LOG.append({"kind":"aip_pinned_result_reuse","status":"skipped_throttled_origin"})
        return None
    rec={"kind":"aip_pinned_result_reuse","url":D.AIP_RESULT,"expected_rows":len(ids),"status":"failed"}
    try:
        raw,final,code=U.read_url(D.AIP_RESULT,limit=20_000_000,timeout=60)
        U.same_host(final,D.AIP_ENDPOINT)
        rec.update(http_status=code,bytes=len(raw),response_sha256=A.sha(raw))
        rows,units=A.decode(raw,{k:k for k in I.FIELDS})
    except Exception as exc:
        record_error(rec,exc,D.AIP_ENDPOINT)
        U.LOG.append(rec)
    else:
        try:
            need(len(rows)==len(ids),"pinned result row count")
            rec.update(status="success",rows=len(rows),units=units,**validate(rows,units))
            return A.index(rows)
        except Exception as exc:
            record_error(rec,exc,D.AIP_ENDPOINT)
            raise
        finally:U.LOG.append(rec)
    if origin(D.AIP_ENDPOINT) in BLOCKED_ORIGINS:return None
    q="SELECT "+", ".join("g."+f+" AS "+f for f in I.FIELDS)+" FROM gaiadr3.vari_cepheid AS c JOIN gaiadr3.gaia_source AS g ON c.source_id=g.source_id WHERE c.type_best_classification='DCEP' ORDER BY g.source_id"
    rows=native_table(D.AIP_ENDPOINT,q,I.FIELDS,len(ids),"native_astrometry_join",validate)
    return A.index(rows) if rows is not None else None

def retrieve():
    dcep=recover_parent()
    need(dcep is not None,"variability parent access failed")
    n,h=SOURCE_HASHES["cepheid_parent_native"]
    logs=[r for r in A.LOG+U.LOG if r.get("kind")=="cepheid_parent_native" and r.get("status")=="success"]
    need(bool(logs) and all(r.get("rows")==n and r.get("canonical_rows_sha256")==h for r in logs),"changed variability values")
    ids=sorted(A.index(dcep),key=int)
    actual=recover_astrometry(ids)
    need(actual is not None,"pinned AIP access failed")
    need(set(actual)==set(ids) and D.canonical(actual)==D.AIP_HASH,"changed AIP astrometry values")
    rows=U.gate([{**r,**actual[r["source_id"]]} for r in dcep])
    selected={}
    for r in A.non_distance(rows,R.BASE):
        d=R.distance(r,R.BASE["mode"])
        if not np.isfinite(d) or d<=0:continue
        x=R.transform(r,d,R.BASE)
        if A.accepted(x,R.BASE):selected[r["source_id"]]=x
    old=load("wp5b/aip-candidate-results/aip-reconstruction.json")["cases"]["primary"]
    need(len(selected)==899 and A.ih(selected)==old["selected_id_sha256"],"selected membership mismatch")
    a=A.matrix([selected[k] for k in sorted(selected,key=int)])
    need(int(((a[:,0]>=6)&(a[:,0]<18)).sum())==893,"radial membership mismatch")
    return a,{"astrometry_canonical_hash":D.canonical(actual),"parent_canonical_hash":h,"selected_id_sha256":A.ih(selected),"joined":len(rows),"selected":len(a),"within_6_to_18":893}
def replay(a,masks):
    archived=load("wp5b/aip-candidate-results/summary.json")["azimuth_primary_optical"]
    prior=load("review-followup/trend/results.json")
    expected={x["name"]:x["estimate"] for x in prior["rows"] if x["family"]=="sector"}
    n=0
    for name,m in masks.items():
        b=weighted_bins(a[m],np.ones(int(m.sum()),dtype=int))
        orig=archived[name]["bins"]
        for x,y in zip(b,orig):
            need(x["edges"]==y["edges"] and x["n"]==y["n"],"archived bin count mismatch")
            for k in ("R","vc"):check_equal(x.get(k),y.get(k),"archived bin "+k)
            n+=1
        for k,v in metric(b).items():check_equal(v,expected[name][k],"archived contrast "+name+" "+k)
    return n
def summarize(records,baseline):
    out={}
    for name in baseline:
        out[name]={}
        for k,estimate in baseline[name].items():
            v=np.array([r[name][k] for r in records if r[name][k] is not None],float)
            fraction=len(v)/len(records)
            out[name][k]={"estimate":estimate,"valid":len(v),"total":len(records),"support_fraction":fraction,
                "interval_eligible":estimate is not None and fraction>=.9,
                "conditional_percentiles":np.quantile(v,[.025,.5,.975]).tolist() if len(v) else None,
                "conditional_fraction_le_zero":float(np.mean(v<=0)) if len(v) else None}
    return out
def analyze(a):
    masks=groups(a);base=evaluate(a,np.ones(len(a),int),masks)
    checks=replay(a,masks)
    schemes=[("iid",None,0)]+[(f"block_{s:g}_shift_{f:g}",s,s*f) for s in (.5,1,2) for f in (0,.5)]
    summary={}; draws={}
    for i,(name,side,shift) in enumerate(schemes):
        lab=assign(a,side,shift);k=int(lab.max())+1
        rng=np.random.default_rng(SEED+i)
        rec=[];ns=[];distinct=[];cells=[]
        for _ in range(N):
            w,ncell=draw_weights(lab,rng)
            rec.append(evaluate(a,w,masks))
            ns.append(int(w.sum()));distinct.append(int(np.count_nonzero(w)));cells.append(ncell)
        loo=[]
        if side is not None:
            for j in range(k):loo.append(evaluate(a,(lab!=j).astype(int),masks))
        lever={}
        if loo:
            for g in base:
                lever[g]={}
                for key in KEYS:
                    v=[x[g][key] for x in loo if x[g][key] is not None]
                    lever[g][key]={"valid":len(v),"total":k,"range":[min(v),max(v)] if v else None}
        occupancy=np.bincount(lab)
        summary[name]={"side_kpc":side,"origin_shift_kpc":shift,"seed":SEED+i,"occupied_cells":k,
            "occupancy_min_median_max":[int(occupancy.min()),float(np.median(occupancy)),int(occupancy.max())],
            "draw_star_count_quantiles":np.quantile(ns,[0,.5,1]).tolist(),
            "draw_distinct_star_quantiles":np.quantile(distinct,[0,.5,1]).tolist(),
            "draw_distinct_cell_quantiles":np.quantile(cells,[0,.5,1]).tolist(),
            "results":summarize(rec,base),"leave_one_cell_out":lever}
        draws[name]=rec
        print("SCHEME",name,json.dumps({"cells":k,"all":summary[name]["results"]["all"],"sector_difference":summary[name]["results"]["sector_difference"]}),flush=True)
    return {"baseline":base,"archived_bins_replayed":checks,"schemes":summary},draws
def main():
    parser=argparse.ArgumentParser();parser.add_argument("--out",type=Path,required=True);parser.add_argument("--test-only",action="store_true");args=parser.parse_args()
    out=args.out;out.mkdir(parents=True,exist_ok=False)
    summary={"status":"execution_error","raw_catalogue_archived":False,"versions":{"python":platform.python_version(),"numpy":np.__version__}}
    try:
        for path,sha in LOCKS.items():need(gitblob(ROOT/path)==sha,"locked source changed: "+path)
        summary["preflight"]=preflight()
        if args.test_only:summary["status"]="synthetic_preflight_passed";return
        a,source=retrieve();summary["source"]=source
        result,draws=analyze(a);summary.update(result,status="spatial_resampling_completed")
        A.save(out/"draws.json",draws)
    except Exception as e:
        summary["error"]=type(e).__name__+": "+str(e)[:600]
        raise
    finally:
        A.save(out/"summary.json",summary)
        A.save(out/"source-access.json",{"attempts":I.LOG+U.LOG+A.LOG,"raw_catalogue_archived":False})
        files=sorted(out.glob("*.json"))
        (out/"SHA256SUMS").write_text("".join(A.sha(f.read_bytes())+"  "+f.name+"\n" for f in files))
        print("SPATIAL_STATUS",summary["status"],flush=True)
if __name__=="__main__":main()
