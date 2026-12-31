"""One card for every page, tool and article: same picture area, title and one line of explanation.

Older and newer items are listed with the same component, so the age of a page
never decides how much attention it gets.
"""
from bs4 import BeautifulSoup
from home_continuity import ILLUSTRATIONS, SUBJECT_ART

_L = 'fill="none" stroke-linecap="round" stroke-linejoin="round"'


def _art(body: str) -> str:
    return f'<svg viewBox="0 0 260 100">{body}</svg>'


ART = {
    'slides': SUBJECT_ART[7],
    'lesson': _art(f'<rect x="54" y="12" width="152" height="76" rx="6" fill="#fff" stroke="#bcdacc"/><rect x="66" y="24" width="54" height="52" rx="4" fill="#dff0e8"/><path d="m86 40 18 10-18 10z" fill="#2f9c84"/><path d="M134 32h56M134 46h42M134 60h50" stroke="#cfe2d8" stroke-width="5" {_L}/>'),
    'prompt': _art(f'<rect x="38" y="20" width="184" height="60" rx="10" fill="#fff" stroke="#bcdacc"/><path d="m58 40 10 9-10 9" stroke="#0e9c91" stroke-width="4" {_L}/><path d="M80 58h22" stroke="#e9bf6e" stroke-width="4" {_L}/><path d="M118 40h84M118 56h58" stroke="#d5e5de" stroke-width="5" {_L}/>'),
    'process': _art(f'<path d="M64 50h30M116 50h28M166 50h28" stroke="#9fc8b8" stroke-width="3" {_L}/><g stroke="#fff" stroke-width="2"><circle cx="46" cy="50" r="17" fill="#77cbb1"/><circle cx="105" cy="50" r="13" fill="#74bde2"/><circle cx="155" cy="50" r="13" fill="#efc877"/><rect x="195" y="34" width="38" height="32" rx="7" fill="#2f9c84"/></g><path d="m206 50 6 6 11-12" stroke="#fff" stroke-width="3" {_L}/>'),
    'speech': _art(f'<path d="M42 22h76a8 8 0 0 1 8 8v24a8 8 0 0 1-8 8H72l-14 13V62H42a8 8 0 0 1-8-8V30a8 8 0 0 1 8-8z" fill="#dff0e8" stroke="#a3cabb"/><path d="M142 34h76a8 8 0 0 1 8 8v24a8 8 0 0 1-8 8h-16v12l-14-12h-46a8 8 0 0 1-8-8V42a8 8 0 0 1 8-8z" fill="#fff" stroke="#bcdacc"/><path d="M52 42v0M62 36v12M72 32v20M82 37v10M92 34v16M102 40v4" stroke="#0e9c91" stroke-width="4" {_L}/><path d="M150 48h58M150 60h38" stroke="#d5e5de" stroke-width="5" {_L}/>'),
    'check': _art(f'<path d="M84 12h64l20 20v56H84z" fill="#fff" stroke="#bcdacc"/><path d="M98 40h52M98 54h44M98 68h26" stroke="#d5e5de" stroke-width="5" {_L}/><circle cx="168" cy="66" r="20" fill="#2f9c84" stroke="#fff" stroke-width="3"/><path d="m159 66 7 7 12-14" stroke="#fff" stroke-width="3.5" {_L}/>'),
    'mesh': _art(f'<path d="M70 30 130 50 190 26M130 50 84 78M130 50l52 26M70 30l14 48M190 26l-8 50" stroke="#b6d3d0" stroke-width="2" {_L}/><g stroke="#fff" stroke-width="2"><circle cx="130" cy="50" r="14" fill="#2f9c84"/><circle cx="70" cy="30" r="9" fill="#77cbb1"/><circle cx="190" cy="26" r="9" fill="#74bde2"/><circle cx="84" cy="78" r="9" fill="#efc877"/><circle cx="182" cy="76" r="9" fill="#a997df"/></g>'),
    'work': _art(f'<rect x="38" y="14" width="184" height="72" rx="6" fill="#fff" stroke="#bcdacc"/><path d="M99 14v72M160 14v72" stroke="#e2eee6"/><g><rect x="48" y="26" width="40" height="14" rx="3" fill="#77cbb1"/><rect x="48" y="46" width="40" height="14" rx="3" fill="#dfeee6"/><rect x="109" y="26" width="40" height="14" rx="3" fill="#efc877"/><rect x="170" y="26" width="40" height="14" rx="3" fill="#74bde2"/><rect x="170" y="46" width="40" height="14" rx="3" fill="#dfeee6"/><rect x="170" y="66" width="40" height="12" rx="3" fill="#dfeee6"/></g>'),
    'gallery': _art(f'<g fill="#fff" stroke="#bcdacc"><rect x="34" y="20" width="58" height="60" rx="5"/><rect x="101" y="20" width="58" height="60" rx="5"/><rect x="168" y="20" width="58" height="60" rx="5"/></g><rect x="42" y="28" width="42" height="26" rx="3" fill="#dff0e8"/><rect x="109" y="28" width="42" height="26" rx="3" fill="#e2eefa"/><rect x="176" y="28" width="42" height="26" rx="3" fill="#faf0d9"/><path d="M42 64h30M109 64h34M176 64h26" stroke="#d5e5de" stroke-width="5" {_L}/>'),
    'branch': _art(f'<path d="M60 70h140M92 70c20 0 16-40 38-40h34c22 0 18 40 36 40" stroke="#7fb9a6" stroke-width="3" {_L}/><g stroke="#fff" stroke-width="2"><circle cx="60" cy="70" r="9" fill="#2f9c84"/><circle cx="92" cy="70" r="7" fill="#77cbb1"/><circle cx="146" cy="30" r="9" fill="#efc877"/><circle cx="200" cy="70" r="9" fill="#2f9c84"/></g>'),
    'year': _art(f'<rect x="78" y="16" width="104" height="70" rx="7" fill="#fff" stroke="#bcdacc"/><path d="M78 34h104" stroke="#bcdacc"/><path d="M100 10v12M160 10v12" stroke="#7fb9a6" stroke-width="4" {_L}/><path d="m130 41 5.5 11 12 1.7-8.7 8.5 2 12-10.8-5.7-10.8 5.7 2-12-8.7-8.5 12-1.7z" fill="#efc877"/>'),
    'frame': _art(f'<rect x="96" y="10" width="68" height="80" rx="3" fill="#fff" stroke="#9db3a6" stroke-width="1.8" stroke-dasharray="5 4"/><path d="M110 28h40" stroke="#2f9c84" stroke-width="6" {_L}/><path d="M110 42h40M110 52h28" stroke="#d5e5de" stroke-width="4" {_L}/><circle cx="142" cy="72" r="8" fill="#efc877"/>'),
    'game': _art(f'<path d="M34 78c24-34 44 6 70-22s46 14 66-10 36-4 56-24" stroke="#9fc8b8" stroke-width="3" stroke-dasharray="1 8" {_L}/><g stroke="#fff" stroke-width="2"><circle cx="34" cy="78" r="8" fill="#77cbb1"/><circle cx="104" cy="56" r="8" fill="#74bde2"/><circle cx="170" cy="46" r="8" fill="#a997df"/></g><path d="M226 24V6l20 6-20 7" fill="#efc877" stroke="#c99b3f" stroke-width="1.5" stroke-linejoin="round"/>'),
    'map': _art(f'<path d="M48 22 104 12l54 12 54-12v66l-54 12-54-12-56 10z" fill="#e7f1e9" stroke="#a9cdbd"/><path d="M104 12v66M158 24v66" stroke="#c6dfd2"/><path d="M130 24c10 0 17 7 17 16 0 12-17 28-17 28s-17-16-17-28c0-9 7-16 17-16z" fill="#2f9c84"/><circle cx="130" cy="41" r="6" fill="#fff"/>'),
    'globe': _art(f'<circle cx="130" cy="50" r="37" fill="#e3f1f4" stroke="#86bccb"/><path d="M93 50h74M130 13c-24 20-24 54 0 74M130 13c24 20 24 54 0 74M99 30h62M99 70h62" stroke="#86bccb" stroke-width="1.5" {_L}/><circle cx="146" cy="38" r="6" fill="#efc877" stroke="#fff" stroke-width="2"/><circle cx="116" cy="62" r="6" fill="#2f9c84" stroke="#fff" stroke-width="2"/>'),
    'fruit': _art(f'<path d="M130 34c-10-9-36-6-36 20 0 20 14 32 24 32 6 0 8-3 12-3s6 3 12 3c10 0 24-12 24-32 0-26-26-29-36-20z" fill="#f2c6bd" stroke="#c77a70" stroke-width="2"/><path d="M130 34c0-10 4-18 12-22" stroke="#7e9e90" stroke-width="3" {_L}/><path d="M142 16c10-6 20-3 24 2-8 6-18 6-24-2z" fill="#77cbb1"/><path d="M70 50h16M174 50h16" stroke="#86bccb" stroke-width="2" stroke-dasharray="3 5" {_L}/>'),
    'compare': _art(f'<path d="M40 84h180" stroke="#7e9e90" stroke-width="1.5"/><g><rect x="58" y="44" width="18" height="40" rx="3" fill="#77cbb1"/><rect x="80" y="28" width="18" height="56" rx="3" fill="#2f9c84"/><rect x="118" y="54" width="18" height="30" rx="3" fill="#a9d3ea"/><rect x="140" y="36" width="18" height="48" rx="3" fill="#74bde2"/><rect x="178" y="62" width="18" height="22" rx="3" fill="#f4dcaa"/><rect x="200" y="46" width="18" height="38" rx="3" fill="#efc877"/></g>'),
    'monitor': _art(f'<rect x="44" y="12" width="172" height="76" rx="6" fill="#fff" stroke="#bcdacc"/><path d="M56 62h34l10-28 16 42 14-30 10 16h64" stroke="#0e9c91" stroke-width="3.5" {_L}/><circle cx="204" cy="24" r="4" fill="#efc877"/>'),
    'sources': ILLUSTRATIONS[2], 'text': ILLUSTRATIONS[1], 'model': ILLUSTRATIONS[0], 'curve': ILLUSTRATIONS[3],
}


