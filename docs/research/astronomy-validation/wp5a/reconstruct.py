"""WP5a: reproducible candidate of Feng's measurement pipeline, not their exact sample."""
import argparse, csv, hashlib, io, json, math, platform, re, urllib.parse, urllib.request
from pathlib import Path
import numpy as np

# Frozen choices: Feng 2026 sections 2-3; Ripepi 2023 Table 3, W=G-1.90(BP-RP).
R0, Z0 = 8.275, .025
K = 4.740470463533349
ROT = np.array([[-.0548755604162154,-.8734370902348850,-.4838350155487132],[.4941094278755837,-.4448296299600112,.7469822444972189],[-.8676661490190047,-.1980763734312015,.4559837761750669]])
PW = {'FUNDAMENTAL':(-2.744,-3.391,'pf'), 'FIRST_OVERTONE':(-3.224,-3.588,'p1_o')}
# Approximate exclusion caps, NOT published Feng masks. ICRS deg: RA, Dec, radius.
MASKS = [(80.894,-69.756,12.),(13.187,-72.829,6.),(10.685,41.269,3.),(23.462,30.660,2.)]
BASE = dict(mask=1.,epoch=8,mode='single',distance_scale=1.,wedge=30.,wedge_frame='gc',solar_v=250.2,rd=4.,rsigma=27.3,drift=True,tilt=False)
SCENARIOS = {'primary':BASE}
for k,vals in {'mask':[0.,.5,1.5],'epoch':[7,10],'mode':['multi_first'],'distance_scale':[.93,1.07],'wedge':[20.,45.,180.],'wedge_frame':['heliocentric'],'solar_v':[240.2,260.2],'rd':[3.,5.],'rsigma':[8.],'drift':[False],'tilt':[True]}.items():
    for i,v in enumerate(vals,1):SCENARIOS[f'{k}_{i}']={**BASE,k:v}
C_FIELDS = 'source_id type_best_classification mode_best_classification multi_mode_best_classification pf pf_error p1_o p1_o_error p2_o int_average_g int_average_bp int_average_rp int_average_g_error int_average_bp_error int_average_rp_error average_rv average_rv_error num_clean_epochs_rv'.split()
G_FIELDS = 'ra dec l b ruwe parallax parallax_error pmra pmdec pmra_error pmdec_error pmra_pmdec_corr radial_velocity radial_velocity_error rv_nb_transits rv_method_used'.split()
FIELDS=C_FIELDS+G_FIELDS
JOIN=" FROM gaiadr3.vari_cepheid AS c JOIN gaiadr3.gaia_source AS g ON c.source_id=g.source_id WHERE c.type_best_classification='DCEP'"
QUERY='SELECT '+', '.join([f'c.{k} AS {k}' for k in C_FIELDS]+[f'g.{k} AS {k}' for k in G_FIELDS])+JOIN+' ORDER BY c.source_id'
COUNT='SELECT COUNT(*) AS n'+JOIN
ENDPOINTS=['https://gea.esac.esa.int/tap-server/tap/sync','https://gaia.aip.de/tap/sync','https://gaia.ari.uni-heidelberg.de/tap/sync']
FENG_R=np.array([6.58,7.49,8.48,9.50,10.52,11.42,12.50,13.50,14.46,15.21,15.88,17.58])
FENG_V=np.array([242.92,239.31,236.54,232.36,229.97,233.57,233.38,237.05,237.11,237.00,231.03,224.03])

def need(ok,msg):
    if not ok:raise ValueError(msg)
def sha(b):return hashlib.sha256(b).hexdigest()
def save(p,x):Path(p).write_text(json.dumps(x,indent=2,allow_nan=False)+'\n')
def parse(raw,fields):
    text=raw.decode('utf-8-sig')
    r=csv.DictReader(io.StringIO(text),strict=True)
    need(r.fieldnames is not None and set(k.lower() for k in r.fieldnames)==set(fields) and len(r.fieldnames)==len(fields),'wrong TAP CSV header')
    rows=[]
    for row in r:
        need(None not in row and all(v is not None for v in row.values()),'truncated or extra CSV field')
        rows.append({k.lower():v.strip() for k,v in row.items()})
    return rows
def fetch(url,query):
    params=urllib.parse.urlencode(dict(REQUEST='doQuery',LANG='ADQL',FORMAT='csv',MAXREC=20000,QUERY=query)).encode()
    req=urllib.request.Request(url,data=params,headers={'User-Agent':'EAI astronomy research WP5a (public Gaia scalar query)'})
    with urllib.request.urlopen(req,timeout=45) as f:
        raw=f.read(12000001)
        need(len(raw)<=12000000,'response exceeds bound')
        return raw,{'url':f.geturl(),'content_type':f.headers.get('Content-Type'),'bytes':len(raw),'sha256':sha(raw)}
