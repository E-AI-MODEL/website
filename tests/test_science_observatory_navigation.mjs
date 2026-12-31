import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const load = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('Vakinhoud toont de afgesproken namen en een publieke Melkweg-ingang', () => {
  const html = load('content/science-observatory/landing.html');
  for (const title of ['Natuurkunde', 'Wiskunde', 'De Melkweg', 'Het lichaam in 3D', 'Hoe werkt een taalmodel?', 'Sport en bewegen', 'Oceanografie']) {
    assert.ok(html.includes('<h3>' + title + '</h3>'), title);
  }
  assert.equal((html.match(/class="so-card"/g) || []).length, 7);
  assert.match(html, /\/tools\/melkweg-lab\//);
  assert.match(html, /\/tools\/science-observatory\/labs\/melkweg\//);
  assert.match(html, /\/tools\/anatomie\/labs\/hartslag\//);
  assert.match(html, /\/tools\/lo-aanvalslab\//);
  assert.match(html, /href="\/tools\/abyss\//);
  assert.doesNotMatch(html, /53 proeven|NF \/ 01|Nieuwe proefversie/);
  assert.match(html, /niet alle natuurkundige modellen/i);
});

test('Toegankelijke Melkwegversie geeft vragen en feedback zonder 3D-model te vervangen', () => {
  const html = load('content/melkweg-lab/index.html');
  assert.match(html, /const GUIDE=\{/);
  assert.match(html, /data-guide-choice/);
  assert.match(html, /guideAttempts/);
  assert.match(html, /function guideHTML/);
  assert.match(html, /Dat klopt met dit model/);
  assert.match(html, /function modeSet/);
  assert.match(html, /function camSet/);
});

test('Natuurkunde is een herkenbare zelfstandige proefversie', () => {
  const html = load('content/science-observatory/labs/natuurkunde.html');
  const match = html.match(/window\.CATALOG=(\[[^\n]+\]);<\/script>/);
  assert.ok(match, 'catalogus moet als JSON worden ingebed');
  const catalog = JSON.parse(match[1]);
  assert.equal(catalog.length, 53);
  assert.equal(new Set(catalog.map(m => m.url)).size, 53);
  for (const id of ['labSection', 'experimentTree', 'stage', 'plot', 'comparisonRows', 'controls']) {
    assert.match(html, new RegExp('id="' + id + '"'));
  }
  assert.match(html, /Natuurkunde in 53 onderwerpen/);
  assert.match(html, /href="\/tools\/science-observatory\/"/);
});

test('Nederlands en Engels tonen observatoria apart van ontwerptools', () => {
  const nl = load('nl/tools/index.html');
  const en = load('en/tools/index.html');
  const nav = load('assets/site-refresh.js');
  assert.match(nl, /href="#vak-natuurkunde"/);
  assert.match(nl, /href="#vak-oceanografie"/);
  assert.match(nl, /href="\/tools\/abyss\/"/);
  assert.match(en, /href="#vak-oceanografie"/);
  assert.match(en, /href="#vak-lessen-en-presentaties"/);
  assert.match(nav, /\['Zelf aan de slag'/);
  assert.match(nav, /\['Explore & create'/);
  assert.doesNotMatch(nav, /Galactisch Observatorium|LLM Observatorium/);
});

test('Websitegenerator gebruikt de bronbestanden en aparte observatoriarubriek', () => {
  const script = load('scripts/build_site.py');
  assert.match(script, /science_source \/ "labs" \/ \(slug \+ "\.html"\)/);
  assert.match(script, /observe_names = \{/);
  assert.match(script, /"observatoria", "Observatoria"/);
});

test('Compact hoofdmenu behoudt de volledige proefcatalogus in zoeken', () => {
  const source = load('scripts/prepare_ui.py');
  assert.match(source, /'Ontdekken', \[\('Zelf aan de slag: alle vakken'/);
  assert.match(source, /'Discover', \[\('Explore & create: all subjects'/);
  assert.match(source, /'Artikelen'/);
  assert.match(source, /'Natuurkunde'/);
  assert.match(source, /maths\.append\(/);
  assert.match(source, /Wiskunde ' \+ variant.upper/);
  assert.match(source, /'Menselijk lichaam'/);
  assert.match(source, /\/tools\/melkweg-lab\/#/);
  assert.match(source, /populate_physics_topics/);
  assert.match(source, /'LLMscan'/);
  assert.match(source, /site_search_records/);
  const script = load('assets/site-navigation.js');
  assert.match(script, /site-search-index\.json/);
  assert.match(script, /aria-label/);
  assert.match(script, /resultLink/);
  const mathA = load('content/science-observatory/labs/wiskunde-a.html');
  const mathB = load('content/science-observatory/labs/wiskunde-b.html');
  const galaxy = load('content/science-observatory/labs/melkweg.html');
  for (const model of [mathA, mathB]) {
    assert.match(model, /M\.findIndex\(m=>m\.id===location\.hash\.slice\(1\)\)/);
    assert.match(model, /history\.replaceState/);
  }
  assert.match(galaxy, /modeSet\(MODE\[location\.hash\.slice\(1\)\]/);
});

test('Leeuw: bronrecords, publicatieroute, zeven standen en onafhankelijke rekenwaarden', () => {
  const route = '/tools/science-observatory/labs/leeuw/';
  const html = load('content/science-observatory/labs/leeuw.html');
  assert.equal(html, load('tools/science-observatory/labs/leeuw/index.html'));
  assert.ok(load('content/science-observatory/landing.html').includes(route));
  assert.ok(load('scripts/prepare_ui.py').includes(route));
  assert.ok(load('sitemap.xml').includes('https://eaimodel.nl' + route));
  assert.match(load('scripts/build_site.py'), /"wiskunde-b", "leeuw"\)/);
  const data = JSON.parse(html.match(/<script id="leo-data" type="application\/json">([^]*?)<\/script>/)[1]);
  assert.equal(data.stars.length, 9);
  assert.equal(new Set(data.stars.map(s=>s[0])).size, 9);
  assert.ok(data.paths.flat().every(id=>data.stars.some(s=>s[0]===id)));
  assert.equal((html.match(/class="nav-btn(?: active)?" data-mode=/g)||[]).length,7);
  const ctx = {window:{},document:{getElementById:()=>({textContent:JSON.stringify(data)})}};
  const script=html.match(/<script id="leo-model">([^]*?)<\/script>/)[1];
  new Function('window','document',script)(ctx.window,ctx.document);
  const m=ctx.window.LEO_MODEL;
  assert.ok(Math.abs(m.byId.get(49669).d-79.2989)<.001);
  assert.ok(Math.abs(m.byId.get(49583).d-1815.510)<.001);
  assert.ok(Math.abs(m.separation(m.byId.get(49669).r,m.byId.get(49583).r)-1736.502)<.01);
  for(const star of m.stars){
    assert.ok(Math.abs(m.norm(star.u)-1)<1e-10);
    assert.ok(star.lo < star.d && star.d < star.hi);
    assert.ok(Math.abs(m.norm(m.pos(star,0))-star.d)<1e-8);
    assert.ok(Math.abs(m.angle(star.r,m.pos(star,0)))<.000003);
    assert.equal(m.separation(star.r,star.r),0);
    assert.ok(m.norm(m.sub(m.pos(star,1000),star.r))>0);
  }
  assert.ok(Math.abs(m.flux(5,0)-.01)<1e-10);
  assert.ok(Math.abs(m.gmst(Date.UTC(2000,0,1,12))-280.46061837)<1e-8);
  const h=m.horizon({ra:0,dec:0},Date.UTC(2000,0,1,12),0,-280.46061837);
  assert.ok(Math.abs(h.alt-90)<1e-6);
});

test('Leeuw gebruikt vaste Melkweg-console en behoudt de projectiebediening', () => {
  const html=load('content/science-observatory/labs/leeuw.html');
  for(const id of ['app','navigation','stage','scene','quickRange','labDock','graphToggle','spin','chart','panelClose']) assert.match(html,new RegExp('id="'+id+'"'));
  assert.match(html,/height:100dvh/);
  assert.match(html,/position:fixed;inset:0/);
  assert.match(html,/function startIntro\(/);
  assert.match(html,/s\.blend=s\.anim\.from\+/);
  assert.match(html,/Math\.min\(2\.5,r\)/);
  assert.match(html,/line\(c,a,b,"#9ab9cf8c",\.65\)/);
});


test('Heelal: vier gelijkwaardige, herkenbare ingangen in Nederlands en Engels', () => {
  const urls = ['/tools/science-observatory/labs/melkweg/', '/tools/science-observatory/labs/leeuw/', '/tools/melkweg-lab/', '/tools/science-observatory/labs/gravitatie-banen/'];
  for (const lang of ['nl','en']) {
    const html = load(lang + '/tools/index.html');
    const section = html.match(/<section[^>]*id="vak-heelal"[^>]*>[\s\S]*?<\/section>/)[0];
    const links = [...section.matchAll(/<a class="heelal-card" href="([^"]+)"/g)].map(m=>m[1]);
    assert.deepEqual(links, urls);
    assert.doesNotMatch(section, /eai-explore-alternate|Andere uitvoering|Alternate Milky Way version/);
    assert.equal((section.match(/class="heelal-art"/g)||[]).length,4);
    assert.equal((section.match(/class="heelal-copy"/g)||[]).length,4);
    assert.ok(section.includes(lang === 'nl' ? '<strong>Stellair Observatorium</strong>' : '<strong>Stellar Observatory (Dutch)</strong>'));
    assert.match(load('content/science-observatory/labs/leeuw.html'), /<strong>STELLAIR OBSERVATORIUM<\/strong>/);
  }
});


test('Acoustic Lab heeft een herkenbare en begrensde publieke ingang', () => {
  const route = '/tools/science-observatory/labs/akoestiek/';
  for(const path of ['content/science-observatory/landing.html','nl/tools/index.html','en/tools/index.html','sitemap.xml']) assert.ok(load(path).includes(route), path);
  const entry=load('tools/science-observatory/labs/akoestiek/index.html');
  assert.match(entry,/http-equiv="refresh" content="0;url=\.\/app\/atelier\.html"/);
  assert.match(entry,/geen autonome ruimtescanner/i);
  assert.match(entry,/niet empirisch gevalideerd/);
  const pin=JSON.parse(load('tools/science-observatory/labs/akoestiek/publication.json'));
  assert.equal(pin.commit,'20b509dc7381ae05edcd87bec66b16ce834854b7');
  assert.equal(pin.dist_files,283);
  assert.match(entry,/\.\/app\/atelier\.html/);
  assert.match(entry,/overflow:hidden/);
  assert.equal(pin.atelier_sha256,'17f59a301c49c66299c8c36a718e514fa18b817db7d9a8303dc8c5410128d9e1');
  assert.equal(pin.product_sha256,'03a2e8cdc4c72569063c531423da375a240ba86df112c899a8fc2f0d714a1398');
  assert.doesNotMatch(entry,/<nav[^>]*class="tiles"/);
  assert.equal(pin.product_entry,'app/atelier.html');
  assert.equal(pin.historical_wave_sha256,'5d94fbb2a112e1b814d6449746a3f744ae4e453b82a69ecb96c2d862e05eeb46');
});