# (address, Dutch name, English name, Dutch line, English line, picture)
GAMES = (
    ('/tools/eaigame/', 'EAIgame', 'EAIgame', 'Maak een 3D-expeditie voor vmbo, havo en vwo.', 'Take a 3D expedition for secondary school.', 'game'),
    ('/topo/', 'Topografie', 'Topography', 'Oefen plaatsen, wateren en provincies.', 'Practise places, waters and provinces.', 'map'),
    ('/topo/vo/', 'Topografie voor het VO', 'Topography for secondary schools', 'Kaarten en vragen voor havo en vwo.', 'Maps and questions for secondary school.', 'globe'),
    ('/fruitscan/', 'EAI 3Dscan', 'EAI 3Dscan', 'Bekijk groente en fruit van buiten en van binnen.', 'See fruit and vegetables from outside and inside.', 'fruit'),
)
TOOLS = (
    ('/tools/eaistudio/', 'EAIstudio', 'EAIstudio', 'Bouw een presentatie met kant-en-klare onderdelen.', 'Build a presentation from ready-made parts.', 'slides'),
    ('/tools/wihtml/', 'WiHTML', 'WiHTML', 'Maak stap voor stap een interactieve wiskundeles.', 'Build an interactive maths lesson step by step.', 'lesson'),
    ('/tools/prompt-framework/', 'EAI Prompt Framework', 'EAI Prompt Framework', 'Schrijf een goede opdracht voor AI.', 'Write a good instruction for AI.', 'prompt'),
    ('/tools/van-proces-naar-prompt/', 'Van proces naar prompt', 'From process to prompt', 'Ga van je werkproces naar een opdracht voor AI.', 'Go from your work process to an AI instruction.', 'process'),
    ('/tools/eaispeak/', 'EAIspeak', 'EAIspeak', 'Vertaal, ondertitel en laat tekst voorlezen.', 'Translate, caption and read text aloud.', 'speech'),
    ('/nl/tools/verificatie/', 'Publicatieverificatie', 'Publication verification', 'Controleer of een bestand het origineel is.', 'Check whether a file is the original.', 'check'),
    ('/tools/eaimesh/', 'EAImesh', 'EAImesh', 'Zie hoe een GitHub-repository in elkaar zit.', 'See how a GitHub repository fits together.', 'mesh'),
    ('/tools/eaiwork/', 'EAIwork', 'EAIwork', 'Bekijk het dashboard met voorbeeldopdrachten.', 'View the dashboard with sample tasks.', 'work'),
    ('/tools/html-galerij/', 'HTML-galerij', 'HTML gallery', 'Bewaar en bekijk je eigen HTML-pagina’s.', 'Store and view your own HTML pages.', 'gallery'),
    ('/tools/eaigit/', 'EAIgit', 'EAIgit', 'Hulp bij bestanden, apps en GitHub-projecten.', 'Help with files, apps and GitHub projects.', 'branch'),
    ('/byowrapped/', 'BYO Wrapped', 'BYO Wrapped', 'Maak een animatie van je foto’s, cijfers en muziek.', 'Turn your photos, numbers and music into an animation.', 'year'),
    ('/tools/kader/', 'Kader', 'Kader', 'Ontwerp een poster of flyer vanaf een leeg vel.', 'Design a poster or flyer from a blank page.', 'frame'),
)
RESEARCH = (
    (('/nl/llmscan/', '/en/llmscan/'), 'LLMscan', 'LLMscan', 'Vergelijk AI-toepassingen voor het onderwijs.', 'Compare AI applications for education.', 'compare', False),
    (('/nl/model-monitor/', '/en/model-monitor/'), 'AI Model Monitor', 'AI Model Monitor', 'Volg modellen, incidenten en regelgeving.', 'Follow models, incidents and regulation.', 'monitor', False),
    (('/nl/project-sil/', '/en/project-sil/'), 'Project SIL', 'Project SIL', 'Volg een beveiligingslek van bron naar bron.', 'Follow a security flaw from source to source.', 'curve', False),
    (('/tools/beyond-explainability/', '/tools/beyond-explainability/'), 'EAI Toolkit', 'EAI Toolkit', 'Korte werkvormen over kritisch denken met AI.', 'Short activities on critical thinking with AI.', 'model', True),
)


