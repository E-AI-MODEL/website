"""High-precision verification. The independent reference differentiates potentials.
Run: python audit.py [path/to/original/melkweg.html]. Not empirical validation.
"""
import json, subprocess, pathlib, sys, math, platform
import mpmath as m
m.mp.dps=40
root=pathlib.Path(__file__).parent
raw=json.loads(subprocess.check_output(['node',str(root/'probe.mjs'),*sys.argv[1:]]))
keys=['disk','bulge','halo','total','period_myr','q']
tols={'disk':1e-9,'bulge':1e-9,'halo':1e-9,'total':1e-9,'period_myr':1e-6,'q':1e-3}
G=m.mpf('4.30091e-6'); c=m.mpf(10); a=m.mpf('2.6'); b=m.mpf('.28')
kpc_km=m.mpf('149597870.7')*648000/m.pi*1000
myr_s=m.mpf('365.25')*86400*1000000
refs=[]
for case in raw['variants']['original']:
    md,mb,mh,sigma=map(lambda x:m.mpf(str(x)),case['params']);md*=10**10;mb*=10**10;mh*=10**12
    rs=210*(mh/10**12)**(m.mpf(1)/3)/c
    norm=m.log(1+c)-c/(1+c)
    potentials=[lambda x:-G*md/m.sqrt(x*x+(a+b)**2),lambda x:-G*mb/(x+m.mpf('.6')),lambda x:-G*mh*m.log(1+x/rs)/(norm*x)]
    def phi(x):return sum(p(x) for p in potentials)
    rows=[]
    for row in case['rows']:
        r=m.mpf(str(row['r']))
        comp=[m.sqrt(r*m.diff(p,r)) for p in potentials]
        v=m.sqrt(r*m.diff(phi,r))
        kappa=m.sqrt(m.diff(phi,r,2)+3*m.diff(phi,r)/r)
        surface=md/(2*m.pi*a*a)*m.exp(-r/a)
        q=sigma*kappa/(m.mpf('3.36')*G*surface)
        period=2*m.pi*r/v*kpc_km/myr_s
        rows.append(dict(zip(keys,map(float,[*comp,v,period,q]))))
    refs.append(rows)
def blank():return {'comparisons':0,'max_relative_error':{k:0.0 for k in keys},'failures_by_quantity':{k:0 for k in keys},'total_failed':0,'first_failure':None}
summary={}
period_diagnostic={}
for name,cases in raw['variants'].items():
    groups={g:blank() for g in ['baseline','corners','random','all']}
    for orig,case,refrows in zip(raw['variants']['original'],cases,refs,strict=True):
        assert (case['id'],case['group'],case['params'])==(orig['id'],orig['group'],orig['params'])
        for row,original,ref in zip(case['rows'],orig['rows'],refrows,strict=True):
            assert row['r']==original['r']
            for k in keys:
                err=abs(row[k]-ref[k])/abs(ref[k]) if isinstance(row[k],(int,float)) and math.isfinite(row[k]) else math.inf
                for g in [case['group'],'all']:
                    s=groups[g];s['comparisons']+=1
                    s['max_relative_error'][k]=max(s['max_relative_error'][k],err)
                    if err>tols[k]:
                        s['failures_by_quantity'][k]+=1;s['total_failed']+=1
                        if s['first_failure'] is None:s['first_failure']={'case':case['id'],'params':case['params'],'r':row['r'],'quantity':k,'value':row[k],'reference':ref[k],'relative_error':err}
    summary[name]=groups
    period_diagnostic[name]=sum(abs(row['period_myr']-ref['period_myr'])/abs(ref['period_myr'])>1e-8 for case,refrows in zip(cases,refs,strict=True) for row,ref in zip(case['rows'],refrows,strict=True))
orig=raw['variants']['original']
report={'source_blob':'99cdb04df4335063cb05a5055016ca986e3129d7','source_sha256':raw['source_sha256'],'html_sha256':raw['html_sha256'],'source_mode':raw['source_mode'],'seed':raw['seed'],'versions':{'node':subprocess.check_output(['node','--version'],text=True).strip(),'python':platform.python_version(),'mpmath':m.__version__},'tolerances':tols,'cases_by_group':{g:sum(c['group']==g for c in orig) for g in ['baseline','corners','random']},'results':summary,'exploratory_period_tolerance':1e-8,'exploratory_period_failures':period_diagnostic}
(root/'results.json').write_text(json.dumps(report,indent=2,allow_nan=False)+'\n')
for name,groups in summary.items():print(name,*(f'{g}={s["total_failed"]}/{s["comparisons"]}' for g,s in groups.items()))
print('Original max',summary['original']['all']['max_relative_error'])
# Retain the raw tested original values and reference inputs/results.
(root/'original-results.json').write_text(json.dumps({'cases':orig,'reference_rows':refs},separators=(',',':'),allow_nan=False)+'\n')
# The initial run showed the 1 ppm boundary mutation escapes the old tolerance.
# Preserve the original tolerances; separately test a 2 ppm positive control
# and report an exploratory stricter period threshold (not preregistered).
assert summary['original']['all']['total_failed']==0
assert summary['period_1ppm']['all']['total_failed']==0
assert all(summary[n]['all']['total_failed']>0 for n in summary if n not in {'original','period_1ppm'})
assert period_diagnostic['original']==0 and period_diagnostic['period_1ppm']>0
assert summary['interaction']['baseline']['total_failed']==0 and summary['interaction']['all']['total_failed']>0
print('Exploratory period check: original',period_diagnostic['original'],'1ppm',period_diagnostic['period_1ppm'],'2ppm',period_diagnostic['period_2ppm'])
print('All explicit original and diagnostic expectations satisfied.')
