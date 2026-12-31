"""The live check accepts only what Cloudflare is known to add; everything else must match."""
import hashlib
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from verify_ui import _SEARCH_META, first_difference, html_matches_release

PAGE = b'<!doctype html><html><head><title>A</title></head><body>inhoud</body></html>'
BEACON = b'<script defer src="https://static.cloudflareinsights.com/beacon.min.js/v833ccba57c9e4d2798f2e76cebdd09a1" data-cf-beacon=\'{"token":"x"}\' crossorigin="anonymous"></script>'


class LiveHtmlMatchTests(unittest.TestCase):
    def match(self, data):
        return html_matches_release(data, hashlib.sha256(PAGE).hexdigest())

    def test_known_additions(self):
        self.assertEqual(self.match(PAGE), (True, False))
        for host in (b'eaimodel.nl', b'www.eaimodel.nl'):
            page = PAGE.replace(b'</head>', _SEARCH_META.replace(b'{host}', host) + b'</head>')
            self.assertEqual(self.match(page), (True, False), host)
            self.assertEqual(self.match(page.replace(b'</body>', BEACON + b'</body>')), (True, True), host)

    def test_page_without_written_head(self):
        plain = b'<!doctype html><html lang="nl"><meta charset="utf-8"><title>A</title><main>inhoud</main></html>'
        digest = hashlib.sha256(plain).hexdigest()
        meta = _SEARCH_META.replace(b'{host}', b'eaimodel.nl')
        self.assertEqual(html_matches_release(plain.replace(b'<title>', meta + b'<title>'), digest), (True, False))
        for changed in (
            plain.replace(b'<title>', meta + meta + b'<title>'),
            plain.replace(b'<title>', meta + b'<title>').replace(b'inhoud', b'anders'),
            plain.replace(b'<title>', meta.replace(b'"GET"', b'"POST"') + b'<title>'),
        ):
            self.assertEqual(html_matches_release(changed, digest), (False, False))

    def test_difference_is_explained(self):
        text = first_difference(PAGE.replace(b'inhoud', b'anders'), PAGE)
        self.assertIn('anders', text)
        self.assertIn(str(PAGE.index(b'inhoud')), text)

    def test_other_changes_still_fail(self):
        meta = _SEARCH_META.replace(b'{host}', b'eaimodel.nl')
        page = PAGE.replace(b'</head>', meta + b'</head>')
        for changed in (
            page.replace(b'inhoud', b'anders'),
            page.replace(b'"GET"', b'"POST"'),
            PAGE.replace(b'</head>', meta + meta + b'</head>'),
            PAGE.replace(b'</body>', meta + b'</body>'),
            PAGE.replace(b'</head>', _SEARCH_META.replace(b'{host}', b'example.com') + b'</head>'),
            page.replace(b'</body>', b'<script>1</script></body>'),
        ):
            self.assertEqual(self.match(changed), (False, False))


if __name__ == '__main__':
    unittest.main()
