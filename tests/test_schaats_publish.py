import hashlib
import importlib.util
import json
import shutil
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("schaats_publication", ROOT / "scripts/schaats_publication.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class SchaatsPublication(unittest.TestCase):
    def test_exact_source_bundle_and_local_only_page(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            module.publish_schaats(ROOT, out)
            for f in module.FILES:
                self.assertEqual((ROOT / "schaats" / f).read_bytes(), (out / "schaats" / f).read_bytes())
            html = (out / "schaats/index.html").read_text()
            self.assertIn("connect-src 'none'", html)
            self.assertNotIn("site-analytics.js", html)
            self.assertIn('id="radius"', html)
            self.assertIn('id="machine-stopped"', html)
            self.assertIn('id="source-tag"', html)
            self.assertFalse((out / "schaats/tests").exists())

    def test_changed_source_blocks_the_entire_copy(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / "repo"
            shutil.copytree(ROOT / "schaats", root / "schaats")
            (root / "schaats/src/app.mjs").write_text("changed")
            out = Path(tmp) / "out"
            with self.assertRaisesRegex(ValueError, "bronhash verschilt"):
                module.publish_schaats(root, out)
            self.assertFalse(out.exists())

    def test_record_and_ui_preservation(self):
        record = json.loads((ROOT / "schaats/publication.json").read_text())
        self.assertEqual(record["repository"], "https://github.com/E-AI-MODEL/schaats")
        self.assertEqual(record["status"], "experimental")
        for f, expected in record["files"].items():
            self.assertEqual(hashlib.sha256((ROOT / "schaats" / f).read_bytes()).hexdigest(), expected)
        prepare = (ROOT / "scripts/prepare_ui.py").read_text()
        self.assertIn("'schaats'", prepare.split("ALIASES =")[0])
        self.assertIn('"/schaats/",', (ROOT / "scripts/build_site.py").read_text())
        deploy = (ROOT / ".github/workflows/deploy-theory7.yml").read_text()
        self.assertIn('put candidate/site-build/schaats/.htaccess -o /schaats/.htaccess', deploy)
        self.assertIn('python scripts/verify_schaats_live.py --root candidate/site-build', deploy)


if __name__ == "__main__":
    unittest.main()
