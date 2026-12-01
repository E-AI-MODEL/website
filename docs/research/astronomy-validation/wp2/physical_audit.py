"""WP2 deterministic physical diagnostics. No fitting, no unseen-data claim.
Run: python physical_audit.py /path/to/wp1 > results.json
Python 3.13.5, Node 22.16.0, mpmath 1.3.0.
"""
import hashlib, json, math, pathlib, subprocess, sys
import mpmath as mp
from dataclasses import dataclass, replace, asdict
mp.mp.dps=40
root=pathlib.Path(sys.argv[1])
source=root/'source-extract.js'
assert hashlib.sha256(source.read_bytes()).hexdigest()=='6d6ba548fc91c8211925a165d9ae1468dbf7318adcfd1ee04907b3e0a87fdaa0'
fixture=json.loads((root/'fixture.json').read_text())
assert hashlib.sha256((root/'fixture.json').read_bytes()).hexdigest()=='e33dac8a8093c4bc8bd5cc3f88a0ae00d925871e204bc92fdc2f70c38efa80cb'
G=4.30091e-6; AU=149597870.7; YR=365.25*86400; KPC=AU*648000/math.pi*1000
G_IAU=1.3271244e20/1e9/KPC
H_IMPLICIT=1000*math.sqrt(G*1e12/(100*210**3))
@dataclass(frozen=True)
class Model:
    disk:float=6.8e10; bulge:float=1e10; halo:float=1.12e12
    a:float=2.6; b:float=.28; ab:float=.6; c:float=10; H:float=H_IMPLICIT
    sigma:float=35.; G:float=G; bh:float=0.
base=Model()
def f(x): return math.log1p(x)-x/(1+x)
def radius200(p): return (p.G*p.halo/(100*(p.H/1000)**2))**(1/3)
def speeds2(r,p):
    rs=radius200(p)/p.c
    return [p.G*p.disk*r*r/(r*r+(p.a+p.b)**2)**1.5,p.G*p.bulge*r/(r+p.ab)**2,p.G*p.halo*f(r/rs)/(f(p.c)*r),p.G*p.bh/r]
def speed(r,p=base): return math.sqrt(sum(speeds2(r,p)))
def rho_halo(r,p=base):
    rs=radius200(p)/p.c; x=r/rs
    return p.halo/(4*math.pi*rs**3*f(p.c)*x*(1+x)**2)/1e9
# Full MN density, from the potential via Poisson. Surface density uses vertical quadrature.
def mn_sigma(r,p):
    r,a,b,M=map(lambda x:mp.mpf(str(x)),[r,p.a,p.b,p.disk])
    def integrand(z):
        zz=mp.sqrt(z*z+b*b)
        return b*b*M/(4*mp.pi)*(a*r*r+(a+3*zz)*(a+zz)**2)/(zz**3*(r*r+(a+zz)**2)**mp.mpf('2.5'))
    return float(2*mp.quad(integrand,[0,b,1,10,mp.inf])/1e6)
def exp_sigma(r,p): return p.disk/(2*math.pi*p.a**2)*math.exp(-r/p.a)/1e6
# Same fixed radii for every contrast; this is a scenario screen, not WP4 uncertainty propagation.
radii=[.5,1,5,8.2,10,13,17.58,20]
# Freeze contrasts before evaluating the old observational curves.
variants={
 'baseline':base,'H0_67.4':replace(base,H=67.4),'H0_73':replace(base,H=73),
 'c8':replace(base,c=8),'c12':replace(base,c=12),
 'disk_minus10pct':replace(base,disk=base.disk*.9),'disk_plus10pct':replace(base,disk=base.disk*1.1),
 'bulge_minus10pct':replace(base,bulge=base.bulge*.9),'bulge_plus10pct':replace(base,bulge=base.bulge*1.1),
 'halo_minus10pct':replace(base,halo=base.halo*.9),'halo_plus10pct':replace(base,halo=base.halo*1.1),
 'a_plus10pct':replace(base,a=base.a*1.1),'a_minus10pct':replace(base,a=base.a*.9),
 'same_a_plus_b_thicker':replace(base,a=2.0,b=.88),
 'same_a_plus_b_thinner':replace(base,a=2.8,b=.08),
 'sigma_25':replace(base,sigma=25),'sigma_45':replace(base,sigma=45),
 'central_bh':replace(base,bh=4.297e6),'G_nominal':replace(base,G=G_IAU),
 'disk_LN2015_stellar_only':replace(base,disk=5.17e10),
 'concentration_Dutton2014_context':replace(base,c=10**(.905-.101*math.log10(base.halo/1e12*.674))),
}
# Cross-check Python reproduction against the actual archived JS, not only itself.
js=source.read_text()+ '\nconsole.log(JSON.stringify('+json.dumps(radii)+'.map(r=>({r,...vParts(r),period:orbitPeriod(r),q:toomreQ(r)}))));'
actual=json.loads(subprocess.check_output(['node','-e',js],text=True))
assert len(actual)==len(radii)
maxerr=max(abs(speed(r)-v['total']) for r,v in zip(radii,actual))
assert maxerr<1e-9
assert abs(radius200(base)-210*1.12**(1/3))<1e-10
assert abs(base.halo*f(radius200(base)/(radius200(base)/base.c))/f(base.c)-base.halo)<1
for key in ['same_a_plus_b_thicker','same_a_plus_b_thinner','sigma_25','sigma_45']:
    assert max(abs(speed(r,variants[key])-speed(r)) for r in radii)<1e-10
