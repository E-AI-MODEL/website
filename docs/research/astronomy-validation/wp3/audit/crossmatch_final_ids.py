"""Lossless exact set intersections, only for verified final DR3 source lists."""
import csv, hashlib, itertools, json, re, sys
from pathlib import Path
EXPECTED={'poder2023':665660,'ou2024':33335,'feng2026':903}

def idset(path,column,expected_count,sha256):
    path=Path(path)
    if hashlib.sha256(path.read_bytes()).hexdigest()!=sha256:
        raise ValueError('source hash mismatch')
    ids=set()
    with path.open(encoding='utf-8-sig',newline='') as f:
        reader=csv.DictReader(f)
        if not reader.fieldnames or column not in reader.fieldnames:
            raise ValueError('source_id column missing')
        for row in reader:
            s=row[column]
            if s is None or not re.fullmatch(r'[1-9][0-9]{0,18}',s.strip()) or int(s)>=2**63:
                raise ValueError('invalid or rounded source_id')
            v=int(s)
            if v in ids: raise ValueError('duplicate source_id')
            ids.add(v)
    if len(ids)!=expected_count: raise ValueError('not expected final sample count')
    return ids

def intersections(sets):
    keys=sorted(sets)
    return {'counts':{k:len(sets[k]) for k in keys},'pairwise':{'__'.join((a,b)):len(sets[a]&sets[b]) for a,b in itertools.combinations(keys,2)},'triple':len(set.intersection(*(sets[k] for k in keys)))}

def run(manifest_path):
    p=Path(manifest_path)
    spec=json.loads(p.read_text())
    if set(spec)!=set(EXPECTED): raise ValueError('require all three final catalogues')
    sets={}
    for k,item in spec.items():
        if item['release']!='Gaia DR3' or item['scope']!='author_final_verified' or not item['membership_evidence'].strip():
            raise ValueError('final source membership not verified: '+k)
        sets[k]=idset(p.parent/item['path'],item['source_id_column'],EXPECTED[k],item['sha256'])
    return {'status':'exact_intersections_of_supplied_verified_final_lists','result':intersections(sets),'limitation':'Shared instrument/calibration/model errors remain even if no IDs overlap. Manifest attestation and exact source membership require human/source verification.'}

if __name__=='__main__': print(json.dumps(run(sys.argv[1]),indent=2))
