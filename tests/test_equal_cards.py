"""Older and newer pages are listed the same way and end the same way."""
import json
import sys
import unittest
from pathlib import Path

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
import equal_cards


def page(relative):
    return BeautifulSoup((ROOT / relative).read_text(encoding='utf-8'), 'html.parser')


class EqualCardsTests(unittest.TestCase):
    def assert_equal_cards(self, cards):
        for card in cards:
            self.assertTrue(card.select_one('.eai-equal-art svg'), card['href'])
            self.assertTrue(card.strong.get_text(strip=True), card['href'])
            self.assertGreater(len(card.span.get_text(strip=True)), 15, card['href'])

    def test_every_tool_and_game_has_a_full_card(self):
        registered = {entry['url'] for entry in json.loads((ROOT / 'catalog/website-register.json').read_text(encoding='utf-8'))['pages']}
        for en, relative in ((False, 'nl/tools/index.html'), (True, 'en/tools/index.html')):
            soup = page(relative)
            before = {a['href'] for a in soup.select('aside.eai-explore-other a[href]')}
            equal_cards.tools_page(soup, en)
            equal_cards.tools_page(soup, en)
            cards = soup.select('.eai-equal-card')
            self.assertEqual(len(cards), len(equal_cards.TOOLS) + len(equal_cards.GAMES))
            self.assertTrue(before <= {card['href'] for card in cards})
            self.assertTrue({card['href'] for card in cards} <= registered)
            self.assertFalse(soup.select('aside.eai-explore-other'))
            self.assert_equal_cards(cards)

    def test_blog_lists_all_articles_in_one_list(self):
        soup = page('nl/blog/index.html')
        before = {a['href'] for a in soup.select('.eb-index-feature a[href], .eb-list a[href]')}
        equal_cards.blog_page(soup)
        cards = soup.select('.eai-equal-card')
        self.assertEqual({card['href'] for card in cards}, before)
        self.assertEqual(cards[0]['href'], '/nl/blog/wat-dot-tie-nou/')
        self.assert_equal_cards(cards)

    def test_highlighted_essay_stays_available_as_publication(self):
        soup = page('nl/publicaties/index.html')
        equal_cards.publications_page(soup)
        self.assertFalse(soup.select('.feature-publication'))
        self.assertEqual(len(soup.select('main .card-grid > a.card[href="/publicaties/de-vraag-die-we-vergeten/"]')), 1)

    def test_reading_pages_end_in_their_own_language(self):
        for language, word, wrong in (('nl', 'verder kijken', 'go next'), ('en', 'go next', 'verder kijken')):
            for old in ('', '<nav class="eai-editorial-onward"><h2>Waar wil je verder kijken?</h2></nav>'):
                soup = BeautifulSoup(f'<html lang="{language}"><body><main></main>{old}<footer class="eai-site-footer"></footer></body></html>', 'html.parser')
                equal_cards.onward(soup, language == 'en')
                equal_cards.onward(soup, language == 'en')
                blocks = soup.select('nav.eai-editorial-onward')
                self.assertEqual(len(blocks), 1)
                self.assertIn(word, blocks[0].get_text())
                self.assertNotIn(wrong, blocks[0].get_text())


if __name__ == '__main__':
    unittest.main()
