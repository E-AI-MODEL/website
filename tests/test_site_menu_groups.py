"""Controleer openbare menulinks en de echte broncatalogi van de proeven."""
import unittest
import tempfile
from bs4 import BeautifulSoup
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from prepare_ui import (groups, menu_note, trail, navigation, experiment_sections, education_sections, site_search_records)
from equal_cards import tools_page


class PublicMenuTests(unittest.TestCase):
    def test_vijf_onderwerpen_met_hooguit_zes_links(self):
        root = Path(__file__).resolve().parents[1]
        for en in (False, True):
            with self.subTest(taal='en' if en else 'nl'):
                sections = dict(groups(en))
                self.assertEqual(list(sections), ['The model', 'Education', 'Subjects and labs', 'Create', 'Research and articles', 'About EAI'] if en else
                                 ['Het model', 'Onderwijs', 'Vakken en proeven', 'Zelf maken', 'Onderzoek en artikelen', 'Over EAI'])
                self.assertLessEqual(max(map(len, sections.values())), 6)
                addresses = [url for links in sections.values() for _, url in links]
                self.assertEqual(len(addresses), len(set(addresses)))
                for url in ('/tools/science-observatory/labs/natuurkunde/', '/tools/kader/'):
                    self.assertNotIn(url, addresses)
                for url in addresses:
                    self.assertTrue(menu_note(url, en) or url in ('/nl/over/', '/en/about/', '/nl/insights/', '/en/insights/'), url)
                overview = '/en/tools/' if en else '/nl/tools/'
                page = BeautifulSoup((root / overview.strip('/') / 'index.html').read_text(encoding='utf-8'), 'html.parser')
                tools_page(page, en)
                for anchor in (url.split('#')[1] for url in addresses if '#' in url):
                    self.assertEqual(len(page.select('#' + anchor)), 1, anchor)
                self.assertEqual(len(page.select('main a[href="/tools/kader/"]')), 1)
                header = BeautifulSoup(navigation(BeautifulSoup('<html><body></body></html>', 'html.parser'),
                                                   overview, en), 'html.parser')
                self.assertEqual(len(header.select('.eai-site-primary > .eai-site-drop')), 5)
                self.assertEqual(len(header.select('.eai-site-menu .eai-site-group')), 5)
                self.assertEqual(len(header.select('.eai-site-about a')), 2)
                self.assertEqual([a['href'] for a in header.select('.eai-site-drop a')],
                                 [a['href'] for a in header.select('.eai-site-group a')])
                self.assertEqual(len(header.select('.eai-site-group.is-current')), 1)
                self.assertEqual(len(header.select('.eai-site-group a[aria-current]')), 1)
                self.assertTrue(header.select_one('#eai-site-search-input[type=search]'))

    def test_kruimelpad_toont_plek_en_blijft_weg_waar_het_niets_toevoegt(self):
        page = BeautifulSoup('<html><body><main><h1>Eerste poging.</h1></main></body></html>', 'html.parser')
        steps = BeautifulSoup(trail(page, '/werkvormen/first-attempt/index.html', False), 'html.parser').select('li')
        self.assertEqual([step.get_text() for step in steps][:3], ['Home', 'Onderwijs', 'EAI Toolbox'])
        self.assertEqual(steps[-1]['aria-current'], 'page')
        for path in ('/nl/', '/nl/tools/', '/nl/onderwijs/', '/tools/beyond-explainability/', '/onderwijsin/'):
            self.assertEqual(trail(page, path, False), '', path)

    def test_proeven_hebben_allemaal_een_rechtstreekse_aanwezige_bestemming(self):
        for en in (False, True):
            with self.subTest(taal='en' if en else 'nl'):
                sections = experiment_sections(en)
                self.assertEqual(len(sections), 7)
                physic = sections[0][1]
                physics_urls = [url for _, entries in physic for _, url, _ in entries]
                self.assertEqual(len(physics_urls), 53)
                self.assertEqual(len(set(physics_urls)), 53)
                self.assertEqual(physic[0][0], 'Krachten en beweging' if not en else 'Forces and motion')
                self.assertIn('Elektriciteit en magnetisme' if not en else 'Electricity and magnetism',
                              [name for name, _ in physic])
                self.assertIn('/tools/science-observatory/labs/natuurkunde/#lever', physics_urls)
                self.assertIn('/tools/science-observatory/labs/natuurkunde/#projectile', physics_urls)
                maths = sections[1][1]
                self.assertEqual(len(maths), 2)
                for title, models in maths:
                    self.assertGreaterEqual(len(models), 6, title)
                    for label, url, _ in models:
                        self.assertTrue(label, title)
                        self.assertIn('/#', url)
                galaxy = sections[3][1][0][1]
                self.assertEqual(len(galaxy), 6)
                self.assertIn('/tools/melkweg-lab/#atlas', [u for _,u,_ in galaxy])
                self.assertEqual(len([entry for _, subgroup in sections[3][1] for entry in subgroup if '/tools/melkweg-lab/#' in entry[1]]), 6)
                self.assertIn('/tools/abyss/', [u for _, grp in sections[4][1] for _, u, _ in grp])
                self.assertIn('/tools/anatomie/labs/hartslag/', [u for _,grp in sections[2][1] for _,u,_ in grp])

    def test_alle_werkvormen_rechtstreeks_via_onderwijs_te_vinden(self):
        sections = education_sections(False)
        all_urls = [url for _, entries in sections for _, url, _ in entries]
        workforms = [url for url in all_urls if url.startswith('/werkvormen/') and url != '/werkvormen/']
        self.assertGreaterEqual(len(workforms), 50)
        self.assertEqual(len(set(workforms)), len(workforms))
        self.assertIn('/werkvormen/justification-mapping/', workforms)
        self.assertIn('/werkvormen/accept-adapt-reject/', workforms)
        names = [name for name, _ in sections]
        self.assertIn('Hulp en feedback tijdens het leren', names)
        self.assertIn('Bronnen en argumenten beoordelen', names)
        self.assertIn('Denk- en leerproces zichtbaar maken', names)
        self.assertNotIn('Werkvormen A–H', names)
        self.assertEqual(len(names), 7)
        soup = BeautifulSoup('<html><body></body></html>', 'html.parser')
        header = BeautifulSoup(navigation(soup, '/nl/onderwijs/', False), 'html.parser')
        self.assertEqual(len(header.select('.eai-site-menu a[href="/werkvormen/"]')), 1)
        self.assertEqual(len(header.select('.eai-site-menu a[href^="/werkvormen/"]')), 1)
        addresses = {entry['url'] for entry in site_search_records(Path(__file__).resolve().parents[1] / 'does-not-exist')}
        self.assertTrue(set(workforms).issubset(addresses))

    def test_zoekindex_en_menu_delen_dezelfde_bestemmingen(self):
        index = site_search_records(Path(__file__).resolve().parents[1] / 'does-not-exist')
        addresses = {record['url'] for record in index}
        self.assertEqual(len(addresses), len(index))
        self.assertIn('/tools/science-observatory/labs/natuurkunde/#lever', addresses)
        self.assertIn('/tools/science-observatory/labs/wiskunde-a/#binom', addresses)
        self.assertIn('/tools/melkweg-lab/#dynamics', addresses)
        self.assertIn('/tools/html-galerij/', addresses)
        self.assertNotIn('/beheer/', addresses)
        self.assertNotIn('/leif/beheer/', addresses)
        self.assertIn('/tools/abyss/', addresses)
        self.assertNotIn('/tools/science-observatory/labs/melkweg/', addresses)
        self.assertNotIn('/tools/science-observatory/labs/melkweg/#dynamics', addresses)
        by_url = {record['url']: record for record in index}
        workform = by_url['/werkvormen/justification-mapping/']
        self.assertIn('Keuzes', workform['title'])
        self.assertGreater(len(workform['description']), 35)
        self.assertIn('Denk- en leerproces zichtbaar maken', workform['category'])
        maths = by_url['/tools/science-observatory/labs/wiskunde-a/#binom']
        self.assertIn('kansverdeling', maths['description'].lower())
        self.assertIn('Wiskunde', maths['category'])

    def test_paginabeschrijving_behoudt_de_onderwerpcategorie(self):
        with tempfile.TemporaryDirectory() as temp:
            target = Path(temp) / 'nl' / 'model' / 'index.html'
            target.parent.mkdir(parents=True)
            target.write_text(
                '<html><head><meta name="description" content="Een uitgewerkte uitleg van het EAI-model met proces, fase, kernhandeling en AI."></head>'
                '<body><h1>Begin bij het leren</h1></body></html>', encoding='utf-8')
            records = {item['url']: item for item in site_search_records(Path(temp))}
            model = records['/nl/model/']
            self.assertEqual(model['category'], 'Het model')
            self.assertIn('kernhandeling', model['description'])

    def test_menu_en_volledige_zoekindex_op_mobiel_en_desktop(self):
        for en, path in ((False, '/nl/tools/'), (True, '/en/tools/')):
            with self.subTest(taal='en' if en else 'nl'):
                soup = BeautifulSoup('<html><head></head><body></body></html>', 'html.parser')
                header = BeautifulSoup(navigation(soup, path, en), 'html.parser')
                self.assertEqual(len(header.select('.eai-site-primary > .eai-site-drop')), 5)
                self.assertEqual(len(header.select('.eai-site-menu .eai-site-group')), 5)
                self.assertTrue(header.select_one('#eai-site-search-input[type=search]'))
                self.assertFalse(header.select('.eai-site-model-links'))
                self.assertFalse(header.select('a[href*="/labs/natuurkunde/#"]'))
                addresses = {item['url'] for item in site_search_records(Path(__file__).resolve().parents[1] / 'does-not-exist')}
                self.assertIn('/tools/science-observatory/labs/natuurkunde/#lever', addresses)
                self.assertIn('/tools/anatomie/labs/hartslag/', addresses)
                self.assertIn('/tools/melkweg-lab/#gaia', addresses)


if __name__ == '__main__':
    unittest.main()
