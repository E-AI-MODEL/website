"""Share previews preserve the human-visible claims and existing route semantics."""
from pathlib import Path
import sys
import unittest
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from public_metadata import enrich_head, IMAGE

class PublicMetadataTests(unittest.TestCase):
    def test_existing_title_description_body_and_canonical(self):
        page = '<html lang="nl"><head><title>Onderzoek &amp; bronnen</title><meta name="description" content="Onderzoek, geen gevalideerde conclusie."><link rel="canonical" href="https://eaimodel.nl/onderzoek/"></head><body><main><h1>Menselijke bron</h1><script>const s = "<head>";</script></main></body></html>'
        result = enrich_head(page, '/onderzoek/')
        self.assertEqual(page.split('</head>')[1], result.split('</head>')[1])
        s = BeautifulSoup(result, 'html.parser')
        self.assertEqual(s.find('meta', property='og:description')['content'], 'Onderzoek, geen gevalideerde conclusie.')
        self.assertEqual(s.find('meta', property='og:title')['content'], 'Onderzoek & bronnen')
        self.assertEqual(s.find('meta', property='og:image')['content'], IMAGE)
        self.assertEqual(s.find('meta', attrs={'name':'twitter:title'})['content'], 'Onderzoek & bronnen')
        self.assertEqual(enrich_head(result, '/onderzoek/'), result)

    def test_noindex_redirect_and_different_canonical_unchanged(self):
        for extra in ('<meta name="robots" content="noindex,follow">', '<meta http-equiv="refresh" content="0;url=/ander/">', '<link rel="canonical" href="https://eaimodel.nl/ander/">'):
            page = '<head><title>Title</title><meta name="description" content="Description">'+extra+'</head><body></body>'
            self.assertEqual(enrich_head(page, '/route/'), page)

    def test_do_not_invent_description_and_preserve_custom_preview(self):
        page='<head><title>T</title></head><body><p>Not a summary.</p></body>'
        self.assertEqual(enrich_head(page, '/unknown/'), page)
        page='<head><title>T</title><meta name="description" content="Existing"><meta property="og:image" content="https://eaimodel.nl/cover.png"></head>'
        s=BeautifulSoup(enrich_head(page, '/route/'), 'html.parser')
        self.assertEqual([x['content'] for x in s.find_all('meta',property='og:image')], ['https://eaimodel.nl/cover.png'])
        self.assertEqual(s.find('meta', attrs={'name':'twitter:image'})['content'], 'https://eaimodel.nl/cover.png')
        self.assertEqual(s.find('link', rel='canonical')['href'],'https://eaimodel.nl/route/')

    def test_source_controls_have_accessible_names(self):
        cases=(('tools/eaigit/index.html','stepPrompt'),('content/eaimesh/start.html','txt'),('content/science-observatory/labs/wiskunde-a.html','clockRange'),('content/science-observatory/labs/wiskunde-b.html','clockRange'),('content/wihtml/verdubbelen-halveren-v9.html','ownNotes'))
        for rel,id_ in cases:
            with self.subTest(rel=rel):
                s=BeautifulSoup((ROOT/rel).read_text(encoding='utf-8'), 'html.parser')
                self.assertTrue(s.find(id=id_).get('aria-label'))

    def test_valid_shared_image(self):
        data = (ROOT/'assets/eai-social.png').read_bytes()
        self.assertEqual(data[:8], b'\x89PNG\r\n\x1a\n')
        self.assertEqual(int.from_bytes(data[16:20],'big'),1200)
        self.assertEqual(int.from_bytes(data[20:24],'big'),630)

if __name__ == '__main__':
    unittest.main()
