#!/usr/bin/env python3
"""Deterministic, route-only Fruitscan release. No credentials or remote writes."""
import hashlib,json,pathlib,re,shutil,sys,time,urllib.request
from html.parser import HTMLParser
P=pathlib.Path
HASH=re.compile(r'^[0-9a-f]{40}$')
SAFE=re.compile(r'^[A-Za-z0-9._/-]+$')
def sha(b):return hashlib.sha256(b).hexdigest()
def entries(root):
    files={}
    for p in sorted(root.rglob('*')):
        if p.is_symlink():raise ValueError('symlink not allowed')
        if not p.is_file():continue
        name=p.relative_to(root).as_posix()
        if not SAFE.fullmatch(name) or '..' in P(name).parts:raise ValueError('unsafe path')
        b=p.read_bytes();files[name]={'sha256':sha(b),'bytes':len(b)}
    return files
def check_revision(rev):
    if not HASH.fullmatch(rev):raise ValueError('revision not a full SHA')
def entry_assets(html, listed):
    class Parser(HTMLParser):
        def __init__(self):super().__init__();self.assets=[]
        def handle_starttag(self,tag,attrs):
            a=dict(attrs)
            if tag=='script' and a.get('type')=='module':self.assets.append(('module',a.get('src','')))
            elif tag=='link' and any(x in (a.get('rel') or '').split() for x in ('stylesheet','modulepreload','icon')):self.assets.append(('link',a.get('href','')))
    parser=Parser();parser.feed(html)
    if not any(k=='module' for k,v in parser.assets):raise ValueError('missing module entry')
    out=[]
    for kind,url in parser.assets:
        path=url.removeprefix('./')
        if not path or path.startswith('/') or not SAFE.fullmatch(path) or '..' in P(path).parts or chr(92) in path or path not in listed:raise ValueError('release asset must be relative and packaged: '+url)
        out.append((kind,path))
    return out
# The engine that is published, and the files it cannot do without. A build with only part of them never goes out.
ENGINE='combined'
ENGINE_FILES={'produce.onnx','outline.onnx','ort.wasm.min.mjs','ort-wasm-simd-threaded.wasm','ort-wasm-simd-threaded.mjs'}
def check_engine(src,listed):
    if 'product-engine.json' not in listed:raise ValueError('missing product-engine.json')
    stamp=json.loads((src/'product-engine.json').read_bytes())
    if stamp.get('engine')!=ENGINE:raise ValueError('wrong product engine: '+str(stamp.get('engine')))
    there={k.removeprefix('produce-model/'):v['sha256'] for k,v in listed.items() if k.startswith('produce-model/')}
    if set(there)!=ENGINE_FILES or there!=stamp.get('files'):raise ValueError('product engine incomplete')
def package(src,root,rev):
    check_revision(rev)
    if root.exists():raise ValueError('publication must not already exist')
    listed=entries(src)
    for need in ('index.html','model/model.json','fixtures/banana_orange.jpg'):
        if need not in listed:raise ValueError('missing '+need)
    if len([k for k in listed if k.startswith('model/group')])!=5:raise ValueError('model incomplete')
    check_engine(src,listed)
    template=(src/'index.html').read_text();assert template.count('<head>')==1
    entry_assets(template,listed)
    dest=root/'releases'/rev;shutil.copytree(src,dest)
    if '<base ' in template:raise ValueError('unexpected source base tag')
    index=template.replace('<head>',f'<head><base href="./releases/{rev}/"><meta name="fruitscan-source" content="{rev}">',1)
    (root/'index.html').write_text(index)
    manifest={'source':'E-AI-MODEL/Fruitscan','commit':rev,'files':entries(root)}
    (root/'publication.json').write_text(json.dumps(manifest,sort_keys=True,indent=2)+'\n')
    verify(root,rev)
def verify(root,rev):
    check_revision(rev);m=json.loads((root/'publication.json').read_bytes());assert m['source']=='E-AI-MODEL/Fruitscan' and m['commit']==rev
    files=entries(root);files.pop('publication.json');assert files==m['files'];assert all(k=='index.html' or k.startswith('releases/'+rev+'/') for k in files);assert '<base href="./releases/'+rev+'/">' in (root/'index.html').read_text()
    prefix='releases/'+rev+'/';listed={k.removeprefix(prefix):v for k,v in files.items() if k.startswith(prefix)}
    assert entry_assets((root/'index.html').read_text(),listed)==entry_assets((root/prefix/'index.html').read_text(),listed)
    print('Verified',len(files),'release files for',rev)
    return m
