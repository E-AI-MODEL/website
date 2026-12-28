#!/usr/bin/env python3
"""Deterministic, route-only Fruitscan release. No credentials or remote writes."""
import hashlib,json,pathlib,re,shutil,sys,time,urllib.request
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
def package(src,root,rev):
    check_revision(rev)
    if root.exists():raise ValueError('publication must not already exist')
    listed=entries(src)
    for need in ('index.html','model/model.json','fixtures/banana_orange.jpg'):
        if need not in listed:raise ValueError('missing '+need)
    if len([k for k in listed if k.startswith('model/group')])!=5:raise ValueError('model incomplete')
    dest=root/'releases'/rev;shutil.copytree(src,dest)
    template=(dest/'index.html').read_text();assert template.count('<head>')==1
    if '<base ' in template:raise ValueError('unexpected source base tag')
    index=template.replace('<head>',f'<head><base href="./releases/{rev}/"><meta name="fruitscan-source" content="{rev}">',1)
    (root/'index.html').write_text(index)
    manifest={'source':'E-AI-MODEL/Fruitscan','commit':rev,'files':entries(root)}
    (root/'publication.json').write_text(json.dumps(manifest,sort_keys=True,indent=2)+'\n')
    verify(root,rev)
def verify(root,rev):
    check_revision(rev);m=json.loads((root/'publication.json').read_bytes());assert m['source']=='E-AI-MODEL/Fruitscan' and m['commit']==rev
    files=entries(root);files.pop('publication.json');assert files==m['files'];assert all(k=='index.html' or k.startswith('releases/'+rev+'/') for k in files);assert '<base href="./releases/'+rev+'/">' in (root/'index.html').read_text();print('Verified',len(files),'release files for',rev)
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
def live(root,rev):
    m=verify(root,rev)
    for host in ('https://eaimodel.nl','https://www.eaimodel.nl'):
        site=host+'/fruitscan/'
        # Host-injected metadata is allowed only in page HTML; all other assets exact.
        for attempt in range(5):
            try:
                current=json.loads(get(site+'publication.json?release='+rev));assert current==m
                html=get(site+'?release='+rev).decode('utf-8');expected=(root/'index.html').read_text();
                script=re.search(r'<script type="module"[^>]*src="([^"]+)"',expected);assert script and script.group(1) in html and page_title(html)==page_title(expected) and f'<base href="./releases/{rev}/">' in html and f'name="fruitscan-source" content="{rev}"' in html
                for name,r in m['files'].items():
                    if name=='index.html':continue
                    b=get(site+name+'?release='+rev)
                    if name.endswith('/index.html'):
                        # Source HTML may receive host metadata. Script URL and title must match, every asset is independently exact.
                        if script.group(1) not in b.decode() or page_title(b.decode())!=page_title(expected):raise ValueError(name)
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
