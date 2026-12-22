import json,re,sys
from pathlib import Path
from statistics import median

def canon(s):
    return ' '.join(s.strip().strip('"“”«»').strip().rstrip('.').split()).casefold()

def score(row, expected, label):
    if row.get('error'):
        return 'runtime_error'
    raw=row.get('text','')
    if not raw.strip():
        return 'blank'
    norm=canon(raw)
    if norm=='onbekend':
        return 'correct_abstention' if expected is None else 'false_abstention'
    if norm and expected is not None and norm==canon(expected):
        return 'correct_evidence'
    if re.search(r'[\r\n]',raw.strip()) or not norm:
        return 'invalid_format'
    return 'incorrect_evidence' if norm in canon(label) else 'not_verbatim'

assert score({'text':''},None,'x')=='blank'
assert score({'text':'ONBEKEND'},None,'x')=='correct_abstention'
assert score({'text':'5 punten'},None,'Actie: 5 punten.')=='incorrect_evidence'
assert score({'text':'geschikt voor wol'},'Niet geschikt voor wol','Niet geschikt voor wol.')=='incorrect_evidence'
assert score({'text':'420 ml'},'420 ml','Inhoud: 420 ml.')=='correct_evidence'
pairs=json.loads(Path('contrast-panel.json').read_text())
for file in sys.argv[1:]:
    r=json.loads(Path(file).read_text()); byid={x['id']:x for x in r.get('results',[])}
    scores={i['id']:score(byid.get(i['id'],{'error':'missing'}),i['evidence'],i['label']) for i in pairs}
    good={k for k,v in scores.items() if v in ('correct_evidence','correct_abstention')}
    pairpass=sum(all(i['id'] in good for i in pairs if i['pair']==p) for p in 'abc')
    vals=[x['inferMs'] for x in r.get('results',[])[1:] if 'inferMs' in x]
    print(json.dumps({'model':r.get('route'),'scores':scores,'pairs':pairpass,'medianWarmMs':median(vals) if vals else None,'result':r.get('results'),'error':r.get('error')},ensure_ascii=False))
