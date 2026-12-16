import tempfile
import unittest
from pathlib import Path
from scripts.acoustic_publication import digest_tree, verify, verify_atelier, verify_product
import hashlib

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

    def test_exact_atelier_and_reject_tampering(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "atelier.html"
            path.write_bytes(b"tested")
            pin = {"atelier_bytes": 6, "atelier_sha256": hashlib.sha256(b"tested").hexdigest()}
            verify_atelier(path, pin)
            path.write_bytes(b"edited")
            with self.assertRaises(ValueError):
                verify_atelier(path, pin)

    def test_exact_unified_product_and_reject_tampering(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "product.html"
            path.write_bytes(b"tested")
            pin = {"product_bytes": 6, "product_sha256": hashlib.sha256(b"tested").hexdigest()}
            verify_product(path, pin)
            path.write_bytes(b"edited")
            with self.assertRaises(ValueError):
                verify_product(path, pin)