def acquire(out):
    attempts=[]
    for url in ENDPOINTS:
        try:
            raw,meta=fetch(url,COUNT);counts=parse(raw,['n']);need(len(counts)==1,'count response')
            n=int(counts[0]['n']);need(1000<n<=15021,'unexpected parent count')
            raw,detail=fetch(url,QUERY);rows=parse(raw,FIELDS)
            need(len(rows)==n,'incomplete joined DCEP response')
            ids=[r['source_id'] for r in rows]
            need(all(re.fullmatch(r'[0-9]+',v) and 0<int(v)<2**63 for v in ids) and len(set(ids))==n,'invalid or duplicate IDs')
            need(all(r['type_best_classification']=='DCEP' for r in rows),'unexpected classification')
            rows.sort(key=lambda r:int(r['source_id']))
            attempts.append(dict(endpoint=url,status='success',count=meta,data=detail,rows=n,source_id_sha256=id_hash(rows),canonical_rows_sha256=sha(json.dumps(rows,sort_keys=True,separators=(',',':')).encode())))
            save(out/'source-access.json',dict(status='acquired_candidate_parent',query=QUERY,count_query=COUNT,attempts=attempts,raw_catalogue_archived=False))
            return rows
        except Exception as exc:
            attempts.append(dict(endpoint=url,status='failed',error=type(exc).__name__+': '+str(exc)[:500]))
            print('SOURCE FAILURE',url,type(exc).__name__,str(exc)[:300],flush=True)
    save(out/'source-access.json',dict(status='blocked',query=QUERY,count_query=COUNT,attempts=attempts,raw_catalogue_archived=False))
    return None
def id_hash(rows):return sha(('\n'.join(sorted((r['source_id'] for r in rows),key=int))+'\n').encode())
def val(r,k):
    try:return float(r[k])
    except (ValueError,TypeError,KeyError):return np.nan
def xyz_basis(ra,dec):
    a,b=np.deg2rad([ra,dec]);ca,sa,cb,sb=np.cos(a),np.sin(a),np.cos(b),np.sin(b)
    return np.array([[ca*cb,sa*cb,sb],[-sa,ca,0],[-ca*sb,-sa*sb,cb]])
def masked(r,scale):
    n=xyz_basis(val(r,'ra'),val(r,'dec'))[0]
    return any(n@xyz_basis(a,b)[0]>np.cos(np.deg2rad(rad*scale)) for a,b,rad in MASKS) if scale>0 else False
def distance(r,mode):
    m=r['mode_best_classification'].upper()
    if m=='MULTI' and mode=='multi_first':
        m='FUNDAMENTAL' if val(r,'pf')>0 else 'FIRST_OVERTONE'
    if m not in PW:return np.nan
    a,b,key=PW[m];p=val(r,key);g,bp,rp=[val(r,k) for k in ('int_average_g','int_average_bp','int_average_rp')]
    if not np.all(np.isfinite([p,g,bp,rp])) or p<=0:return np.nan
    w=g-1.90*(bp-rp);M=a+b*np.log10(p)
    return float(10**((w-M-10)/5)) # kpc

def transform(r,d,s):
    b=xyz_basis(val(r,'ra'),val(r,'dec'))@ROT.T
    n=b[0];hel=np.array([val(r,'radial_velocity'),K*d*val(r,'pmra'),K*d*val(r,'pmdec')])@b
    alpha=np.arctan2(Z0,R0) if s['tilt'] else 0.
    c,t=np.cos(alpha),np.sin(alpha);T=np.array([[-c,0,-t],[0,1,0],[-t,0,c]])
    pos=np.array([R0,0,Z0])+T@n*d
    v=T@(hel+np.array([11.1,s['solar_v'],7.9]))
    x,y,z=pos;R=np.hypot(x,y);phi=np.rad2deg(np.arctan2(y,x));l=np.rad2deg(np.arctan2(n[1],n[0]))%360
    vr=(v[0]*x+v[1]*y)/R;vp=(-v[0]*y+v[1]*x)/R
    return np.array([R,z,phi,l,vr,vp,v[2]])
def vc(R,vr,vp,s):
    a=np.mean(vp**2);b=np.mean(vr**2);term=1-R/s['rd']-2*R/s['rsigma']
    return float(np.sqrt(a-b*term)) if s['drift'] else float(np.sqrt(a))
