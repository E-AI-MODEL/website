"""Independent audit of the exact synthetic data seeds used in WP4c."""
import os
os.environ['OPENBLAS_NUM_THREADS']='1'
import numpy as np, json
from scipy.linalg import cholesky, solve_triangular
from scipy.optimize import least_squares
from scipy.stats import norm, chi2
from pathlib import Path
G=4.30091e-6
native=np.r_[np.linspace(6.3,19.7,28),np.linspace(4.6,8.5,43)]
R=native.copy();R[28:]+=.2
z=np.r_[np.zeros(28),np.full(43,1.1)]
base=np.array([6.8,1.,1.12,10.,2.6,.28]);truth=np.array([6.4,.95,1.1,11.,2.9,.35])
lo=np.array([2,.2,.2,4,1.5,.08]);hi=np.array([10,2.5,3,25,4.5,1])
def field(p,R,gamma):
 md,mb,mh,c,a,b=p;r=np.hypot(R,z);B=np.hypot(z,b);A=a+B;D=np.hypot(R,A);rs=210*mh**(1/3)/(c*(2-gamma));
 def F(x):
  u=x/(1+x);return np.log1p(x)-u-(u*u/2 if gamma==0 else 0)
 mass=mh*1e12*F(r/rs)/F(c*(2-gamma))
 ar=-G*md*1e10*R/D**3-G*(mb*1e10/(r+.6)**2+mass/r**2)*R/r
 az=-G*md*1e10*A*z/(B*D**3)-G*(mb*1e10/(r+.6)**2+mass/r**2)*z/r
 return np.r_[np.sqrt(-R[:28]*ar[:28]),abs(az[28:])/(2*np.pi*G*1e6)]
q=field(base,native,1);C=np.diag(np.r_[np.full(28,.8),np.full(43,10.)]**2)
for ix,f,l in [(np.arange(28),.03,3.),(np.arange(28,71),.1,1.)]:
 d=native[ix,None]-native[ix];C[np.ix_(ix,ix)]+=f*f*np.outer(q[ix],q[ix])*(.5+.5*np.exp(-.5*(d/l)**2))
L=cholesky(C,lower=True);W=solve_triangular(L,np.eye(71),lower=True)
report={}
for m,gamma,seed in [('M3',1,20261133),('M4',0,20261134),('M3',1,20261134),('M4',0,20261133)]:
 rng=np.random.default_rng(seed);eps=rng.standard_normal(71);noise=L@eps;yt=field(truth,R,gamma);y=yt+noise
 def residual(x):return W@(field(np.exp(x),R,gamma)-y)
 fit=least_squares(residual,np.log(truth),bounds=(np.log(lo),np.log(hi)),xtol=1e-12,ftol=1e-12,gtol=1e-11,max_nfev=2000)
 med=np.array([4.050767392518093,1.2368592853235023,.8218150655745426,20.84915038662294,2.080643177435937,.2957576437081416]) if m=='M4' and seed==20261134 else None
 def rms(v):return float(np.sqrt(np.mean(v*v)))
 def family_stats(x):return {'ou_rms':rms(x[:28]),'bovy_rms':rms(x[28:]),'ou_mean':float(x[:28].mean()),'bovy_mean':float(x[28:].mean())}
 rec={'seed':seed,'noise':family_stats(noise),'whitened_chi2_at_truth':float(eps@eps),'whitened_chi2_optimum':float(fit.fun@fit.fun),'fit_parameters':np.exp(fit.x).tolist(),'fit_latent_error':family_stats(field(np.exp(fit.x),R,gamma)-yt),'truth':yt.tolist(),'observations':y.tolist(),'noise_vector':noise.tolist(),'white_noise':eps.tolist(),'diag_sd':np.sqrt(np.diag(C)).tolist()}
 if med is not None:rec.update(median_params_chi2=float(np.sum(residual(np.log(med))**2)),median_params_latent_error=family_stats(field(med,R,gamma)-yt))
 rec['mean_shift_sd']={name:float(np.sqrt(C[np.ix_(ix,ix)].sum())/len(ix)) for name,ix in [('ou',np.arange(28)),('bovy',np.arange(28,71))]}
 rec['mean_shift_z']={name:rec['noise'][name+'_mean']/rec['mean_shift_sd'][name] for name in ['ou','bovy']}
 rec['whitened_chi2_tail']=float(chi2.sf(rec['whitened_chi2_at_truth'],71))
 report[m+'_'+str(seed)]=rec;print(m,seed,json.dumps({k:v for k,v in rec.items() if k not in ['truth','observations','noise_vector','white_noise','diag_sd']}))
Path(__file__).with_name('synthetic_audit.json').write_text(json.dumps(report,indent=2)+'\n')
