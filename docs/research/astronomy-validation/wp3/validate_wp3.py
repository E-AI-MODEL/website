"""Verify archived data identities and structural checks; no model fit."""
import csv, hashlib, json, math
from collections import defaultdict
from pathlib import Path
root=Path(__file__).resolve().parent
qa=json.loads((root/'validation.json').read_text())
def require(ok,msg):
    if not ok:
        raise ValueError(msg)
def blob(p):
    b=p.read_bytes()
    return hashlib.sha1(f"blob {len(b)}\0".encode()+b).hexdigest()
for f in qa['archived_blobs']:
    p=root/f['path']
    require(blob(p)==f['sha'],str(p)+' blob mismatch')
def read(path):
    with (root/path).open(newline='',encoding='utf-8') as f:
        return list(csv.DictReader(f))
def num(r,k):
    x=float(r[k])
    require(math.isfinite(x),k+' nonfinite')
    return x
def positive(r,*keys):
    return all(num(r,k)>0 for k in keys)
def unique(rows,*keys):
    return len(set(tuple(r[k] for k in keys) for r in rows))==len(rows)
ou=read('data/development/ou2024_table1.csv')
br=read('data/development/bovy_rix2013_table3.csv')
reid=read('data/reserved/reid2019_table1.csv')
require(len(ou)==37 and len(br)==43 and len(reid)==199,'row counts')
require(all(positive(r,'R_kpc','vc_kms','err_plus_kms','err_minus_kms','n_star') for r in ou),'Ou signs')
require(all(num(a,'R_kpc')<num(b,'R_kpc') for a,b in zip(ou,ou[1:])),'Ou order')
require(sum(int(r['n_star']) for r in ou)==33335,'Ou count sum')
require(sum(num(r,'R_kpc')<=20 for r in ou)==28,'domain')
require(unique(br,'fe_h_dex','alpha_fe_dex'),'MAP duplicates')
for r in br:
    require(abs(num(r,'R_native_kpc')+num(r,'R0_minus_R_kpc')-8)<1e-9,'R0 offset')
    require(positive(r,'Sigma_1p1_Msun_pc2','Sigma_err_Msun_pc2','Kz_over_2piG_Msun_pc2','Kz_err_over_2piG_Msun_pc2'),'Bovy errors')
def sex(s,ra):
    a,b,c=s.split(':')
    return (0<=int(a)<24 if ra else abs(int(a))<=90) and 0<=int(b)<60 and 0<=float(c)<60
require([int(r['row_id']) for r in reid]==list(range(1,200)),'row identities')
groups=defaultdict(list)
for r in reid:
    groups[r['source_id']].append(r['row_id'])
    require(sex(r['RA_J2000_hms'],True) and sex(r['Dec_J2000_dms'],False),'coordinates')
    require(positive(r,'parallax_mas','parallax_err_mas','pm_east_err_masyr','pm_north_err_masyr','v_LSR_err_kms'),'Reid uncertainties')
    for k in ('pm_east_masyr','pm_north_masyr','v_LSR_kms'):
        num(r,k)
require({k:v for k,v in groups.items() if len(v)>1}=={'G123.06-06.30':['172','173']},'dependency groups changed')
require(sum(num(r,'parallax_err_mas')/num(r,'parallax_mas')>.2 for r in reid)==31,'distance error count')
print(json.dumps({'ou':len(ou),'bovy_rix':len(br),'reid':len(reid),'reid_unique_names':len(groups),'archive_blob_and_schema_checks':'passed'}))
