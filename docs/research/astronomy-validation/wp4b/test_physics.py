"""Independent integration and finite-difference checks; no observation fit."""
import json, subprocess, math
from pathlib import Path
import numpy as np
from scipy.integrate import quad
from scipy.optimize._numdiff import approx_derivative
from physics import G,H0,BASE,mass_integral,halo_mass,force,vc,kz
ROOT=Path(__file__).resolve().parent.parent
rng=np.random.default_rng(20261129)
count=0; errors={"mass_integral":0.,"force":0.,"baseline":0.}
def check(a,b,key,tol):
    global count
    err=float(np.max(np.abs(np.asarray(a)-b)/np.maximum(np.abs(b),1e-12)))
    errors[key]=max(errors[key],err)
    if not np.isfinite(err) or err>tol: raise ValueError((key,a,b,err,tol))
    count+=np.asarray(a).size
for gamma in (0,1):
    for x in np.geomspace(1e-6,100,100):
        ref=quad(lambda t:t**(2-gamma)/(1+t)**(3-gamma),0,x,epsabs=1e-30,epsrel=1e-12)[0]
        check(mass_integral(x,gamma),ref,"mass_integral",2e-10)
    for i in range(64):
        p={k:float(np.exp(rng.uniform(np.log(lo),np.log(hi)))) for k,(lo,hi) in zip(BASE,[(2,10),(.2,2.5),(.2,3),(4,25),(1.5,4.5),(.08,1)])}
        R=float(rng.uniform(.5,20)); z=float(rng.uniform(-3,3))
        H=float(rng.uniform(67.4,73))
        r200=(G*p["Mh"]*1e12/(100*(H/1000)**2))**(1/3)
        rs=r200/(p["c2"]*(2-gamma))
        norm=quad(lambda t:t**(2-gamma)/(1+t)**(3-gamma),0,r200/rs,epsabs=1e-12)[0]
        # Independently differentiate disk+bulge potentials. Integrate spherical density for radial force.
        def pot(pos):
            R,z=pos; r=np.hypot(R,z)
            return -G*p["Md"]*1e10/np.sqrt(R*R+(p["a"]+np.sqrt(z*z+p["b"]**2))**2)-G*p["Mb"]*1e10/(r+.6)
        r=np.hypot(R,z)
        mass=p["Mh"]*1e12*quad(lambda t:t**(2-gamma)/(1+t)**(3-gamma),0,r/rs,epsabs=1e-13)[0]/norm
        ref=-approx_derivative(pot,[R,z],method="3-point",abs_step=1e-5).ravel()-G*mass/r**3*np.array([R,z])
        check(force(R,z,p,gamma,H),ref,"force",2e-5)
        check(halo_mass(r200,p,gamma,H),p["Mh"]*1e12,"mass_integral",1e-12)
        ar,az=force(R,z,p,gamma,H); ar2,az2=force(R,-z,p,gamma,H)
        if not np.allclose([ar,az],[ar2,-az2],rtol=1e-13,atol=1e-12): raise ValueError("reflection")
        if float(force(R,0.,p,gamma,H)[1])!=0 or ar>=0 or az*z>0: raise ValueError("force sign")
        count+=4
r=np.linspace(.5,20,201)
js=(ROOT/"wp1/source-extract.js").read_text()+"\nconsole.log(JSON.stringify("+json.dumps(r.tolist())+".map(r=>vParts(r).total)));"
ref=np.array(json.loads(subprocess.check_output(["node","-e",js],text=True)))
check(vc(r,BASE),ref,"baseline",1e-10)
# Explicit unit identity, not a new observational result.
assert np.isclose(kz(8.2,BASE),abs(force(8.2,1.1,BASE)[1])/(2*np.pi*G*1e6),rtol=1e-14)
print(json.dumps({"status":"passed","comparisons":count,"max_relative_error":errors,"no_observation_fit":True},allow_nan=False))
