"""Check the crawler contract and published article metadata without network access."""
import json
from pathlib import Path
import unittest
from urllib.robotparser import RobotFileParser
from xml.etree import ElementTree as ET

from html.parser import HTMLParser

ROOT = Path(__file__).resolve().parents[1]
NS = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
ARTICLES = {
    "/nl/onderzoek/zhang-genai-taal/": ("nl", "2026-11-14", "2026-11-15"),
    "/en/research/zhang-genai-language/": ("en", "2026-11-14", "2026-11-15"),
    "/nl/onderzoek/leermiddelen/": ("nl", "2026-10-13", None),
    "/en/research/teaching-tools/": ("en", "2026-10-13", None),
}


class ArticleParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.canonical = None
        self.description = None
        self.headlines = []
        self.scripts = []
        self.visible = []
        self._headline = False
        self._json = False

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "link" and attrs.get("rel") == "canonical":
            self.canonical = attrs.get("href")
        if tag == "meta" and attrs.get("name") == "description":
            self.description = attrs.get("content")
        if tag == "h1":
            self._headline = True
        if tag == "script" and attrs.get("type") == "application/ld+json":
            self._json = True

    def handle_endtag(self, tag):
        if tag == "h1":
            self._headline = False
        if tag == "script":
            self._json = False

    def handle_data(self, data):
        if self._json:
            self.scripts.append(json.loads(data))
        else:
            self.visible.append(data)
        if self._headline:
            self.headlines.append(data)


class AIPublicationDiscoveryTests(unittest.TestCase):
    def verify_site(self, root):
        parser = RobotFileParser()
        parser.parse((root / "robots.txt").read_text(encoding="utf-8").splitlines())
        self.assertIn("https://eaimodel.nl/sitemap.xml", parser.site_maps())
        for agent in ("OAI-SearchBot", "GPTBot", "ChatGPT-User", "Googlebot"):
            self.assertTrue(parser.can_fetch(agent, "https://eaimodel.nl/sitemap.xml"))
            self.assertFalse(parser.can_fetch(agent, "https://eaimodel.nl/statistieken/collect.php"))
        entries = ET.parse(root / "sitemap.xml").findall("s:url", NS)
        urls = {entry.findtext("s:loc", namespaces=NS): entry for entry in entries}
        for path, (lang, published, modified) in ARTICLES.items():
            url = "https://eaimodel.nl" + path
            with self.subTest(path=path):
                self.assertIn(url, urls)
                self.assertTrue(parser.can_fetch("OAI-SearchBot", url))
                page = ArticleParser()
                page.feed((root / path.strip("/") / "index.html").read_text(encoding="utf-8"))
                self.assertEqual(page.canonical, url)
                articles = [a for a in page.scripts if isinstance(a, dict) and a.get("@type") == "Article"]
                self.assertEqual(len(articles), 1)
                article = articles[0]
                self.assertEqual(article["headline"], "".join(page.headlines).strip())
                self.assertEqual(article["description"], page.description)
                self.assertEqual(article["inLanguage"], lang)
                self.assertEqual(article["url"], url)
                self.assertEqual(article["datePublished"], published)
                if modified:
                    self.assertEqual(article["dateModified"], modified)
                    self.assertEqual(article["author"]["name"], "Hans Visser")
                    self.assertIn("Hans Visser", "".join(page.visible))
                    self.assertEqual(urls[url].findtext("s:lastmod", namespaces=NS), modified)
                else:
                    self.assertNotIn("dateModified", article)
        self.assertIsNone(urls.get("https://eaimodel.nl/statistieken/collect.php"))

    def test_source_discovery(self):
        self.verify_site(ROOT)

    def test_prepared_site_discovery(self):
        self.verify_site(ROOT / "site-build")
