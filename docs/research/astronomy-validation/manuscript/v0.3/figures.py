"""Regenerate manuscript figures from archived aggregate values, not catalogue rows.
All numerical sources are listed in data/README.md. No raw-data reanalysis.
"""
from pathlib import Path
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import csv
P=Path(__file__).parent
F=P/'figures'; D=P/'data'; F.mkdir(exist_ok=True); D.mkdir(exist_ok=True)
plt.rcParams.update({'font.family':'serif','font.size':9,'axes.labelsize':9,'xtick.labelsize':8,'ytick.labelsize':8,'legend.fontsize':8,'axes.linewidth':.65,'lines.linewidth':1.2,'pdf.fonttype':42,'xtick.direction':'in','ytick.direction':'in','axes.spines.top':True,'axes.spines.right':True,'savefig.bbox':'tight','savefig.pad_inches':.025})
blue='#236692'; orange='#B75825'; grey='#424242'; purple='#73619A'
def save(fig,name):
    fig.savefig(F/(name+'.pdf')); plt.close(fig)
def write_csv(name, header, rows):
    with open(D/name,'w',newline='') as f:
        w=csv.writer(f);w.writerow(header);w.writerows(rows)
# Eq. 1-3, frozen M0 JavaScript defaults; explicitly a new plotting evaluation only.
G=4.30091e-6; Md=6.8e10; Mb=1e10; Mh=1.12e12; a=2.6; b=.28; ab=.6; c=10.; rs=210*(Mh/1e12)**(1/3)/c
r=np.linspace(.5,20,400)
fn=lambda x:np.log1p(x)-x/(1+x)
def m0(r):
    vd=G*Md*r*r/(r*r+(a+b)**2)**1.5;vb=G*Mb*r/(r+ab)**2;vh=G*Mh*fn(r/rs)/(fn(c)*r)
    return np.sqrt(vd),np.sqrt(vb),np.sqrt(vh),np.sqrt(vd+vb+vh)
