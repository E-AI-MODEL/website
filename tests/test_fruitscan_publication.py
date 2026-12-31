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
  (self.src/'produce-model').mkdir()
  for name in pub.ENGINE_FILES: (self.src/'produce-model'/name).write_bytes(name.encode())
  self.stamp('combined')
 def stamp(self,engine): (self.src/'product-engine.json').write_text(json.dumps({'engine':engine,'files':{n:pub.sha(n.encode()) for n in pub.ENGINE_FILES}}))
 def tearDown(self): self.tmp.cleanup()
 def test_packages_only_release(self):
  target=self.root/'publication'; pub.package(self.src,target,REV);m=pub.verify(target,REV);self.assertEqual(m['commit'],REV);self.assertIn(f'<base href="./releases/{REV}/">',(target/'index.html').read_text());self.assertEqual(set(x.name for x in target.iterdir()),{'index.html','publication.json','releases'})
 def test_wrong_commit_and_mutation_rejected(self):
  with self.assertRaises(ValueError):pub.package(self.src,self.root/'wrong','main')
  target=self.root/'publication';pub.package(self.src,target,REV);(target/'releases'/REV/'model/group1').write_bytes(b'changed')
  with self.assertRaises(AssertionError):pub.verify(target,REV)
 def test_only_the_whole_product_engine_goes_out(self):
  self.stamp('shipped')
  with self.assertRaisesRegex(ValueError,'wrong product engine'):pub.package(self.src,self.root/'old',REV)
  self.stamp('combined');model=self.src/'produce-model/outline.onnx';model.write_bytes(b'other')
  with self.assertRaisesRegex(ValueError,'incomplete'):pub.package(self.src,self.root/'altered',REV)
  model.unlink()
  with self.assertRaisesRegex(ValueError,'incomplete'):pub.package(self.src,self.root/'half',REV)
  (self.src/'product-engine.json').unlink()
  with self.assertRaisesRegex(ValueError,'missing product-engine.json'):pub.package(self.src,self.root/'none',REV)
 def test_symlink_rejected(self):
  (self.src/'escape').symlink_to(self.root/'not-a-source')
  with self.assertRaises(ValueError):pub.package(self.src,self.root/'publication',REV)
 def test_live_uses_validated_artifact_title_and_rejects_mismatch(self):
  path=self.src/'index.html';path.write_text('<html><head><title>EAI Matter</title><script type="module" src="./assets/index-a.js"></script></head><body></body></html>')
  target=self.root/'publication';pub.package(self.src,target,REV)
  def response(url):
   relative=urlparse(url).path.removeprefix('/fruitscan/');file=target/(relative or 'index.html');b=file.read_bytes()
   if file.name=='index.html':return b.replace(b'</head>', pub._SEARCH_META.replace(b'{host}',('https://'+urlparse(url).netloc).encode())+b'</head>').replace(b'</body>',b'<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js/vabc123" defer></script>\n</body>')
   return b
  with patch.object(pub,'get',side_effect=response):pub.live(target,REV)
  def wrong_title(url):
   b=response(url)
   if urlparse(url).path.endswith('/index.html'):return b.replace(b'<title>EAI Matter</title>',b'<title>Old title</title>')
   return b
  with patch.object(pub,'get',side_effect=wrong_title),patch.object(pub.time,'sleep'):
   with self.assertRaises(ValueError):pub.live(target,REV)
 def test_edge_exceptions_fail_closed(self):
  expected=(self.src/'index.html').read_bytes(); host='https://eaimodel.nl'
  meta=pub._SEARCH_META.replace(b'{host}',host.encode())
  rum=b'<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js/vabc123" defer></script>'
  valid=expected.replace(b'</head>',meta+b'</head>').replace(b'</body>',rum+b'</body>')
  self.assertTrue(pub.html_matches_release(valid,expected,host))
  self.assertFalse(pub.html_matches_release(valid,expected,'https://www.eaimodel.nl'))
  for bad in (valid.replace(b'</body>',b'<p>changed</p></body>'), valid.replace(rum,rum+rum), valid.replace(meta,meta+meta),valid.replace(b' defer>',b' onload="bad()">'),valid.replace(b' defer>',b' defer src="evil">'),valid.replace(b'vabc123',b'vabc123/evil'),valid.replace(b'></script>',b'>evil</script>'),valid.replace(b'test-js',b'changed').replace(b'./assets/index-a.js',b'./assets/other.js')):
   self.assertFalse(pub.html_matches_release(bad,expected,host))
 def test_rejects_root_relative_module_and_missing_stylesheet(self):
  path=self.src/'index.html'; original=path.read_text(); path.write_text(original.replace('./assets/index-a.js','/assets/index-a.js'))
  with self.assertRaisesRegex(ValueError,'release asset'):pub.package(self.src,self.root/'bad-root',REV)
  path.write_text(original.replace('./assets/index-a.css','./assets/missing.css'))
  with self.assertRaisesRegex(ValueError,'release asset'):pub.package(self.src,self.root/'bad-css',REV)
if __name__=='__main__':unittest.main()