def get(url):
    req=urllib.request.Request(url,headers={'Cache-Control':'no-cache','User-Agent':'EAI-Fruitscan-Publication-Check'})
    with urllib.request.urlopen(req,timeout=40) as res:
        if res.status!=200:raise ValueError(res.status)
        return res.read()
def page_title(html):
    matches=re.findall(r'<title(?:\s[^>]*)?>([^<]*)</title>',html,re.IGNORECASE)
    if len(matches)!=1 or not matches[0].strip():raise ValueError('missing or ambiguous page title')
    return matches[0]
# Known Cloudflare edge representations only. Everything else, including
# HTML body, scripts, attributes, and all release assets, stays byte-exact.
_SEARCH_META = (
    b'<meta name="agent:instructions" content="Use this search API to find relevant content across this site with keywords or natural-language queries, instead of crawling individual pages. Results are returned in Markdown.">'
    b'<meta name="agent:endpoint" content="{host}/.well-known/search?q={query}">'
    b'<meta name="agent:method" content="GET">'
    b'<meta name="agent:documentation" content="https://developers.cloudflare.com/ai-search/how-to/search-for-agents/">'
)
_EDGE_RUM = re.compile(rb'<script\b(?=[^>]*\bsrc=["\x27]https://static\.cloudflareinsights\.com/beacon\.min\.js/v[^\x22\x27]+["\x27])[^>]*></script>', re.I)
_BEACON_ATTRS = {'src','type','integrity','data-cf-beacon','crossorigin','async','defer'}
def _valid_beacon(fragment):
    class Parser(HTMLParser):
        def __init__(self):super().__init__();self.tags=[];self.other=False
        def handle_starttag(self,tag,attrs):self.tags.append((tag,attrs))
        def handle_endtag(self,tag):self.tags.append((tag,None))
        def handle_data(self,data):self.other=True
        def handle_comment(self,data):self.other=True
    parser=Parser();parser.feed(fragment.decode('utf-8'));parser.close()
    if parser.other or len(parser.tags)!=2 or parser.tags[0][0]!='script' or parser.tags[-1]!=('script',None):return False
    attrs=parser.tags[0][1];a=dict(attrs)
    return len(a)==len(attrs) and not set(a)-_BEACON_ATTRS and bool(re.fullmatch(r'https://static\.cloudflareinsights\.com/beacon\.min\.js/v[a-zA-Z0-9]+',a.get('src') or ''))
def html_matches_release(received,expected,host):
    if received==expected:return True
    if host not in ('https://eaimodel.nl','https://www.eaimodel.nl'):return False
    meta=_SEARCH_META.replace(b'{host}',host.encode())
    if received.count(meta)==1 and 0<=received.find(meta)<received.find(b'</head>'):
        received=received.replace(meta,b'',1)
    if received==expected:return True
    candidates=list(_EDGE_RUM.finditer(received))
    if len(candidates)!=1 or not _valid_beacon(candidates[0].group()):return False
    match=candidates[0]
    before,after=received[:match.start()],received[match.end():]
    return before+after==expected or (after.startswith(b'\n') and before+after[1:]==expected)

def live(root,rev):
    m=verify(root,rev)
    for host in ('https://eaimodel.nl','https://www.eaimodel.nl'):
        site=host+'/fruitscan/'
        # Host-injected metadata is allowed only in page HTML; all other assets exact.
        for attempt in range(5):
            try:
                current=json.loads(get(site+'publication.json?release='+rev));assert current==m
                # Both the route entry and the immutable HTML are verified against
                # their own complete artifact bytes, with bounded edge exceptions only.
                for name,r in m['files'].items():
                    b=get(site+('' if name=='index.html' else name)+'?release='+rev)
                    if name.endswith('index.html'):
                        if not html_matches_release(b,(root/name).read_bytes(),host):raise ValueError('HTML mismatch '+name)
                    elif len(b)!=r['bytes'] or sha(b)!=r['sha256']:raise ValueError('mismatch '+name)
                print(host,'verified',len(m['files']),'files and publication manifest');break
            except (OSError,ValueError,AssertionError) as e:
                if attempt==4:raise
                print('Not yet current',host,str(e));time.sleep(10)
if __name__=='__main__':
    command,*args=sys.argv[1:]
    if command=='package':package(P(args[0]),P(args[1]),args[2])
    elif command=='verify':verify(P(args[0]),args[1])
    elif command=='live':live(P(args[0]),args[1])
    else:raise SystemExit('unknown command')