fig,ax=plt.subplots(figsize=(3.32,2.38));d,bu,h,t=m0(r)
ax.plot(r,t,color=grey,lw=1.7,label='Total');ax.plot(r,d,color=blue,ls='--',label='Disc');ax.plot(r,bu,color=orange,ls=':',label='Bulge');ax.plot(r,h,color=purple,ls='-.',label='Halo');ax.axvline(8.2,color='0.7',lw=.8);ax.set(xlabel='$R$ (kpc)',ylabel=r'$v_c$ (km s$^{-1}$)',xlim=(0,20),ylim=(0,280));ax.legend(loc='lower right',frameon=False,ncol=2);save(fig,'baseline')
# Numerical values transcribed from WP2/README.md.
q=np.array([[.5,1320.882,1436.336,.848,.780],[1,1089.798,1248.576,.616,.537],[5,233.992,159.872,.687,1.006],[8.2,68.341,44.844,1.315,2.004],[10,34.199,25.822,2.107,2.791],[13,10.787,12.189,5.044,4.464],[17.58,1.853,5.047,21.420,7.865],[20,.731,3.449,47.497,10.059]])
write_csv('q_profiles.csv',['R_kpc','Sigma_exp_Msun_pc2','Sigma_MN_Msun_pc2','Q_exp','Q_MN'],q)
fig,ax=plt.subplots(figsize=(3.32,2.3));ax.semilogy(q[:,0],q[:,3],'-o',color=blue,ms=3,label='Exponential $\\Sigma$');ax.semilogy(q[:,0],q[:,4],'--s',color=orange,ms=3,label='Miyamoto–Nagai $\\Sigma$');ax.axhline(1,color='0.6',lw=.8,ls=':');ax.set(xlabel='$R$ (kpc)',ylabel='Illustrative $Q$',xlim=(0,20.5));ax.legend(loc='upper left',frameon=False);save(fig,'q_profiles')
# WP5b AIP primary bins (R, vc, bootstrap SD, n); rounded only for plot archive.
aip=np.array([[6.593773,243.322027,1.116564,149],[7.488660,239.370040,1.351931,129],[8.471546,236.622487,.992213,132],[9.514924,231.967205,1.500512,81],[10.526481,229.943725,1.113010,114],[11.418258,233.912415,1.575796,70],[12.497394,233.375084,1.185734,60],[13.482622,237.435547,1.285312,71],[14.444338,237.451950,1.314885,43],[15.415299,234.574317,1.467130,26],[16.415448,226.098827,1.446602,11],[17.543416,226.912068,3.467048,7]])
res=np.array([[7.49,.056295],[8.48,.044766],[9.50,-.326208],[10.52,-.013311],[11.42,.341547],[12.50,.005826],[13.50,.385843],[14.46,.295533],[15.21,-1.817238],[15.88,-.393662]])
write_csv('aip_primary.csv',['R_kpc','vc_kms','bootstrap_sd_kms','n'],aip);write_csv('aip_publication_residual.csv',['published_R_kpc','candidate_minus_published_kms'],res)
fig,(ax,bx)=plt.subplots(2,1,figsize=(3.32,3.45),sharex=True,gridspec_kw={'height_ratios':[2.15,1],'hspace':.09});
ax.errorbar(aip[:,0],aip[:,1],yerr=aip[:,2],fmt='o-',color=blue,ms=3,capsize=1.8,label='AIP candidate');rr=np.linspace(6,18,240);ax.plot(rr,m0(rr)[-1],color=grey,ls='--',label='Original M0');ax.set_ylabel(r'$v$ (km s$^{-1}$)');ax.legend(frameon=False,loc='lower left');bx.axhline(0,color='.55',lw=.8);bx.plot(res[:,0],res[:,1],'o',color=orange,ms=3);bx.set(ylabel=r'$\Delta v$ (km s$^{-1}$)',xlabel='$R$ (kpc)',xlim=(6,18),ylim=(-2.2,1));save(fig,'cepheid')
# Contrast summary: manuscript uses exact recorded values, display rounded.
mods=[('M0',-5.506),('M1',-4.647),('M2',-5.634),('M3',-6.272),('M4',-6.344),('Feng',5.310),('IRSA',5.487608),('AIP',5.486570)]
write_csv('diagnostic_contrasts.csv',['case','contrast_kms'],mods)
fig,ax=plt.subplots(figsize=(3.32,2.45));names,values=zip(*mods);yy=np.arange(len(names));ax.barh(yy,values,color=[grey]*5+[orange,blue,blue],height=.62);ax.axvline(0,color='k',lw=.6);ax.set(yticks=yy,yticklabels=names,xlabel=r'$C$ (km s$^{-1}$)',xlim=(-8,8));ax.invert_yaxis();save(fig,'contrast')
# Same-bin force/tracer aggregates from WP6d comparison.json and au6-science-summary.json.
curves={
'm12f':[[6.483126,271.223417,259.852393,9887],[7.484113,266.558522,256.412195,9795],[8.484347,270.295400,253.887871,8013],[9.492891,277.632165,249.835344,7398],[10.523220,275.923932,251.420930,9329],[11.465574,278.084233,252.339548,8067],[12.505387,273.169574,252.115172,7229],[13.474664,266.275490,255.060311,6393],[14.486584,264.107556,254.177243,5064],[15.530679,260.720799,252.606011,5228],[16.493027,264.311012,252.766220,6014],[17.467715,277.925750,253.715081,4350]],
'm12i':[[6.475106,251.660997,250.203518,11137],[7.480245,249.437477,244.575115,8539],[8.484040,247.016406,238.981299,7036],[9.496056,244.038627,238.135250,6493],[10.485262,235.554231,237.017377,6171],[11.473289,231.395227,235.437041,4716],[12.481606,228.352591,234.416676,3422],[13.460996,226.420769,233.793387,2457],[14.463341,229.690894,232.088265,1760],[15.454266,226.800450,230.095970,1056],[16.481357,227.863332,227.718204,593],[17.431385,221.351575,225.745945,397]],
'm12m':[[6.481419,285.955947,291.157313,20314],[7.481714,288.996081,290.855498,17365],[8.500089,293.964670,292.170125,15797],[9.505620,297.428172,292.132402,16517],[10.480097,295.694632,295.669599,14553],[11.480998,293.623174,295.272442,11012],[12.498874,294.070608,293.156102,9909],[13.476165,291.457747,293.842777,8194],[14.467141,289.480086,293.717270,5932],[15.455693,287.290157,293.115402,3471],[16.433684,284.164512,290.361919,1949],[17.409882,279.241749,285.336475,891]],
'Au6':[[6.562070,236.600701,231.188623,419906],[7.477551,231.606426,228.867212,574953],[8.499326,237.086149,226.749900,583939],[9.455165,235.853961,226.061108,364838],[10.432210,236.796198,226.589739,172743],[11.484226,236.250892,226.738502,98264],[12.501951,231.903095,225.163931,84984],[13.478608,227.474138,223.157594,59685],[14.501677,227.228728,221.390799,42116],[15.480953,228.579813,220.081540,28902],[16.465551,228.469009,219.218773,17306],[17.474344,226.937988,218.401832,11708]]}
write_csv('simulation_primary.csv',['galaxy','R_kpc','Jeans_kms','force_reference_kms','n'],[[g,*row] for g,bins in curves.items() for row in bins])
fig,axs=plt.subplots(2,2,figsize=(6.75,4.25),sharex=True,gridspec_kw={'wspace':.30,'hspace':.12});
for i,(ax,(g,rows)) in enumerate(zip(axs.flat,curves.items())):
    x=np.array(rows);ax.plot(x[:,0],x[:,1],'-o',color=blue,ms=2.8,label='Jeans estimate');ax.plot(x[:,0],x[:,2],'--s',color=grey,ms=2.2,label='Matched force reference');
    for p in (10.52,11.42,13.50,14.46):ax.axvline(p,color='0.85',lw=.7,zorder=0)
    ax.text(.04,.07,g,transform=ax.transAxes,weight='bold',bbox=dict(facecolor='white',edgecolor='none',pad=1.1));ax.set_xlim(6,18)
    if i%2==0:ax.set_ylabel(r'$v$ (km s$^{-1}$)')
    if i>=2:ax.set_xlabel('$R$ (kpc)')
