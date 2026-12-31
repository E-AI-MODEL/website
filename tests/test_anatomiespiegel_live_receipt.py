"""Independent artifact verification without live network traffic."""
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from verify_anatomiespiegel_live import HOSTS, LAB, MODULES, digest, expected_checks, verify_component
from verify_anatomiespiegel_live import SEARCH_META, SEARCH_META_WWW, mirror_html_matches_release


class AnatomiespiegelReceiptTests(unittest.TestCase):
    def test_exact_search_metadata_only(self):
        original = b'<!doctype html><html><head><title>Mirror</title></head><body>model</body></html>'
        injected = original.replace(b'</head>', SEARCH_META + b'</head>')
        self.assertEqual(mirror_html_matches_release(injected, digest(original)), (True, False))
        for altered in (
            injected.replace(b'name="agent:method" content="GET"', b'name="agent:method" content="POST"'),
            injected.replace(b'model', b'changed'),
            injected.replace(b'</head>', SEARCH_META + b'</head>'),
            injected.replace(b'</head>', b'<script>alert(1)</script></head>'),
            injected.replace(b'</head>', b'<meta name="agent:extra" content="anything"></head>'),
            original.replace(b'</body>', SEARCH_META + b'</body>'),
        ):
            self.assertEqual(mirror_html_matches_release(altered, digest(original)), (False, False))

    def test_search_metadata_of_the_www_host(self):
        original = b'<!doctype html><html><head><title>Mirror</title></head><body>model</body></html>'
        injected = original.replace(b'</head>', SEARCH_META_WWW + b'</head>')
        self.assertEqual(mirror_html_matches_release(injected, digest(original)), (True, False))
        for altered in (
            original.replace(b'</head>', SEARCH_META + SEARCH_META_WWW + b'</head>'),
            original.replace(b'</head>', SEARCH_META.replace(b'eaimodel.nl', b'example.com') + b'</head>'),
        ):
            self.assertEqual(mirror_html_matches_release(altered, digest(original)), (False, False))

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        lab = self.root / LAB.lstrip("/")
        lab.mkdir(parents=True)
        css = b".tool-rail{width:62px}"
        asset = f"/tools/anatomie/assets/anatomiespiegel-mirror-ui.{digest(css)[:16]}.css"
        destination = self.root / asset.lstrip("/")
        destination.parent.mkdir(parents=True)
        destination.write_bytes(css)
        (lab / "mirror-ui.css").write_bytes(css)
        # Minimal but genuine immutable module references.
        modules = []
        for module in MODULES:
            payload = ("// " + module).encode()
            name = f"anatomiespiegel-{Path(module).stem}.{digest(payload)[:16]}.mjs"
            (destination.parent/name).write_bytes(payload)
            modules.append("/tools/anatomie/assets/"+name)
        (lab / "index.html").write_text(
            '<!doctype html><link rel="stylesheet" href="' + asset + '">'
            '<section id="start-screen"></section>' + ''.join('<script type="module" src="'+url+'"></script>' for url in modules)
        )
        (lab / "arm.html").write_text('<meta http-equiv="refresh" content="0;url=./">')
        for module in MODULES:
            (lab / module).write_text("// " + module)
        self.css_path = destination
        self.cases = {host + path: (expected, mime)
                      for host in HOSTS for path, expected, mime in expected_checks(self.root)}
        self.failures = {}

    def fetch(self, url):
        data, mime = self.cases[url]
        status, final, content_type = 200, url, "text/" + mime
        return self.failures.get(url, (status, final, content_type, data))

    def verify(self):
        return verify_component(self.root, self.fetch, lambda data, expected: (digest(data) == expected, False))

    def test_exact_independent_receipt(self):
        result = self.verify()
        self.assertTrue(result["passed"])
        self.assertEqual(len(result["checks"]), 2 * (4 + len(MODULES)))
        self.assertEqual({row["url"] for row in result["checks"]}, set(self.cases))

    def test_stale_css_one_host_does_not_skip_other_checks(self):
        url = next(url for url in self.cases if url.startswith(HOSTS[1]) and url.endswith(".css"))
        self.failures[url] = (200, url, "text/css", b"stale")
        result = self.verify()
        self.assertFalse(result["passed"])
        failed = [row for row in result["checks"] if not row["passed"]]
        self.assertEqual([row["url"] for row in failed], [url])
        self.assertEqual(len(result["checks"]), len(self.cases))

    def test_old_arm_route_must_match_expected_redirect(self):
        url = HOSTS[0] + LAB + "arm.html"
        self.failures[url] = (200, url, "text/html", b"<meta http-equiv='refresh' content='0;url=./wrong'>")
        self.assertFalse(self.verify()["passed"])

    def test_artifact_tamper_fails_before_network(self):
        self.css_path.write_bytes(b"tamper")
        self.assertFalse(self.verify()["passed"])
        self.assertIn("build_error", self.verify())

    def test_module_tamper_fails_before_network(self):
        module = next(self.css_path.parent.glob("anatomiespiegel-*.mjs"))
        module.write_bytes(b"old incompatible menu code")
        result = self.verify()
        self.assertFalse(result["passed"])
        self.assertIn("Module fingerprint differs", result["build_error"])

    def test_workflow_independent_on_physics_failure_but_gated_on_upload(self):
        workflow = (Path(__file__).resolve().parents[1] / ".github/workflows/deploy-theory7.yml").read_text()
        upload = workflow.split("      - name: Publish assets before HTML\n", 1)[1]
        self.assertIn("id: publish_assets", upload.split("      - name:", 1)[0])
        physics = workflow.index("Verify the retired projectile route and retained physics lab")
        check = workflow.index("Verify live Anatomiespiegel independently")
        finish = workflow.index("Registreer de uitkomst na de livecontroles")
        self.assertLess(physics, check)
        self.assertLess(check, finish)
        block = workflow[check:finish]
        self.assertEqual(block.count("always() && !cancelled() && steps.deployment.outputs.id != '' && steps.publish_assets.outcome == 'success'"), 2)
        self.assertIn("name: anatomiespiegel-live-receipt-", block)
        self.assertNotIn("continue-on-error", block)
        self.assertIn("RESULT: ${{ job.status }}", workflow[finish:])


if __name__ == "__main__":
    unittest.main()

