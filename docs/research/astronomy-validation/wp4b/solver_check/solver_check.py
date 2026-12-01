"""Secondary solver cross-check, not the frozen primary L-BFGS-B run."""
import os
os.environ['OPENBLAS_NUM_THREADS']='1'
from pathlib import Path
import numpy as np, scipy, json, hashlib, platform
from scipy.linalg import cholesky, solve_triangular
from scipy.optimize import least_squares
ROOT=Path(__file__).resolve().parent
for name,h in [('ou.csv','f5ea7a611ea9e7b6a1b0dfdb3c196dd2bce6c2e1'),('bovy.csv','4a20f8a857a4ca2566fe0527c0614cc026d0bff4')]:
    b=(ROOT/name).read_bytes();assert hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()==h
O=np.loadtxt(ROOT/'ou.csv',delimiter=',',skiprows=1);O=O[O[:,0]<=20];B=np.loadtxt(ROOT/'bovy.csv',delimiter=',',skiprows=1)
assert len(O)==28 and len(B)==43
G=4.30091e-6
base=np.array([6.8,1.,1.12,10.,2.6,.28]);lo=np.log([2,.2,.2,4,1.5,.08]);hi=np.log([10,2.5,3,25,4.5,1]);names=['Md','Mb','Mh','c2','a','b']
R=np.r_[O[:,0],8.2-B[:,5]];native=np.r_[O[:,0],B[:,2]];z=np.r_[np.zeros(28),np.full(43,1.1)];y=np.r_[O[:,1],B[:,6]];err=np.r_[O[:,2:4].mean(axis=1),B[:,7]]
def field(p,R,gamma):
    md,mb,mh,c,a,b=p;r=np.hypot(R,z);beta=np.sqrt(z*z+b*b);d=np.sqrt(R*R+(a+beta)**2)
    rs=210*mh**(1/3)/(c*(2-gamma))
    def F(x):
        u=x/(1+x);return np.log1p(x)-u-(.5*u*u if gamma==0 else 0)
    m=mh*1e12*F(r/rs)/F(c*(2-gamma))
    aR=-G*md*1e10*R/d**3-G*(mb*1e10/(r+.6)**2+m/r**2)*R/r
    az=-G*md*1e10*(a+beta)*z/(beta*d**3)-G*(mb*1e10/(r+.6)**2+m/r**2)*z/r
    return np.r_[np.sqrt(-R[:28]*aR[:28]),abs(az[28:])/(2*np.pi*G*1e6)]
q=field(base,native,1);C=np.diag(err**2)
for ix,f,l in [(np.arange(28),.03,3.),(np.arange(28,71),.1,1.)]:
    dR=native[ix,None]-native[ix];C[np.ix_(ix,ix)]+=f*f*np.outer(q[ix],q[ix])*(.5+.5*np.exp(-.5*(dR/l)**2))
L=cholesky(C,lower=True);W=solve_triangular(L,np.eye(71),lower=True);lognorm=.5*71*np.log(2*np.pi)+np.log(np.diag(L)).sum()
rng=np.random.default_rng(20261129);rows=[]
for i,k,gamma in [(0,0,1),(1,3,1),(2,4,1),(3,6,1),(4,6,0)]:
    def params(x):return np.r_[np.exp(x),base[k:]]
    def residual(x):return W@(field(params(x),R,gamma)-y)
    attempts=[]
    if k:
        for x in np.vstack([np.log(base[:k]),rng.uniform(lo[:k],hi[:k],(7,k))]):
            sol=least_squares(residual,x,bounds=(lo[:k],hi[:k]),ftol=1e-12,xtol=1e-12,gtol=1e-10,max_nfev=1000,jac='3-point')
            attempts.append(dict(success=bool(sol.success),x=sol.x.tolist(),nll=float(sol.cost+lognorm),nfev=sol.nfev))
        best=min((a for a in attempts if a['success']),key=lambda a:a['nll']);p=params(best['x']);nll=best['nll']
    else:p=base;nll=float(.5*np.sum(residual([])**2)+lognorm)
    res=field(p,R,gamma)-y
    rows.append(dict(model='M'+str(i),nll=nll,parameters=dict(zip(names,p.tolist())),ou_rmse=float(np.sqrt(np.mean(res[:28]**2))),bovy_rmse=float(np.sqrt(np.mean(res[28:]**2))),attempts=attempts))
    print(rows[-1]['model'],nll,rows[-1]['ou_rmse'],rows[-1]['bovy_rmse'],p,flush=True)
report=dict(scope='primary joint development only; independent solver check, not main multistart run',python=platform.python_version(),numpy=np.__version__,scipy=scipy.__version__,rows=rows)
(ROOT/'solver_check.json').write_text(json.dumps(report,indent=2,allow_nan=False)+'\n')
