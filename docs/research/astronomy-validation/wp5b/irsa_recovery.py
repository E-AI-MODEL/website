"""Transport-only recovery. All scientific membership and source-value gates stay in star_diagnostics."""
import concurrent.futures
import json
import time

def direct(ids,I,A,kind):
    # The predicate is generated solely from validated exact int64 IDs; query
    # bodies are not archived. A.tap validates response count and ID membership.
    A.need(len(set(ids))==len(ids) and all(A.valid_id(k) for k in ids),"invalid direct IDs")
    query="SELECT "+", ".join("g."+f+" AS "+f for f in I.FIELDS)+" FROM gaia_dr3_source AS g WHERE g.source_id IN ("+",".join(ids)+") ORDER BY g.source_id"
    return A.tap(I.ENDPOINT,query,{k:k for k in I.FIELDS},kind,len(ids),ids)

def acquire(ids,I,A):
    A.need(len(ids)==13077 and len(set(ids))==len(ids),"incomplete source request")
    # Repeat only the previously successful transport first; bounded requests.
    for delay in (0,5,15):
        if delay:time.sleep(delay)
        pilot=I.request(ids[:8],60)
        if pilot is not None:
            actual=I.request(ids,240)
            if actual is not None:return actual
            break
        last=I.LOG[-1]
        if last.get("http_status") not in ("000","429","500","502","503","504") and last.get("curl_exit")==0:
            break
    # Same IRSA catalogue, alternate transport: no TAP_UPLOAD dependency.
    # No mixed incomplete upload/predicate results. Pilot is transport only.
    if direct(ids[:8],I,A,"irsa_predicate_pilot") is None:return None
    chunks=[ids[j:j+1000] for j in range(0,len(ids),1000)]
    actual={}
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        for j in range(0,len(chunks),2):
            futures=[pool.submit(direct,c,I,A,"irsa_predicate_batch") for c in chunks[j:j+2]]
            pieces=[future.result() for future in futures]
            if any(piece is None for piece in pieces):
                I.LOG.append({"kind":"irsa_exact_predicate_join","status":"incomplete","expected_rows":len(ids),"rows":len(actual),"completed_batches":j})
                return None
            for piece in pieces:
                for k,r in A.index(piece).items():
                    A.need(k not in actual,"duplicate across predicate batches")
                    actual[k]=r
    A.need(set(actual)==set(ids),"predicate join membership mismatch")
    ordered=[actual[k] for k in sorted(actual,key=int)]
    I.LOG.append({"kind":"irsa_exact_predicate_join","endpoint":I.ENDPOINT,"status":"success","rows":len(actual),"requested_ids_sha256":A.ih(ids),"canonical_rows_sha256":A.sha(json.dumps(ordered,sort_keys=True,separators=(",",":")).encode()),"batches":len(chunks),"batch_size":1000,"concurrency":2})
    return actual