handles, labels = axs[0,0].get_legend_handles_labels();fig.legend(handles,labels,frameon=False,loc='upper center',bbox_to_anchor=(.5,.98),ncol=2,fontsize=8);fig.subplots_adjust(top=.88);save(fig,'simulations')
# Difference in contrast by age selection, from reported summaries (not standard errors).
ages=['0–100','20–300','0–500']; biases={'m12f':[2.870,-14.525,-9.917],'m12i':[6.616,-2.068,-4.274],'m12m':[-2.171,-2.532,-2.241],'Au6':[-.908,-4.789,-4.936],'Au6 equal-parent':[2.074,-2.752,-3.085]}
write_csv('age_contrasts.csv',['galaxy_weighting','age_Myr','delta_C_kms'],[[g,a,v] for g,vals in biases.items() for a,v in zip(ages,vals)])
fig,ax=plt.subplots(figsize=(3.32,2.7));
for (g,vals),color,marker,ls in zip(biases.items(),[blue,orange,purple,grey,grey],['o','s','^','D','D'],['-','--','-.','-',':']):ax.plot(np.arange(3),vals,marker=marker,ms=3.7,ls=ls,color=color,label=g,mfc='white' if 'parent' in g else color)
ax.axhline(0,color='0.7',lw=.7);ax.set(xticks=range(3),xticklabels=ages,xlabel='Age selection (Myr)',ylabel=r'$\Delta C$ (km s$^{-1}$)',ylim=(-16,9));ax.legend(frameon=False,fontsize=7.0,ncol=2,loc='upper center',bbox_to_anchor=(.5,-.29));save(fig,'ages')
# Actual all-wedge primary reconstructed contrasts; not differences to force.
w={'m12f':[6.052,-3.943,-26.750,13.313],'m12i':[-21.618,-2.390,-20.325,7.704],'m12m':[-12.358,-18.017,-.378,13.796],'Au6':[-9.497,np.nan,np.nan,-5.577]}
write_csv('wedge_contrasts.csv',['galaxy','wedge_deg','C_kms'],[[g,90*i,'' if np.isnan(v) else v] for g,vs in w.items() for i,v in enumerate(vs)])
fig,ax=plt.subplots(figsize=(3.32,2.45));
for i,((g,vals),color,marker) in enumerate(zip(w.items(),[blue,orange,purple,grey],['o','s','^','D'])):ax.plot(np.arange(4)+(.13*(i-1.5)),vals,linestyle='none',marker=marker,ms=4,color=color,label=g)
ax.axhline(0,color='0.6',lw=.7);ax.set(xticks=range(4),xticklabels=['0','90','180','270'],xlabel='Wedge centre (deg)',ylabel=r'$C$ (km s$^{-1}$)',ylim=(-30,19));ax.legend(frameon=False,ncol=4,loc='upper center',bbox_to_anchor=(.5,-.27),fontsize=7.5);save(fig,'wedges')
# Prescribed-potential experiment wedge contrasts and null.
fig,ax=plt.subplots(figsize=(3.32,2.3));angles=np.arange(4);null=[.248,-.019,1.633,.521];mid=[-1.611,1.713,-1.509,2.934];strong=[-3.730,4.749,-3.745,6.469];
for y,c,m,l in zip([null,mid,strong],[grey,blue,orange],['o','s','^'],['$\\epsilon=0$','$\\epsilon=0.0025$','$\\epsilon=0.005$']):ax.plot(angles,y,marker=m,ms=4,color=c,label=l)
write_csv('orbit_wedges_1gyr.csv',['epsilon','angle_deg','C_kms'],[[e,90*i,v] for e,y in zip([0,.0025,.005],[null,mid,strong]) for i,v in enumerate(y)])
ax.axhline(0,color='0.7',lw=.7);ax.set(xticks=angles,xticklabels=['0','90','180','270'],xlabel='Wedge centre (deg)',ylabel=r'$C$ (km s$^{-1}$)',ylim=(-5.5,8));ax.legend(frameon=False,fontsize=7.3,loc='upper left');save(fig,'orbit_wedges')
# Review follow-up: exact aggregate transcriptions from the pinned spatial summary.
spatial=[
('Individual stars',899,2000,2.6086004288,5.4817999604,8.1100703118,1873,4.1437201345,7.1504796464,9.9034355342,0),
('0.5 kpc, origin 0',347,2000,2.8983614570,5.4555754485,7.9644665641,1794,4.3851525953,7.1402759035,9.8650122850,0),
('0.5 kpc, shifted',351,2000,2.4697811633,5.4198560428,8.3093065514,1814,3.9302720681,7.0885220498,10.1276908530,0),
('1 kpc, origin 0',136,2000,2.3106216545,5.3211379915,8.3970103964,1763,3.9990825056,7.0871394955,10.1957884769,0),
('1 kpc, shifted',142,2000,2.7533808575,5.4349093154,8.1265611959,1797,4.1067320842,7.0381953676,9.9711245770,0),
('2 kpc, origin 0',48,1982,1.3308230994,5.5859913897,9.3126427682,1712,2.9145671278,7.2862053406,11.1250370603,1),
('2 kpc, shifted',45,1980,1.4352695972,5.3599147716,9.2051903376,1440,3.0786609096,7.0135490287,10.8580691432,0)]
write_csv('spatial_contrasts.csv',['scheme','occupied_units','raw_valid','raw_q025','raw_q50','raw_q975','affine_valid','affine_q025','affine_q50','affine_q975','affine_nonpositive'],spatial)
fig,(ax,bx)=plt.subplots(1,2,figsize=(6.75,2.85),sharey=True,gridspec_kw={'width_ratios':[1.45,1],'wspace':.15})
y=np.arange(len(spatial));ax.set_yticks(y,[v[0] for v in spatial]);ax.invert_yaxis();ax.axvline(0,color='.55',lw=.8);ax.axvline(7.1875953945,color='.35',ls='--',lw=.8)
for i,r in enumerate(spatial):
    n,lo,med,hi=r[6:10];ok=n>=1800;col=blue if ok else grey
    ax.errorbar(med,i,xerr=[[med-lo],[hi-med]],fmt='o',ms=4.2,mfc=col if ok else 'white',mec=col,color=col,capsize=2,lw=1.1)