def summarize_bins(a,s,seed=20261130):
    rng=np.random.default_rng(seed);bins=[]
    for i in range(6,18):
        x=a[(a[:,0]>=i)&(a[:,0]<i+1)] if len(a) else np.empty((0,7))
        b={'edges':[i,i+1],'n':len(x)}
        if len(x)>=5:
            R=float(x[:,0].mean());v=vc(R,x[:,4],x[:,5],s)
            draws=[]
            for _ in range(100):
                z=x[rng.integers(0,len(x),len(x))];draws.append(vc(float(z[:,0].mean()),z[:,4],z[:,5],s))
            draws=np.array(draws)
            b.update(R=R,vc=v,mean_vphi=float(x[:,5].mean()),rms_vphi=float(np.sqrt(np.mean(x[:,5]**2))),rms_vr=float(np.sqrt(np.mean(x[:,4]**2))),bootstrap_sd=float(draws.std(ddof=1)),bootstrap_mad=float(1.4826*np.median(abs(draws-np.median(draws)))))
        bins.append(b)
    good=[b for b in bins if 'vc' in b];comparison=[]
    for R,V in zip(FENG_R,FENG_V):
        for b,c in zip(good,good[1:]):
            if b['R']<=R<=c['R'] and c['edges'][0]==b['edges'][1]:
                p=float(np.interp(R,[b['R'],c['R']],[b['vc'],c['vc']]))
                comparison.append({'published_R':float(R),'candidate_interpolated_vc':p,'difference':p-float(V)});break
    fit=None
    if len(good)>=3 and all(b['rms_vr']>0 for b in good):
        slope,intercept=np.polyfit([b['R'] for b in good],np.log([b['rms_vr'] for b in good]),1)
        fit={'log_rms_slope_per_kpc':float(slope),'R_sigma_kpc':float(-1/slope) if slope<0 else None,'method':'unweighted log-linear diagnostic, not published fit'}
    return {'bins':bins,'bins_with_at_least_5':len(good),'interpolation_diagnostic':comparison,'interpolation_RMSE':float(np.sqrt(np.mean([r['difference']**2 for r in comparison]))) if comparison else None,'dispersion_fit':fit}
def reconstruct(rows,s):
    counts={'joined_DCEP':len(rows)};used=rows
    steps=[('after_sky_mask',lambda r:not masked(r,s['mask'])),('after_ruwe',lambda r:val(r,'ruwe')<1.4),('after_RV',lambda r:np.isfinite(val(r,'radial_velocity'))),('after_epoch',lambda r:val(r,'rv_nb_transits')>=s['epoch'])]
    for k,f in steps:used=[r for r in used if f(r)];counts[k]=len(used)
    d=[(r,distance(r,s['mode'])*s['distance_scale']) for r in used]
    d=[(r,v) for r,v in d if np.isfinite(v) and v>0 and all(np.isfinite(val(r,k)) for k in ('ra','dec','pmra','pmdec','radial_velocity'))]
    counts['after_supported_PW_and_6D']=len(d)
    a=np.array([transform(r,v,s) for r,v in d]).reshape(-1,7);ids=[r for r,v in d]
    for label,mask in [('after_R_gt_6',lambda a:a[:,0]>6),('after_wedge',lambda a:abs(a[:,2] if s['wedge_frame']=='gc' else a[:,3]-180)<=s['wedge']),('after_z',lambda a:abs(a[:,1])<=.5),('after_vz',lambda a:abs(a[:,6])<=100)]:
        ok=mask(a);a=a[ok];ids=[r for r,k in zip(ids,ok) if k];counts[label]=len(ids)
    counts['within_6_to_18']=int(np.sum((a[:,0]>=6)&(a[:,0]<18)))
    return {'counts':counts,'selected_id_sha256':id_hash(ids),**summarize_bins(a,s)}
def rv_compare(rows):
    r=[x for x in rows if not masked(x,1.) and val(x,'ruwe')<1.4 and np.all(np.isfinite([val(x,'radial_velocity'),val(x,'average_rv')]))]
    results={}
    for epoch_field in ('rv_nb_transits','num_clean_epochs_rv'):
        for label,pred in [('exactly_7',lambda n:n==7),('at_least_8',lambda n:n>=8)]:
            a=np.array([val(x,'radial_velocity')-val(x,'average_rv') for x in r if pred(val(x,epoch_field))]);results[epoch_field+'_'+label]={'n':len(a),'mean_difference':float(a.mean()) if len(a) else None,'sd':float(a.std(ddof=1)) if len(a)>1 else None,'median_difference':float(np.median(a)) if len(a) else None,'robust_sd':float(1.4826*np.median(abs(a-np.median(a)))) if len(a) else None}
    return results

