"""Public source availability probe. Never upload downloaded catalogues.
Output only metadata, counts and valid set-overlap bounds."""
import csv, hashlib, io, json, re, urllib.parse, urllib.request, zipfile, tempfile
from pathlib import Path
from html.parser import HTMLParser
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
PODER='https://zenodo.org/records/8014011/files/Poder_vc_DR3_input.csv?download=1'
OU='https://academic.oup.com/mnras/article/528/1/693/7513209'
TAP='https://gea.esac.esa.int/tap-server/tap/sync'
def request(url,**headers):
    return urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'WP3-reproducibility-audit/1.0',**headers}),timeout=25)
def bounded_read(url,limit):
    with request(url) as r:
        b=r.read(limit+1)
        if len(b)>limit: raise ValueError('size cap exceeded')
        return b
def idint(v):
    s=str(v).strip()
    if not re.fullmatch(r'[1-9][0-9]{0,18}',s) or int(s)>=2**63:
        raise ValueError('not a lossless signed-64-bit source_id')
    return int(s)
def field(names):
    return next((k for k in names if k.strip().lower().replace('_','') in ('sourceid','gaiadr3sourceid','gaiadr3source','gaiasourceid','gaiadr3')),None)
def poder():
    out={'url':PODER,'scope':'author input catalogue, not verified final sample until row count and membership evidence'}
    try:
        with request(PODER,Range='bytes=0-32767') as r:
            first=r.readline(32768).decode('utf-8-sig').strip()
            out['columns']=next(csv.reader([first]))
            out['header_status']=r.status
        k=field(out['columns'])
        out['id_column']=k
        if k is None: return out,None
        raw=bounded_read(PODER,230_000_000)
        out['md5']=hashlib.md5(raw).hexdigest()
        if out['md5']!='1a6edec11f66858c66400b1a51ac9102': raise ValueError('MD5 mismatch')
        rows=csv.DictReader(io.TextIOWrapper(io.BytesIO(raw),encoding='utf-8-sig'))
        ids=set(); n=0
        for r in rows:
            ids.add(idint(r[k])); n+=1
        out.update(rows=n,unique_ids=len(ids),duplicates=n-len(ids),checksum_verified=True)
        return out,ids
    except Exception as e:
        out['error']=type(e).__name__+': '+str(e)[:180]; return out,None
def cepheid():
    # Entire DCEP classification is a superset of Feng's final sample.
    q="SELECT source_id FROM gaiadr3.vari_cepheid WHERE type_best_classification='DCEP'"
    url=TAP+'?'+urllib.parse.urlencode(dict(REQUEST='doQuery',LANG='ADQL',FORMAT='csv',MAXREC=20000,QUERY=q))
    out={'query':q,'role':'parent DCEP superset, NOT the exact 903 final IDs'}
    try:
        raw=bounded_read(url,3_000_000)
        records=list(csv.DictReader(io.StringIO(raw.decode('utf-8-sig'))))
        ids={idint(r['source_id']) for r in records}
        if not 903<=len(ids)<15021 or len(ids)!=len(records): raise ValueError('unexpected catalogue response')
        out.update(rows=len(records),unique_ids=len(ids),sha256=hashlib.sha256(raw).hexdigest())
        return out,ids
    except Exception as e:
        out['error']=type(e).__name__+': '+str(e)[:180]; return out,None
class Links(HTMLParser):
    def __init__(self): super().__init__(); self.hrefs=[]
    def handle_starttag(self,tag,attrs):
        if tag=='a':
            h=dict(attrs).get('href','')
            if 'stae034_supplemental_file.zip' in h: self.hrefs.append(urllib.parse.urljoin(OU,h))
def ou():
    out={'article':OU,'scope':'published supplementary parallax file; exact final membership needs explicit evidence'}
    try:
        html=bounded_read(OU,8_000_000).decode('utf-8',errors='replace')
        p=Links(); p.feed(html)
        if not p.hrefs: raise ValueError('supplement link not returned')
        # Use publisher's ordinary public download link only; do not print signed URL.
        zdata=bounded_read(p.hrefs[0],100_000_000)
        out['zip_sha256']=hashlib.sha256(zdata).hexdigest()
        with zipfile.ZipFile(io.BytesIO(zdata)) as z:
            out['members']=[{'name':f.filename,'bytes':f.file_size} for f in z.infolist()]
            fs=[f for f in z.infolist() if f.filename.lower().endswith('.fits') and f.file_size<200_000_000]
            if len(fs)!=1: raise ValueError('expected one bounded FITS file')
            from astropy.io import fits
            with fits.open(io.BytesIO(z.read(fs[0])),memmap=False) as hdus:
                t=next(h for h in hdus if isinstance(h,fits.BinTableHDU))
                cols=list(t.columns.names)
                out['columns']=cols; out['rows']=len(t.data)
                k=field(cols);out['id_column']=k
                if k is None: return out,None
                ids={idint(v) for v in t.data[k]};out['unique_ids']=len(ids)
                if len(ids)!=len(t.data): raise ValueError('nonunique IDs')
                return out,ids
    except Exception as e:
        out['error']=type(e).__name__+': '+str(e)[:180]; return out,None
with ThreadPoolExecutor(max_workers=3) as ex:
    rs=list(ex.map(lambda fn:fn(),[poder,cepheid,ou]))
result={k:r[0] for k,r in zip(['poder','feng_parent','ou'],rs)}
result['intersections']={}
for i,j in [(0,1),(0,2),(1,2)]:
    a,b=rs[i][1],rs[j][1]
    key=['poder','feng_parent','ou'][i]+'__'+['poder','feng_parent','ou'][j]
    result['intersections'][key]=None if a is None or b is None else len(a&b)
result['note']='Intersections describe the retrieved lists only. A parent intersection is at most an upper bound on the final sample intersection, not proof of exact final membership. No model predictions.'
print(json.dumps(result,ensure_ascii=True))
