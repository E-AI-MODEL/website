"""Exploratory, not a validation or parameter fit. Reuse already known observations."""
import json, math
from pathlib import Path
root=Path(__file__).parent
raw=json.loads((root/'original-results.json').read_text())
fixture=json.loads((root/'fixture.json').read_text())
rows=raw['cases'][0]['rows']
assert raw['cases'][0]['id']=='default'
model={r['r']:r['total'] for r in rows}
lo=max(min(x[0] for x in s) for s in fixture.values())
hi=min(max(x[0] for x in s) for s in fixture.values())
def metrics(data):
    residuals=[model[r]-v for r,v,*_ in data]
    n=len(residuals); bias=sum(residuals)/n
    return {'n':n,'bias_kms':bias,'mae_kms':sum(map(abs,residuals))/n,'rmse_kms':math.sqrt(sum(e**2 for e in residuals)/n),'all_negative':all(e<0 for e in residuals),'rows':[{'r_kpc':r,'observed_kms':v,'model_kms':model[r],'residual_kms':model[r]-v} for r,v,*_ in data]}
out={'status':'exploratory_known_data_no_fit','common_radial_range_kpc':[lo,hi],'series':{name:{'full':metrics(data),'common_range':metrics([r for r in data if lo<=r[0]<=hi])} for name,data in fixture.items()},'limitations':['Different sampling radii even within overlap','No solar parameter harmonisation','No covariance or significance test','Both datasets known during design; not blind holdout','No cause identified']}
(root/'observation-diagnostic.json').write_text(json.dumps(out,indent=2)+'\n')
for name,s in out['series'].items():print(name,s['common_range']['n'],s['common_range']['bias_kms'],s['common_range']['rmse_kms'])