def tests():
    need(len(SCENARIOS)==20,'scenario count')
    need(np.max(abs(ROT@ROT.T-np.eye(3)))<1e-12,'rotation matrix')
    row={k:'' for k in FIELDS};row.update(source_id='1234567890123456789',type_best_classification='DCEP',mode_best_classification='FUNDAMENTAL',pf='10',int_average_g='9.865',int_average_bp='10.865',int_average_rp='9.865',ruwe='1.0',rv_nb_transits='8')
    # W=7.965, M=-6.135, distance modulus=14.1.
    need(abs(distance(row,'single')-10**(.82))<1e-11,'distance modulus')
    # Construct a known anticentre position and GC circular velocity by inverse projection.
    n=ROT.T@np.array([-1.,0.,0.]);ra=np.rad2deg(np.arctan2(n[1],n[0]))%360;dec=np.rad2deg(np.arcsin(n[2]));b=xyz_basis(ra,dec)@ROT.T
    hel=np.array([-11.1,230.-250.2,-7.9]);rv,pe,pn=hel@b.T
    row.update(ra=str(ra),dec=str(dec),radial_velocity=str(rv),pmra=str(pe/(K*2)),pmdec=str(pn/(K*2)))
    want=np.array([R0+2,Z0,0,180,0,230,0]);got=transform(row,2.,BASE)
    need(np.max(abs(got-want))<1e-10,'position or velocity sign')
    need(abs(vc(10,np.array([0.,0.]),np.array([230.,230.]),BASE)-230)<1e-12,'cold circular recovery')
    s={**BASE,'drift':False};need(abs(vc(10,np.array([20.,-20.]),np.array([230.,230.]),s)-230)<1e-12,'no drift')
    need(abs(vc(10,np.array([20.,-20.]),np.array([230.,230.]),BASE)**2-(230**2-400*(1-10/4-20/27.3)))<1e-8,'Jeans correction')
    raw=(','.join(FIELDS)+'\n'+','.join(row[k] for k in FIELDS)+'\n').encode();p=parse(raw,FIELDS);need(p[0]['source_id']==row['source_id'],'64-bit ID precision')
    for bad in [b'<html>Error</html>',raw+b'1,2\n',raw+b'1,'*len(FIELDS)+b'2\n']:
        try:parse(bad,FIELDS)
        except (ValueError,csv.Error):pass
        else:raise ValueError('malformed TAP accepted')
    a=np.tile(want,(20,1));a[:,0]=8.5;a[:,4]=0;a[:,5]=230
    b=summarize_bins(a,BASE);need(b['bins'][2]['n']==20 and abs(b['bins'][2]['vc']-230)<1e-12 and b['bins'][2]['bootstrap_sd']<1e-10,'bin/bootstrap')
    return {'status':'passed','cases':['scenario_count','rotation','distance_modulus','inverse_projection','cold_circular','no_drift','jeans','integer_id','three_bad_CSVs','bin_bootstrap'],'max_synthetic_projection_abs_error':float(np.max(abs(got-want)))}
def main():
    ap=argparse.ArgumentParser();ap.add_argument('--out',type=Path,required=True);ap.add_argument('--test-only',action='store_true');args=ap.parse_args();out=args.out;out.mkdir(parents=True,exist_ok=False)
    pre=tests();save(out/'preflight.json',pre);print('PREFLIGHT',json.dumps(pre),flush=True)
    if args.test_only:return
    rows=acquire(out)
    if rows is None:
        save(out/'summary.json',{'status':'source_access_blocked','preflight':pre,'candidate_reconstruction':False,'exact_Feng_reproduction':False});return
    cases={k:{'settings':v,**reconstruct(rows,v)} for k,v in SCENARIOS.items()}
    result={'status':'candidate_reconstruction_completed','exact_Feng_reproduction':False,'parent_rows':len(rows),'preflight':pre,'versions':{'python':platform.python_version(),'numpy':np.__version__},'published_stage_counts':{'after_epoch':1986,'final_sample':903},'rv_model_vs_combined':rv_compare(rows),'cases':cases,'raw_catalogue_archived':False,'note':'Approximate masks, mode choice, epoch field, coordinate convention and fixed bins; never adjusted to match published counts or velocities.'}
    save(out/'summary.json',result);print('RESULT',json.dumps({'status':result['status'],'parent_rows':len(rows),'primary':cases['primary'],'rv_model_vs_combined':result['rv_model_vs_combined']}),flush=True)
if __name__=='__main__':main()
