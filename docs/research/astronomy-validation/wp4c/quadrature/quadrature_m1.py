"""Independent M1 posterior quadrature. No MCMC, no held-out data."""
import os
os.environ['OPENBLAS_NUM_THREADS']='1'
os.environ['OMP_NUM_THREADS']='1'
import sys,json,hashlib,platform
from pathlib import Path
import numpy as np
import scipy
from scipy.linalg import cholesky,solve_triangular
from scipy.special import roots_legendre,logsumexp
root=Path(sys.argv[1]);out=Path(sys.argv[2]);out.mkdir(exist_ok=True,parents=True)
for fn,expected in [('ou.csv','f5ea7a611ea9e7b6a1b0dfdb3c196dd2bce6c2e1'),('bovy.csv','4a20f8a857a4ca2566fe0527c0614cc026d0bff4')]:
 b=(root/fn).read_bytes();assert hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()==expected
O=np.loadtxt(root/'ou.csv',skiprows=1,delimiter=',');O=O[O[:,0]<=20];B=np.loadtxt(root/'bovy.csv',skiprows=1,delimiter=',');assert len(O)==28 and len(B)==43
native=np.r_[O[:,0],B[:,2]];R=np.r_[O[:,0],8.2-B[:,5]];z=np.r_[np.zeros(28),np.full(43,1.1)];y=np.r_[O[:,1],B[:,6]];err=np.r_[O[:,2:4].mean(1),B[:,7]]
G=4.30091e-6
# Independently express the squared circular-speed and vertical-force contributions.
def parts(R,mh):
 r=np.hypot(R,z); beta=np.hypot(z,.28);A=2.6+beta;D2=R*R+A*A
 factor=np.r_[R[:28]**2,z[28:]/(2*np.pi*G*1e6)]
 disk=G*1e10*np.r_[R[:28]**2,A[28:]*z[28:]/beta[28:]/(2*np.pi*G*1e6)]/D2**1.5
 bulge=G*1e10*factor/(r*(r+.6)**2)
 h=np.atleast_1d(mh)[:,None]; x=r[None,:]/(21*h**(1/3));f=lambda x:np.log1p(x)-x/(1+x)
 halo=G*h*1e12*f(x)/f(10)*factor/r**3
 return disk,bulge,halo
D,U,H=parts(native,1.12);q=6.8*D+U+H[0];q[:28]=np.sqrt(q[:28]);C=np.diag(err**2)
for ix,f,l in [(np.arange(28),.03,3.),(np.arange(28,71),.10,1.)]:
 dr=native[ix,None]-native[ix];C[np.ix_(ix,ix)]+=f*f*np.outer(q[ix],q[ix])*(.5+.5*np.exp(-.5*(dr/l)**2))
L=cholesky(C,lower=True);W=solve_triangular(L,np.eye(71),lower=True);norm=np.log(np.diag(L)).sum()+71/2*np.log(2*np.pi)
lo=np.array([2,.2,.2]);hi=np.array([10,2.5,3]);D,U,_=parts(R,1.12)
def integrate(n,prior):
 u,w=roots_legendre(n);u=(u+1)/2;w=w/2
 vals=np.exp(np.log(lo)[:,None]+u*np.log(hi/lo)[:,None]) if prior=='log' else lo[:,None]+u*(hi-lo)[:,None]
 _,_,H=parts(R,vals[2]);ix=np.indices((n,n,n)).reshape(3,-1).T
 lp=np.empty(len(ix));lw=np.log(w)
 for i in range(0,len(ix),4096):
  a,b,c=ix[i:i+4096].T;pred=vals[0,a,None]*D+vals[1,b,None]*U+H[c];pred[:,:28]=np.sqrt(pred[:,:28]);res=(pred-y)@W.T;lp[i:i+len(a)]=-.5*np.sum(res**2,axis=1)-norm+lw[a]+lw[b]+lw[c]
 evidence=logsumexp(lp);weights=np.exp(lp-evidence).reshape(n,n,n);marg=[weights.sum(axis=tuple(j for j in range(3) if j!=k)) for k in range(3)]
 def describe(v,p):
  mu=float(p@v);sd=float(np.sqrt(p@(v-mu)**2));cdf=np.cumsum(p)-p/2
  return {'mean':mu,'sd':sd,'q05':float(np.interp(.05,cdf,v)),'q50':float(np.interp(.5,cdf,v)),'q95':float(np.interp(.95,cdf,v))}
 return {'order':n,'nodes':n**3,'log_evidence_working_likelihood':float(evidence),'parameters':{k:describe(v,p) for k,v,p in zip(['Md','Mb','Mh'],vals,marg)}}
results={}
for prior in ['log','linear']:
 results[prior]=[integrate(n,prior) for n in [24,48,80]]
 print(prior,json.dumps(results[prior][-1]),flush=True)
 for k in ['Md','Mb','Mh']:
  assert abs(results[prior][-1]['parameters'][k]['mean']-results[prior][-2]['parameters'][k]['mean'])<1e-5
assert all(abs(results[p][-1]['log_evidence_working_likelihood']-results[p][-2]['log_evidence_working_likelihood'])<1e-5 for p in results)
report={'scope':'M1 primary joint, numerical quadrature over exact prior unit cube, not empirical independence','python':platform.python_version(),'numpy':np.__version__,'scipy':scipy.__version__,'results':results,'reserved_data_read':False,'notes':'Quantiles interpolated on quadrature nodes; means, sd and log normalization checked against order 48. Evidence is a numerical normalizer for this single model; no Bayes factor or physical model comparison.'}
(out/'quadrature.json').write_text(json.dumps(report,indent=2,allow_nan=False)+'\n')
