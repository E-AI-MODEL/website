import json, pathlib, sys, tempfile, unittest
from unittest.mock import patch
from urllib.parse import urlparse
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/'scripts'))
import fruitscan_publication as pub
REV='a'*40
class FruitscanPublicationTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory(); self.root=pathlib.Path(self.tmp.name); self.src=self.root/'dist'; self.src.mkdir()
  (self.src/'index.html').write_text('<html><head><title>EAI Fruitscan</title><script type="module" src="./assets/index-a.js"></script><link rel="stylesheet" href="./assets/index-a.css"></head><body></body></html>'); (self.src/'assets').mkdir(); (self.src/'assets/index-a.js').write_bytes(b'test-js'); (self.src/'assets/index-a.css').write_bytes(b'test-css')
  (self.src/'model').mkdir(); (self.src/'model/model.json').write_text('{}'); (self.src/'fixtures').mkdir(); (self.src/'fixtures/banana_orange.jpg').write_bytes(b'test')
  for i in range(5): (self.src/f'model/group{i}').write_bytes(bytes([i]))
 def tearDown(self): self.tmp.cleanup()
 def test_packages_only_release(self):
  target=self.root/'publication'; pub.package(self.src,target,REV);m=pub.verify(target,REV);self.assertEqual(m['commit'],REV);self.assertIn(f'<base href="./releases/{REV}/">',(target/'index.html').read_text());self.assertEqual(set(x.name for x in target.iterdir()),{'index.html','publication.json','releases'})
 def test_wrong_commit_and_mutation_rejected(self):
  with self.assertRaises(ValueError):pub.package(self.src,self.root/'wrong','main')
  target=self.root/'publication';pub.package(self.src,target,REV);(target/'releases'/REV/'model/group1').write_bytes(b'changed')
  with self.assertRaises(AssertionError):pub.verify(target,REV)
 def test_symlink_rejected(self):
  (self.src/'escape').symlink_to(self.root/'not-a-source')
  with self.assertRaises(ValueError):pub.package(self.src,self.root/'publication',REV)
 def test_live_uses_validated_artifact_title_and_rejects_mismatch(self):
  path=self.src/'index.html';path.write_text('<html><head><title>EAI Matter</title><script type="module" src="./assets/index-a.js"></script></head><body></body></html>')
  target=self.root/'publication';pub.package(self.src,target,REV)
  def response(url):
   relative=urlparse(url).path.removeprefix('/fruitscan/');file=target/(relative or 'index.html');b=file.read_bytes()
   if file.name=='index.html':return b.replace(b'</head>', b'<meta name="host-test" content="1"></head>')
   return b
  with patch.object(pub,'get',side_effect=response):pub.live(target,REV)
  def wrong_title(url):
   b=response(url)
   if urlparse(url).path.endswith('/index.html'):return b.replace(b'<title>EAI Matter</title>',b'<title>Old title</title>')
   return b
  with patch.object(pub,'get',side_effect=wrong_title),patch.object(pub.time,'sleep'):
   with self.assertRaises(ValueError):pub.live(target,REV)
 def test_rejects_root_relative_module_and_missing_stylesheet(self):
  path=self.src/'index.html'; original=path.read_text(); path.write_text(original.replace('./assets/index-a.js','/assets/index-a.js'))
  with self.assertRaisesRegex(ValueError,'release asset'):pub.package(self.src,self.root/'bad-root',REV)
  path.write_text(original.replace('./assets/index-a.css','./assets/missing.css'))
  with self.assertRaisesRegex(ValueError,'release asset'):pub.package(self.src,self.root/'bad-css',REV)
 def test_only_exact_live_cloudflare_beacon_is_ignored(self):
  target=self.root/'publication';pub.package(self.src,target,REV);m=pub.verify(target,REV)
  beacon='https://static.cloudflareinsights.com/beacon.min.js/vce701823e78c4301a35b7e07294d87301792088814092'
  def response(url):
   relative=urlparse(url).path.removeprefix('/fruitscan/');file=target/(relative or 'index.html');b=file.read_bytes()
   if file.name=='index.html':return b.replace(b'</head>',f'<link rel="modulepreload" href="{beacon}"><script type="module" src="{beacon}"></script></head>'.encode())
   return b
  with patch.object(pub,'get',side_effect=response):pub.live(target,REV)
  source=(self.src/'index.html').read_text();listed={k:v for k,v in m['files'].items() if k.startswith('releases/'+REV+'/')};listed={k.removeprefix('releases/'+REV+'/'):v for k,v in listed.items()}
  extra=f'<script type="module" src="{beacon}"></script>'
  with self.assertRaises(ValueError):pub.entry_assets(source+extra,listed)
  for invalid in (beacon.replace('static.cloudflareinsights.com','attacker.example'),beacon+'?x=1',beacon.replace('beacon.min.js','different.js')):
   with self.assertRaises(ValueError):pub.entry_assets(source+f'<script type="module" src="{invalid}"></script>',listed,live=True)
  with self.assertRaises(ValueError):pub.entry_assets(source.replace('./assets/index-a.js',beacon),listed,live=True)
  with self.assertRaises(ValueError):pub.entry_assets(source+f'<link rel="stylesheet" href="{beacon}">',listed,live=True)
if __name__=='__main__':unittest.main()
