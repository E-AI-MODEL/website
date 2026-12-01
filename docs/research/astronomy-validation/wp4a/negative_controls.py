import copy,json
from validate_protocol import CFG,check,chol
c=json.loads(CFG.read_text())
def bad(path,val):
    d=copy.deepcopy(c)
    cur=d
    for k in path[:-1]: cur=cur[k]
    cur[path[-1]]=val
    try: check(d)
    except ValueError as e: print("Rejected",path,str(e)); return
    raise RuntimeError("Unexpected acceptance "+str(path))
bad(["input_lock","no_combined_gaia_likelihood"],False)
bad(["input_lock","development",0,"id"],"feng2026")
bad(["input_lock","development",1,"columns"],["Sigma_1p1_Msun_pc2","Kz_over_2piG_Msun_pc2"])
bad(["input_lock","development",0,"git_blob"],"0"*40)
bad(["covariance","q"],"observed_y")
bad(["external","no_refit_on_reserved"],False)
bad(["models",4,"gamma"],1)
bad(["parameters","b","bounds"],[0.3,1.0])
try: chol([[1.,2.],[2.,1.]])
except ValueError as e: print("Rejected indefinite covariance:",e)
else: raise RuntimeError("Indefinite covariance accepted")
print("9/9 negative controls rejected; no fits or reserved-data scores executed.")
