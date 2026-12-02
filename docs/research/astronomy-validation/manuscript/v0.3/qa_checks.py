"""Check transcribed plot data, not the original science pipeline."""
import csv
from pathlib import Path
import numpy as np
D = Path(__file__).parent / 'data'
def read(name):
    with (D / name).open() as f:
        return list(csv.DictReader(f))
def contrast(r, v):
    assert min(r) <= 10.52 and max(r) >= 14.46
    x = np.interp([10.52, 11.42, 13.50, 14.46], r, v)
    return np.mean(x[2:]) - np.mean(x[:2])
a = read('aip_primary.csv')
n = sum(float(x['n']) for x in a)
c = contrast([float(x['R_kpc']) for x in a], [float(x['vc_kms']) for x in a])
rmse = np.sqrt(np.mean([float(x['candidate_minus_published_kms'])**2 for x in read('aip_publication_residual.csv')]))
assert n == 893 and abs(c-5.486570) < .001 and abs(rmse-.626) < .001
print('AIP:', n, c, rmse)
s = read('simulation_primary.csv')
for g, count, expected in [('m12f',86767,-14.525),('m12i',53777,-2.068),('m12m',125904,-2.532),('Au6',2459344,-4.789)]:
    a = [x for x in s if x['galaxy']==g]
    n = sum(int(x['n']) for x in a)
    r = [float(x['R_kpc']) for x in a]
    cj = contrast(r,[float(x['Jeans_kms']) for x in a])
    cf = contrast(r,[float(x['force_reference_kms']) for x in a])
    assert n == count and abs(cj-cf-expected) < .002
    print(g, n, cj, cf, cj-cf)
print('Plot-data checks passed.')
# Independent plot-level calculation using archived mean-radius CSVs.
anchors=[7.49,8.48,9.50,15.21,15.88]
targets=[10.52,11.42,13.50,14.46]
def detrended(r,v,degree):
    r=np.asarray(r);v=np.asarray(v)
    assert np.all(np.diff(r)>0) and r.min()<=min(anchors+targets) and r.max()>=max(anchors+targets)
    p=np.polyfit(anchors,np.interp(anchors,r,v),degree)
    w=np.interp(targets,r,v)-np.polyval(p,targets)
    return np.mean(w[2:])-np.mean(w[:2])
a=read('aip_primary.csv');r=[float(x['R_kpc']) for x in a];v=[float(x['vc_kms']) for x in a]
assert abs(detrended(r,v,1)-7.1875953945)<.00001
assert abs(detrended(r,v,2)-6.0778098153)<.00001
s=read('simulation_primary.csv');ts=read('trend_simulation_contrasts.csv')
for row in ts[:4]:
    g=row['system'].split(' ')[0];a=[x for x in s if x['galaxy']==g];r=[float(x['R_kpc']) for x in a]
    for deg,key in [(1,'affine_delta'),(2,'quadratic_delta')]:
        c=detrended(r,[float(x['Jeans_kms']) for x in a],deg)-detrended(r,[float(x['force_reference_kms']) for x in a],deg)
        assert abs(c-float(row[key]))<.00002,(g,key,c,row[key])
b=read('spatial_contrasts.csv')
assert len(b)==7 and sum(int(x['affine_valid'])>=1800 for x in b)==2
assert sum(int(x['affine_valid']) for x in b)==12193 and sum(int(x['affine_nonpositive']) for x in b)==1
assert all(0<float(x['affine_q025'])<=float(x['affine_q50'])<=float(x['affine_q975']) for x in b)
assert sum(int(x['occupied_units']) for x in b[1:])==1069
print('Trend replay from rounded plotted aggregates and bootstrap transcription checks passed.')