def card(url: str, title: str, line: str, picture: str, label: str = '') -> str:
    top = f'<small>{label}</small>' if label else ''
    return (f'<a class="eai-equal-card" href="{url}"><div class="eai-equal-art" aria-hidden="true">{picture}</div>'
            f'{top}<strong>{title}</strong><span>{line}</span></a>')


def section(identity: str, title: str, cards: list) -> BeautifulSoup:
    return BeautifulSoup(f'<section class="eai-equal-section" id="{identity}" aria-labelledby="{identity}-titel">'
                         f'<h2 id="{identity}-titel">{title}</h2><div class="eai-equal-cards">{"".join(cards)}</div></section>',
                         'html.parser').section


def _cards(items, en):
    return [card(url, name_en + ' (Dutch)' if en else name_nl, line_en if en else line_nl, ART[art])
            for url, name_nl, name_en, line_nl, line_en, art in items]


def tools_page(soup: BeautifulSoup, en: bool) -> None:
    """Every tool and game gets a full card. The source list may not contain anything we miss."""
    if soup.select_one('#alle-hulpmiddelen'):
        return
    old = soup.select_one('aside.eai-explore-other')
    if old is None:
        raise ValueError('Lijst met hulpmiddelen ontbreekt op de hulpmiddelenpagina')
    missing = {a['href'] for a in old.select('a[href]')} - {item[0] for item in TOOLS + GAMES}
    if missing:
        raise ValueError('Hulpmiddel zonder kaart: ' + repr(sorted(missing)))
    old.insert_before(section('spellen', 'Games' if en else 'Spellen', _cards(GAMES, en)))
    old.replace_with(section('alle-hulpmiddelen', 'All tools' if en else 'Alle hulpmiddelen', _cards(TOOLS, en)))