ax.set(xlim=(-.5,12),xlabel=r'$C_{\mathrm{lin}}$ (km s$^{-1}$)');ax.set_title('Conditional percentiles',fontsize=9,pad=8)
bx.barh(y-.15,[100*v[2]/2000 for v in spatial],height=.24,color='.77',label='Raw');bx.barh(y+.15,[100*v[6]/2000 for v in spatial],height=.24,color=blue,label='Affine');bx.axvline(90,color='.35',ls='--',lw=.8);bx.set(xlim=(65,102),xticks=[70,80,90,100],xlabel='Supported draws (%)');bx.set_title('Radial support',fontsize=9,pad=8);bx.tick_params(axis='y',left=False,labelleft=False);bx.legend(loc='lower center',bbox_to_anchor=(.5,-.29),ncol=2,frameon=False)
save(fig,'spatial_contrast')
# Local contrast differences from trend/results.json; original raw contrast retained.
sim_delta=[('m12f',-14.5254253111,-11.6561435073,-7.2083418007),('m12i',-2.0682163141,1.4573371972,2.1380811305),('m12m',-2.5322346886,.1857973568,2.2888795080),('Au6 (rows)',-4.7894979234,-5.4210004876,-3.8654861633),('Au6 (parents)',-2.7519872865,-2.6957473862,-1.7774581739)]
write_csv('trend_simulation_contrasts.csv',['system','raw_delta','affine_delta','quadratic_delta'],sim_delta)
fig,ax=plt.subplots(figsize=(3.32,2.55));y=np.arange(len(sim_delta));ax.axvline(0,color='.35',lw=.8)
for i,r in enumerate(sim_delta):
    ax.plot([r[1],r[2]],[i,i],color='.65',lw=.8,zorder=1)
