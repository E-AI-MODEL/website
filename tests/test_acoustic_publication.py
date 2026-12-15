import tempfile
import unittest
from pathlib import Path
from scripts.acoustic_publication import digest_tree, verify

class AcousticPublicationTest(unittest.TestCase):
    def test_exact_tree_and_tamper(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp)
            (path / "index.html").write_bytes(b"test")
            count, digest = digest_tree(path)
            pin = {"dist_files": count, "dist_manifest_sha256": digest}
            verify(path, pin)
            (path / "index.html").write_bytes(b"changed")
            with self.assertRaises(ValueError):
                verify(path, pin)

    def test_refuse_extra_file(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp)
            (path / "a.mjs").write_bytes(b"test")
            count, digest = digest_tree(path)
            (path / "extra.js").write_bytes(b"extra")
            with self.assertRaises(ValueError):
                verify(path, {"dist_files": count, "dist_manifest_sha256": digest})