# Validate MN density quadrature against the thin limit and a Plummer special case.
# Plummer (a=0) has projected density M*b^2 / [pi*(R^2+b^2)^2].
for r in [1,8.2,20]:
    pl=replace(base,a=0.)
    assert abs(mn_sigma(r,pl)/(pl.disk*pl.b**2/(math.pi*(r*r+pl.b**2)**2)/1e6)-1)<1e-10
    thin=replace(base,b=1e-5)
    kuzmin=thin.disk*thin.a/(2*math.pi*(r*r+thin.a**2)**1.5)/1e6
    assert abs(mn_sigma(r,thin)/kuzmin-1)<1e-4
# Compare midplane curves at known radii without fitting/selection. These metrics are exploratory only.
def diagnostics(p,rows):
    e=[speed(r,p)-v for r,v,*_ in rows]
    return {'bias':sum(e)/len(e),'rmse':math.sqrt(sum(x*x for x in e)/len(e))}
result={'source_sha256':hashlib.sha256(source.read_bytes()).hexdigest(),'baseline_js_max_abs_error_kms':maxerr,'constants':{'G_app':G,'G_nominal_IAU':G_IAU,'G_relative_error':G/G_IAU-1,'KM_MYR_app':.001022712165,'KM_MYR_reference':YR*1e6/KPC,'KPC_LY_app':3261.5638,'KPC_LY_reference':KPC/(299792.458*YR),'H0_implicit_kms_Mpc':H_IMPLICIT,'R200_kpc':radius200(base),'rs_kpc':radius200(base)/base.c,'rho_critical_Msun_kpc3':3*(H_IMPLICIT/1000)**2/(8*math.pi*G)},'baseline':{'V0':speed(8.2),'components_kms':[math.sqrt(x) for x in speeds2(8.2,base)],'rho_halo_Msun_pc3':rho_halo(8.2),'rho_halo_GeV_cm3':rho_halo(8.2)*37.97,'slope_at_R0_kms_kpc':(speed(8.2001)-speed(8.1999))/.0002},'radii_kpc':radii,'scenarios':{},'surface_density':[]}
for name,p in variants.items():
    result['scenarios'][name]={'V0':speed(8.2,p),'delta_v0':speed(8.2,p)-speed(8.2),'delta_v':[speed(r,p)-speed(r) for r in radii],'max_abs_delta_5_20':max(abs(speed(5+i*.05,p)-speed(5+i*.05)) for i in range(301)),'local_rho_dm_Msun_pc3':rho_halo(8.2,p),'known_curves':{k:diagnostics(p,rows) for k,rows in fixture.items()}}
for r,v in zip(radii,actual):
    exp,mn=exp_sigma(r,base),mn_sigma(r,base)
    result['surface_density'].append({'r':r,'exp_Msun_pc2':exp,'MN_Msun_pc2':mn,'MN_over_exp':mn/exp,'Q_app':v['q'],'Q_if_same_MN_sigma_and_thin_formula':v['q']*exp/mn})
result['vertical_degeneracy_at_R0']=[{'a':p.a,'b':p.b,'V0':speed(8.2,p),'Sigma_MN':mn_sigma(8.2,p),'nu_disk_kms_kpc':math.sqrt(p.G*p.disk*(p.a+p.b)/(p.b*(8.2**2+(p.a+p.b)**2)**1.5))} for p in [variants['same_a_plus_b_thinner'],base,variants['same_a_plus_b_thicker']]]
result['checks']={'source_hash':True,'fixture_hash':True,'JS_baseline':True,'M200_normalization':True,'midplane_degeneracy':True,'Plummer_projection':True,'Kuzmin_limit':True}
print(json.dumps(result,indent=2,allow_nan=False))
