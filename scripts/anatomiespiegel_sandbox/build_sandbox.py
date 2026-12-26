#!/usr/bin/env python3
"""Build a non-deployed test page on top of existing verified lab assets."""
import argparse,hashlib,json,pathlib,shutil,urllib.request
SOURCE=pathlib.Path(__file__).parent
p=argparse.ArgumentParser();p.add_argument('--lab',required=True,type=pathlib.Path);p.add_argument('--cache',type=pathlib.Path);a=p.parse_args()
lab=a.lab;dest=lab/'sandbox';dest.mkdir(parents=True,exist_ok=True);fixtures=dest/'fixtures';fixtures.mkdir(exist_ok=True)
for name in ('sandbox.html','sandbox.mjs','roll.mjs','fixtures.lock.json','README.md'):
 shutil.copyfile(SOURCE/name,dest/name)
# Exactly the same module as the existing draft, not a rewritten baseline.
shutil.copyfile(lab/'arm-registration.mjs',dest/'arm-registration.mjs')
# Reuse the existing authored teaching/terminology code, byte-for-byte.
content=SOURCE.parent.parent/'content/anatomie'
for filename in ('guide','teaching','sourceMap'):
 shutil.copyfile(content/(filename+'.js'),dest/('atlas-'+filename+'.mjs'))
lock=json.loads((SOURCE/'fixtures.lock.json').read_text())
for item in lock['assets']:
 if not item['name'].endswith('.task'):continue
 path=fixtures/item['name']
 if a.cache:
  candidate=a.cache/('model' if item['name'].endswith('.task') else 'fixtures')/item['name']; data=candidate.read_bytes()
 else:
  request=urllib.request.Request(item['url'],headers={'User-Agent':'EAI-Anatomiespiegel-Sandbox/1.0 (educational research)'})
  with urllib.request.urlopen(request,timeout=60) as response:data=response.read(item['bytes']+1)
 if len(data)!=item['bytes'] or hashlib.sha256(data).hexdigest()!=item['sha256']:raise ValueError(f"Pinned fixture mismatch: {item['name']}")
 path.write_bytes(data)
for sample in lock['samples']:
 name=sample['frame'];data=(SOURCE/'frames'/name).read_bytes()
 if len(data)!=sample['frame_bytes'] or hashlib.sha256(data).hexdigest()!=sample['frame_sha256']:raise ValueError(f"Pinned frame mismatch: {name}")
 (fixtures/name).write_bytes(data)
print(f"Sandbox ready, {len(lock['samples'])} preregistered public-image/video samples. No production deployment.")
