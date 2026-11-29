const G=4.30091e-6,KM_MYR=0.001022712165,KPC_LY=3261.5638,R0=8.2,MBH=4.297e6,PI=Math.PI;
const state={model:{disk:6.8,bulge:1.0,halo:1.12,sigma:35}};
function nfwF(x){return Math.log1p(x)-x/(1+x)}
function vParts(R){R=Math.max(.05,R);let md=state.model.disk*1e10,mb=state.model.bulge*1e10,mh=state.model.halo*1e12,a=2.6,b=.28;
 let disk=G*md*R*R/Math.pow(R*R+(a+b)*(a+b),1.5);
 let bulge=G*mb*R/Math.pow(R+.6,2);
 let rs=210*Math.cbrt(mh/1e12)/10;
 let halo=G*mh*nfwF(R/rs)/(nfwF(10)*R);
 return {disk:Math.sqrt(disk),bulge:Math.sqrt(bulge),halo:Math.sqrt(halo),total:Math.sqrt(disk+bulge+halo)};
}
function orbitPeriod(R){let v=vParts(R).total;return 2*PI*R/(v*KM_MYR)}
function toomreQ(R){let dr=.02,v=vParts(R).total,vp=vParts(R+dr).total,vm=vParts(Math.max(.1,R-dr)).total,dv=(vp-vm)/(2*dr),kappa=Math.sqrt(Math.max(0,2*(v/R)**2*(1+R*dv/v)));let Sigma=state.model.disk*1e10/(2*PI*2.6**2)*Math.exp(-R/2.6);return state.model.sigma*kappa/(3.36*G*Sigma)}