def research_page(soup: BeautifulSoup, en: bool) -> None:
    if soup.select_one('#onderzoekshulpmiddelen'):
        return
    cards = [card(urls[en], (name_en + ' (Dutch)' if dutch else name_en) if en else name_nl, line_en if en else line_nl, ART[art])
             for urls, name_nl, name_en, line_nl, line_en, art, dutch in RESEARCH]
    block = section('onderzoekshulpmiddelen', 'Research tools and projects' if en else 'Onderzoekshulpmiddelen en projecten', cards)
    block['class'] = ['eai-equal-section', 'eai-equal-band']
    soup.main.append(block)


def blog_page(soup: BeautifulSoup) -> None:
    """The newest article and the older ones share one list, newest first."""
    feature, listing = soup.select_one('.eb-index-feature'), soup.select_one('.eb-list')
    if feature is None or listing is None:
        return
    pictures = ('sources', 'curve', 'text', 'model')
    entries = [(feature.a['href'], feature.h2.get_text(strip=True), feature.p.get_text(strip=True),
                feature.select_one('.eb-overline').get_text(strip=True))]
    entries += [(a['href'], a.strong.get_text(strip=True), a.small.get_text(strip=True), a.span.get_text(strip=True))
                for a in listing.select('a[href]')]
    cards = [card(url, title, line, ART[pictures[i % len(pictures)]], label) for i, (url, title, line, label) in enumerate(entries)]
    listing.replace_with(BeautifulSoup('<div class="eai-equal-cards">' + ''.join(cards) + '</div>', 'html.parser').div)
    feature.decompose()


