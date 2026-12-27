import json, pathlib, sys, tempfile, unittest
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/'scripts'))
import fruitscan_publication as pub
REV='a'*40
class FruitscanPublicationTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory(); self.root=pathlib.Path(self.tmp.name); self.src=self.root/'dist'; self.src.mkdir()
  (self.src/'index.html').write_text('<html><head><title>EAI Fruitscan</title></head><body></body></html>')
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
if __name__=='__main__':unittest.main()
