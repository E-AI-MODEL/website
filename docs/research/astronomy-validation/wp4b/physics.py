"""WP4b: single axisymmetric 3D field. Units kpc, km/s, Msun."""
import numpy as np
G=4.30091e-6
H0=1000*np.sqrt(G*1e12/(100*210**3))
BASE=dict(Md=6.8,Mb=1.,Mh=1.12,c2=10.,a=2.6,b=.28)
def mass_integral(x,gamma):
    """Integral of t^(2-gamma)/(1+t)^(3-gamma), with stable small-x series."""
    if gamma not in (0,1): raise ValueError("unsupported gamma")
    x=np.asarray(x,dtype=float)
    if np.any(~np.isfinite(x)) or np.any(x<0): raise ValueError("invalid x")
    u=x/(1+x)
    # F = -log(1-u) - sum_{k=1}^{2-gamma} u^k/k.
    value=np.log1p(x)-u
    if gamma==0: value=value-u*u/2
    small=x<.05
    if np.any(small):
        us=u[small]
        n=3-gamma
        value=np.where(small,0.,value)
        value[small]=sum(us**k/k for k in range(n,n+18))
    return value
def halo_mass(r,p,gamma,H=H0):
    r200=(G*p["Mh"]*1e12/(100*(H/1000)**2))**(1/3)
    rs=r200/(p["c2"]*(2-gamma))
    return p["Mh"]*1e12*mass_integral(np.asarray(r)/rs,gamma)/mass_integral(r200/rs,gamma)
def force(R,z,p,gamma=1,H=H0,bh=0.):
    R,z=np.broadcast_arrays(np.asarray(R,dtype=float),np.asarray(z,dtype=float))
    if np.any(R<0) or np.any(~np.isfinite(R+z)) or not all(np.isfinite(p[k]) and p[k]>0 for k in BASE) or H<=0 or bh<0:
        raise ValueError("invalid field inputs")
    r=np.hypot(R,z)
    if np.any(r==0): raise ValueError("origin outside field domain")
    B=np.hypot(z,p["b"]); D=np.hypot(R,p["a"]+B)
    d=-G*p["Md"]*1e10/D**3
    spherical=-G*(p["Mb"]*1e10/(r+.6)**2+(halo_mass(r,p,gamma,H)+bh)/r**2)/r
    return d*R+spherical*R,d*(p["a"]+B)*z/B+spherical*z
def vc(R,p,gamma=1,H=H0,bh=0.):
    R=np.asarray(R,dtype=float)
    return np.sqrt(-R*force(R,0.,p,gamma,H,bh)[0])
def kz(R,p,gamma=1,H=H0,bh=0.,z=1.1):
    return np.abs(force(R,z,p,gamma,H,bh)[1])/(2*np.pi*G*1e6)
