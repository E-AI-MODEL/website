"""Fetch pinned binary-only data. Write to an untracked local path."""
import csv, hashlib, io, math, sys, urllib.request
from pathlib import Path
url='https://raw.githubusercontent.com/thomasdonlon/Empirical_Model_MSP_Spindown_Accels/6cb4e31f6b2e732f5973b024634507c2e4f59988/v3/binary_only.csv'
expected='db71bfb53b9ef4981bf01bef4dae5307cf083af3'
with urllib.request.urlopen(url, timeout=30) as response:
    data=response.read()
actual=hashlib.sha1(f"blob {len(data)}\0".encode()+data).hexdigest()
if actual!=expected:
    raise ValueError('Upstream bytes do not match pinned blob')
header,units,*obs=list(csv.reader(io.StringIO(data.decode('utf-8'))))
if len(obs)!=26 or len({r[0] for r in obs})!=26:
    raise ValueError('Pinned source row count/identity changed')
for row in obs:
    r=dict(zip(header,row,strict=True))
    if not all(math.isfinite(float(r[k])) for k in ('GL','GB','DIST','DIST_ERR','ALOS_PB','ALOS_PB_ERR')):
        raise ValueError('Nonfinite required field')
    if not (0<=float(r['GL'])<360 and abs(float(r['GB']))<=90 and all(float(r[k])>0 for k in ('DIST','DIST_ERR','ALOS_PB_ERR'))):
        raise ValueError('Invalid geometry/error')
Path(sys.argv[1]).write_bytes(data)
print('26 binary rows; exact upstream blob verified. Paper count difference remains unresolved.')