def publications_page(soup: BeautifulSoup) -> None:
    """The highlighted essay joins the other publications as an ordinary card."""
    feature, grid = soup.select_one('.feature-publication'), soup.select_one('.card-grid')
    if feature is None or grid is None:
        return
    url = feature.select_one('a.button')['href']
    if not grid.select_one(f'a[href="{url}"]'):
        text = feature.p.get_text(' ', strip=True)
        arrow = grid.select_one('.arrow')
        grid.insert(0, BeautifulSoup(f'<a class="card" href="{url}"><span class="meta">Essay</span><h3>{feature.h2.get_text(strip=True)}</h3>'
                                     f'<p>{text}</p><span class="arrow">{arrow.get_text(strip=True) if arrow else ""}</span></a>', 'html.parser').a)
    wrapper = feature.find_parent('section') or feature
    (wrapper if len(wrapper.get_text(strip=True)) == len(feature.get_text(strip=True)) else feature).decompose()


ONWARD = {
    False: ('Waar wil je verder kijken?', 'Je kunt ook vanuit een andere vraag verder lezen.', (
        ('/nl/onderwijs/', 'Vertalen naar de les', 'Uitleg en werkvormen'),
        ('/nl/onderzoek/', 'Meer onderzoek lezen', 'Onderzoek en onderbouwing'),
        ('/nl/publicaties/', 'Andere artikelen', 'Essays, blogs en gesprekken'),
        ('/nl/tools/', 'Zelf proberen', 'Vakken, proeven en hulpmiddelen'))),
    True: ('Where would you like to go next?', 'You can also continue from another question.', (
        ('/en/education/', 'Use it in a lesson', 'Explanation and activities'),
        ('/en/research/', 'Read more research', 'Research and evidence'),
        ('/en/publications/', 'Other articles', 'Essays, blogs and conversations'),
        ('/en/tools/', 'Try it yourself', 'Subjects, labs and tools'))),
}


def onward(soup: BeautifulSoup, en: bool) -> None:
    """Every reading page ends with the same four routes, in the language of the page."""
    existing = soup.select_one('nav.eai-editorial-onward')
    if existing and (soup.html.get('lang', '').startswith('en')) == ('Waar wil je' not in existing.get_text()):
        return
    title, text, routes = ONWARD[en]
    links = ''.join(f'<a href="{url}"><strong>{name}</strong><span>{line}</span></a>' for url, name, line in routes)
    block = BeautifulSoup(f'<nav class="eai-editorial-onward" aria-label="{"Continue on EAI" if en else "Verder op EAI"}">'
                          f'<div class="eai-editorial-onward-inner"><h2>{title}</h2><p>{text}</p>'
                          f'<div class="eai-editorial-onward-grid">{links}</div></div></nav>', 'html.parser').nav
    if existing:
        existing.replace_with(block)
        return
    footer = soup.select_one('footer.eai-site-footer, footer.site-footer')
    if footer:
        footer.insert_before(block)
