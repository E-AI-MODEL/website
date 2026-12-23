"""Share metadata for public editorial pages; never infer content from a URL.

Standalone applications are edited at their source, not rewritten at build time.
Existing canonical choices, descriptions and page-specific social fields win.
"""
from __future__ import annotations

from html import escape
from pathlib import Path
import re
from bs4 import BeautifulSoup

BASE = 'https://eaimodel.nl'
IMAGE = BASE + '/assets/eai-social.png'
# These are short, reviewed descriptions of the visible historic material. Keep
# the published qualifications; a missing description is not a reason to invent one.
DESCRIPTIONS = {
    '/publicaties/the-act-of-learning/': 'An earlier EAI essay on AI-supported learning. The editorial qualification explains why difficulty explaining an answer does not establish that no learning took place.',
    '/publicaties/the-act-of-learning-act-2/': 'An essay on presence and performance in AI-supported learning. The comparison with AI reasoning research is an analogy, not evidence about student learning.',
    '/publicaties/beyond-explainability/': 'An earlier essay on Didactic Controllability and Task Density: ways to examine AI-supported work, not validated tests of cognitive ownership.',
    '/publicaties/task-density/': 'A 2025 draft on Task Density in AI-supported learning. Its scores and threshold are illustrative proposals, not validated measures of student learning.',
    '/publicaties/eai-stappenplan/': 'Schets een taakverdeling met de interactieve EAI Workflow Bouwer. De percentages zijn eigen inschattingen, geen metingen van leren.',
    '/publicaties/wang-fan-2025/': 'Historische EAI-rapportage over Wang en Fan (2025). De besproken studie is in april 2026 ingetrokken; de conclusies gelden niet als onderbouwing.',
    '/tools/beyond-explainability/': 'Historische interactieve toolkit bij de EAI-publicatie over Didactic Controllability en Task Density.',
}


def enrich_head(source: str, route: str, description: str = '') -> str:
    """Append only missing metadata, without parsing or rewriting the body.

    Return unchanged for redirects, noindex, external/different canonicals or
    pages without a suitable head/title/description. Preserve custom metadata.
    """
    head_match = re.search(r'<head\b[^>]*>.*?</head\s*>', source, re.I | re.S)
    if head_match is None:
        return source
    head = BeautifulSoup(head_match.group(), 'html.parser').head
    if not head or head.find('meta', attrs={'http-equiv': re.compile('^refresh$', re.I)}):
        return source
    robots = head.find('meta', attrs={'name': re.compile('^robots$', re.I)})
    if robots and 'noindex' in robots.get('content', '').lower():
        return source
    title = head.title.get_text(' ', strip=True) if head.title else ''
    desc = head.find('meta', attrs={'name': re.compile('^description$', re.I)})
    description = (desc.get('content', '').strip() if desc else '') or description or DESCRIPTIONS.get(route, '')
    canonical = head.find('link', rel='canonical')
    expected = BASE + route
    canonical_url = canonical.get('href', '') if canonical else expected
    # Root may canonically point at /nl/; any other different canonical is
    # deliberately left untouched rather than adding contradictory signals.
    if not title or not description or (canonical_url != expected and not (route == '/' and canonical_url == BASE + '/nl/')):
        return source
    additions = []
    if not desc:
        additions.append(f'<meta name="description" content="{escape(description, quote=True)}">')
    if not canonical:
        additions.append(f'<link rel="canonical" href="{escape(expected, quote=True)}">')
    if not head.find('link', rel=lambda value: value and 'icon' in value.split()):
        additions.append('<link rel="icon" href="/assets/eai-logo.svg" type="image/svg+xml">')
    og_image = head.find('meta', attrs={'property': 'og:image'}) or head.find('meta', attrs={'name': 'og:image'})
    share_image = og_image.get('content', '').strip() if og_image else IMAGE
    fields = {'og:title': title, 'og:description': description, 'og:url': canonical_url,
              'og:site_name': 'EAI', 'og:type': 'website', 'og:image': IMAGE,
              'twitter:card': 'summary_large_image', 'twitter:title': title,
              'twitter:description': description, 'twitter:image': share_image or IMAGE}
    # Match custom fields regardless of whether a publisher uses name or property.
    for key, value in fields.items():
        if head.find('meta', attrs={'property': key}) or head.find('meta', attrs={'name': key}):
            continue
        attribute = 'property' if key.startswith('og:') else 'name'
        additions.append(f'<meta {attribute}="{key}" content="{escape(value, quote=True)}">')
    if not additions:
        return source
    offset = head_match.start() + head_match.group().lower().rfind('</head')
    return source[:offset] + '\n' + '\n'.join(additions) + '\n' + source[offset:]


def enrich_prepared_pages(root: Path, changed: list[str]) -> int:
    """Only the editorial pages already reviewed by prepare_ui, never arbitrary files."""
    count = 0
    for rel in changed:
        if not rel.endswith('index.html'):
            continue
        page = root / rel
        route = '/' + rel.removesuffix('index.html')
        original = page.read_text(encoding='utf-8')
        adjusted = enrich_head(original, route)
        if adjusted != original:
            page.write_text(adjusted, encoding='utf-8')
            count += 1
    return count