for j,(marker,col,lab) in enumerate([('o',grey,'Raw'),('s',blue,'Affine'),('^',orange,'Quadratic')],1):
    ax.plot([r[j] for r in sim_delta],y,ls='none',marker=marker,color=col,mfc='white' if j==1 else col,ms=4.3,label=lab,zorder=2+j)
ax.set(yticks=y,yticklabels=[r[0] for r in sim_delta],xlabel=r'$\Delta C$ (km s$^{-1}$)',xlim=(-16,4));ax.invert_yaxis();ax.legend(loc='upper center',bbox_to_anchor=(.5,-.28),ncol=3,frameon=False,fontsize=7.6);save(fig,'simulation_contrast')
obs=[('Feng',5.31,6.5917348950,5.6248887490,5.7813017712),('AIP',5.4865699424,7.1875953945,6.0778098153,6.1966493151),('IRSA',5.4876076627,7.1880973653,6.0782173662,6.1970222309),('M0',-5.5061663208,.7804819700,.1787885341,.8550644343),('M1',-4.6466357223,.6809572903,.1579418841,.7480062537),('M2',-5.6337596781,.3245279234,.0628004955,.3695759766),('M3',-6.2718837062,-.3811224687,-.1534507714,-.3447748489),('M4',-6.3435947546,-.4950220100,-.1794887517,-.4680443296)]
write_csv('trend_observational_contrasts.csv',['curve','raw','affine','quadratic','all_linear'],obs)

# v0.3: compare raw and detrended point estimates without duplicating data.
fig,ax=plt.subplots(figsize=(3.32,2.88));y=np.arange(len(obs));ax.axvline(0,color='.35',lw=.8);ax.axhline(2.5,color='.78',lw=.65)
for i,r in enumerate(obs):
    ax.plot([r[1],r[2]],[i,i],color='.65',lw=.8,zorder=1)
for j,(marker,col,lab) in enumerate([('o',grey,'Raw'),('s',blue,'Affine'),('^',orange,'Quadratic')],1):
    ax.plot([r[j] for r in obs],y,ls='none',marker=marker,color=col,mfc='white' if j==1 else col,ms=4.3,label=lab,zorder=2+j)
ax.set(yticks=y,yticklabels=[r[0] for r in obs],xlabel=r'$C$ (km s$^{-1}$)',xlim=(-8,9));ax.invert_yaxis();ax.legend(loc='upper center',bbox_to_anchor=(.5,-.22),ncol=3,frameon=False,fontsize=7.6);save(fig,'observational_contrast')
