"""Fetch pinned binary-only data without mirroring it. Validate bytes and grain."""
import csv, hashlib, io, math, sys, urllib.request
from pathlib import Path
BASE='https://raw.githubusercontent.com/thomasdonlon/Empirical_Model_MSP_Spindown_Accels/6cb4e31f6b2e732f5973b024634507c2e4f59988/v3/'
def fetch(name,expected):
    with urllib.request.urlopen(BASE+name, timeout=30) as response:
        data=response.read()
    actual=hashlib.sha1(f"blob {len(data)}\0".encode()+data).hexdigest()
    if actual!=expected:
        raise ValueError('Upstream bytes do not match pinned blob: '+name)
    records=list(csv.reader(io.StringIO(data.decode('utf-8'))))
    blank=0
    while records and not records[-1]:
        records.pop()
        blank+=1
    if any(not r for r in records):
        raise ValueError('Unexpected interior blank record')
    header,units,*obs=records
    if len(header)!=len(set(header)) or len(units)!=len(header):
        raise ValueError('Invalid header/units')
    return data,[dict(zip(header,row,strict=True)) for row in obs],blank
binary,obs,blank=fetch('binary_only.csv','db71bfb53b9ef4981bf01bef4dae5307cf083af3')
_,full,_=fetch('data.csv','5e15cbabd91324909e4005b967b52b435a482a68')
if len(obs)!=26 or len({r['NAME'] for r in obs})!=26 or blank!=1:
    raise ValueError('Pinned source row count/identity changed')
for r in obs:
    if not all(math.isfinite(float(r[k])) for k in ('GL','GB','DIST','DIST_ERR','ALOS_PB','ALOS_PB_ERR')):
        raise ValueError('Nonfinite required field')
    if not (0<=float(r['GL'])<360 and abs(float(r['GB']))<=90 and all(float(r[k])>0 for k in ('DIST','DIST_ERR','ALOS_PB_ERR'))):
        raise ValueError('Invalid geometry/error')
def canonical(n):
    return 'J0737-3039A/B' if n in ('J0737-3039A','J0737-3039B') else n
bymap={r['NAME']:r for r in obs}
timing=[]
for r in full:
    try:
        v=float(r['ALOS_PB'])
    except ValueError:
        continue
    if math.isfinite(v):
        timing.append(r)
if len(full)!=53 or len(timing)!=27 or {canonical(r['NAME']) for r in timing}!=set(bymap):
    raise ValueError('Full/binary source identities changed')
diff=[]
for r in timing:
    b=bymap[canonical(r['NAME'])]
    for k in b:
        if k!='NAME' and float(b[k])!=float(r[k]):
            diff.append((r['NAME'],k,b[k],r[k]))
expected=[('J1518+4904','PBDOT_ERR','2.2E-13','2.2E-14'),('J1518+4904','ALOS_PB_ERR','2.790957910','2.790869102')]
if sorted(diff)!=sorted(expected):
    raise ValueError('Unexpected differences between full and binary sources: '+repr(diff))
Path(sys.argv[1]).write_bytes(binary)
print('26 binary measurements for 27 pulsars; A/B shared measurement verified; 1 trailing blank CSV record; original bytes retained.')
print('Full catalogue: 53 rows, 27 finite binary accelerations. Compared 459 common numeric fields; 457 equal, two documented J1518+4904 uncertainty differences.')
print('Primary: binary_only.csv; J1518+4904 alternate uncertainty to be tested separately, never chosen by fit residual.')
