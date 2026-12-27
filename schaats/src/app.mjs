import {arcHeight, calibration, project, analyzeProfile, validateRecord} from './geometry.mjs';
import {traceEdge, frameSignature, frameDifference, edgeGuide, detectEdgeCandidate} from './vision.mjs';

const $ = id => document.getElementById(id);
const svgNS = 'http://www.w3.org/2000/svg';
const storageKey = 'schaatsradius.records.v1';
const state = {image: null, cal: null, corners: [], edge: [], picking: null, stream: null, frozen: true, demo: false, result: null, latest: null, previousSignature: null, baseline: null, stable: 0, lastAnalysis: 0, live: false, comparison: null, records: [], measuredAt: null, fresh: false, autoEnabled: true, candidate: null, lastAuto: 0};
const frame = $('frame'), ctx = frame.getContext('2d', {willReadFrequently: true});
const fmt = (v, digits = 1) => new Intl.NumberFormat('nl-NL', {maximumFractionDigits: digits, minimumFractionDigits: digits}).format(v);
const radius = () => {
  const value = Number($('radius').value);
  if (!Number.isFinite(value) || value < 5 || value > 100) throw new Error('Kies een radius tussen 5 en 100 meter.');
  return value;
};
const modeReady = () => $('mode').value !== 'machine' || $('machine-stopped').checked;

function node(name, attrs = {}, text) {
  const n = document.createElementNS(svgNS, name);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (text !== undefined) n.textContent = text;
  return n;
}
function status(title, text, level = '') {
  if ($('status-title').textContent !== title) $('status-title').textContent = title;
  if ($('status-text').textContent !== text) $('status-text').textContent = text;
  $('status').className = `status ${level}`;
}
function fail(error) {status('Meting gestopt', error.message || String(error), 'error');}
function noCurrent() {
  state.fresh = false;
  $('radius-metric').textContent = '-'; $('delta-metric').textContent = '-';
  $('save').disabled = true; $('export').disabled = true;
  drawOverlay();
}
function invalidate(text) {
  noCurrent(); state.latest = null; state.result = null; state.comparison = null;
  if (text) status('Opnieuw meten', text, 'warning');
  drawChart(); controls();
}
function fitFrame() {
  const stage = $('stage'), surface = $('camera-surface');
  const scale = Math.min(stage.clientWidth / frame.width, stage.clientHeight / frame.height);
  if (scale > 0) {surface.style.width = `${frame.width * scale}px`; surface.style.height = `${frame.height * scale}px`;}
}
function showTray(name) {
  $('tray').hidden = !name;
  for (const panel of document.querySelectorAll('[data-panel]')) panel.hidden = panel.dataset.panel !== name;
  for (const button of document.querySelectorAll('.tray-tabs [data-tray]')) button.setAttribute('aria-pressed', String(button.dataset.tray === name));
  $('menu-open').setAttribute('aria-expanded', String(Boolean(name)));
  if (name) $('tray').querySelector('.tray-scroll').scrollTop = 0;
}
function controls() {
  const image = Boolean(state.image), frozen = state.frozen;
  $('calibrate').disabled = !image || !frozen || !$('plane-check').checked || state.live;
  $('pick-edge').disabled = !state.cal || !frozen || state.live;
  $('measure').disabled = !state.cal || state.edge.length !== 3 || !frozen || Boolean(state.picking) || !modeReady();
  $('freeze').disabled = !state.stream || state.live || Boolean(state.picking);
  $('freeze').querySelector('span').textContent = frozen ? 'Camera weergeven' : 'Beeld vastzetten';
  $('freeze').setAttribute('aria-label', frozen ? 'Camera weergeven' : 'Beeld vastzetten');
  $('live').disabled = !state.stream || !state.cal || state.edge.length !== 3 || !modeReady() || state.demo || Boolean(state.picking);
  $('undo').hidden = !state.picking;
  $('camera').querySelector('span').textContent = state.stream ? 'Sluit camera' : 'Open camera';
  $('camera').setAttribute('aria-label', state.stream ? 'Sluit camera' : 'Open camera');
  $('auto-scan').disabled = !image || state.live || Boolean(state.picking);
  $('accept-edge').hidden = !state.candidate || Boolean(state.picking);
  $('accept-edge').textContent = state.stream && !state.frozen ? 'Zet beeld vast' : state.cal ? 'Gebruik rand' : 'Kalibreer';
  $('camera-surface').classList.toggle('selecting', Boolean(state.picking));
}
function resetMeasurement() {
  state.cal = null; state.corners = []; state.edge = []; state.picking = null; state.baseline = null; state.stable = 0; state.autoEnabled = true; state.candidate = null;
  $('plane-check').checked = false;
  stopLive(); invalidate(); drawOverlay();
}
function setSource(name) {
  $('source-tag').textContent = name;
  $('source-tag').classList.toggle('demo', state.demo);
  $('empty-state').hidden = true; fitFrame(); drawOverlay();
}
function takeFrame(source, sourceWidth, sourceHeight) {
  // Keep the entire frame; no CSS crop or second coordinate system.
  const factor = Math.min(1, 2560 / sourceWidth, 1920 / sourceHeight);
  const w = Math.round(sourceWidth * factor), h = Math.round(sourceHeight * factor);
  if (frame.width !== w || frame.height !== h) {
    state.candidate = null;
    if (state.cal) {
      resetMeasurement();
      status('Beeldformaat veranderd', 'Stel het meetvlak opnieuw in.', 'warning');
    }
    frame.width = w; frame.height = h; $('overlay').setAttribute('viewBox', `0 0 ${w} ${h}`); fitFrame();
  }
  ctx.drawImage(source, 0, 0, w, h);
  state.image = ctx.getImageData(0, 0, w, h);
}
function scanCandidate() {
  if (!state.image || !state.autoEnabled || state.picking || state.live || state.edge.length) return false;
  try {
    state.candidate = detectEdgeCandidate(state.image);
    status('Randkandidaat gevonden', state.cal ? 'Controleer de gestippelde lijn.' : 'Controleer de lijn en stel het meetvlak in.', 'warning');
  } catch (error) {
    state.candidate = null;
    status('Zoekt snijrand', error.message, 'warning');
  }
  drawOverlay(); controls(); return Boolean(state.candidate);
}
function autoScan() {
  if (!state.image || state.picking || state.live) return;
  state.edge = []; state.candidate = null; state.autoEnabled = true; invalidate(); showTray(null); scanCandidate();
}
function acceptCandidate() {
  if (!state.candidate) return;
  // Freeze and re-detect first. Confirmation applies only to the actual frame now visible.
  if (state.stream && !state.frozen) {freezeToggle(); return;}
  if (!state.cal) {
    showTray('settings'); status('Meetvlak instellen', 'Bevestig de referentiematen en kies vier hoeken.', 'warning'); return;
  }
  if (!state.candidate) return;
  // The confirmed preview is still not an identity guarantee. The final trace is revalidated by measure().
  state.edge = state.candidate.anchors; state.candidate = null; state.autoEnabled = false;
  status('Rand gekozen', 'Controleer de groene lijn na de meting.'); drawOverlay(); controls();
  if (modeReady()) measure(); else status('Machine stilzetten', 'Bevestig stilstand in Instellen.', 'warning');
}
function closeCamera() {
  stopLive();
  if (state.stream) for (const track of state.stream.getTracks()) track.stop();
  state.stream = null; $('video').srcObject = null; state.frozen = true; state.candidate = null;
  noCurrent(); controls();
}
async function openCamera() {
  showTray(null);
  if (state.stream) {closeCamera(); resetMeasurement(); status('Camera gesloten', 'Het laatste beeld staat stil. Kalibreer opnieuw om het als foto te gebruiken.'); return;}
  if (!navigator.mediaDevices?.getUserMedia) {fail(new Error('De camera vraagt HTTPS en een browser met cameratoegang. Je kunt ook een foto openen.')); return;}
  try {
    const stream = await navigator.mediaDevices.getUserMedia({video: {facingMode: {ideal: 'environment'}, width: {ideal: 3840}, height: {ideal: 2160}}, audio: false});
    state.stream = stream; $('video').srcObject = stream;
    for (const track of stream.getVideoTracks()) track.addEventListener('ended', () => {
      closeCamera(); resetMeasurement(); status('Camerabeeld gestopt', 'Open de camera opnieuw en stel het meetvlak opnieuw in.', 'warning');
    });
    await $('video').play();
    state.demo = false; state.frozen = false; state.image = null; resetMeasurement();
    setSource('CAMERA'); status('Zoekt snijrand', 'Plaats begin en einde glijdeel op de strookranden.'); controls();
  } catch (error) {
    closeCamera();
    const message = error.name === 'NotAllowedError' ? 'Cameratoegang is niet toegestaan. Geef deze website toegang in je browser, of open een foto.' : 'De camera kon niet openen. Sluit andere camera-apps en probeer opnieuw, of open een foto.';
    fail(new Error(message));
  }
}

function freezeToggle() {
  if (!state.stream) return;
  state.frozen = !state.frozen;
  if (state.frozen) {
    if ($('video').videoWidth) takeFrame($('video'), $('video').videoWidth, $('video').videoHeight);
    if (state.cal && state.baseline && frameDifference(frameSignature(state.image),state.baseline)>12) {resetMeasurement(); status('Opstelling gewijzigd', 'Stel het meetvlak opnieuw in.', 'warning');return;}
    status('Beeld staat stil', state.cal ? 'Controleer de rand.' : 'Stel het meetvlak in.');
    if (state.autoEnabled && !state.edge.length) scanCandidate();
  } else {
    noCurrent(); state.candidate = null; status('Camera loopt', 'Plaats begin en einde glijdeel op de strookranden.');
  }
  controls();
}

async function loadPhoto(event) {
  showTray(null);
  const file = event.target.files?.[0]; event.target.value = '';
  if (!file) return;
  if (file.size > 40 * 1024 * 1024) {fail(new Error('Deze foto is groter dan 40 MB. Open een kleinere originele JPEG of PNG.')); return;}
  closeCamera(); resetMeasurement();
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    if (img.naturalWidth < 640 || img.naturalHeight < 240) throw new Error('Deze foto is te klein. Open een scherp origineel van minstens 640 × 240 pixels.');
    takeFrame(img, img.naturalWidth, img.naturalHeight);
    state.demo = false; state.frozen = true; setSource('FOTO');
    status('Foto geopend', 'Zoekt de snijrand.'); controls(); scanCandidate();
  } catch (error) {state.image = null; $('empty-state').hidden = false; controls(); fail(new Error(`Foto niet geopend. ${error.message}`));}
  finally {URL.revokeObjectURL(url);}
}

function startPicking(kind) {
  stopLive(); state.candidate = null; state.autoEnabled = false; invalidate(); showTray(null);
  state.picking = kind;
  if (kind === 'calibration') {state.cal = null; state.corners = []; state.edge = [];}
  else state.edge = [];
  pickStatus(); drawOverlay(); controls();
}
function pickStatus() {
  if (state.picking === 'calibration') {
    const labels = ['linksboven', 'rechtsboven', 'rechtsonder', 'linksonder'];
    status(`Hoek ${state.corners.length + 1}/4`, `Tik ${labels[state.corners.length]}.`, 'warning');
  } else if (state.picking === 'edge') {
    const prompts = ['Tik begin glijgedeelte (zonder punt).', 'Tik einde glijgedeelte.', 'Tik midden op de snijrand.'];
    status(`IJzerrand: punt ${state.edge.length + 1} van 3`, prompts[state.edge.length], 'warning');
  }
}
function pointClick(event) {
  if (!state.picking || !state.image || !state.frozen) return;
  const box = $('overlay').getBoundingClientRect();
  const p = {x: (event.clientX - box.left) / box.width * frame.width, y: (event.clientY - box.top) / box.height * frame.height};
  if (state.picking === 'calibration') {
    state.corners.push(p);
    if (state.corners.length === 4) {
      try {
        state.cal = calibration(state.corners, Number($('ref-width').value), Number($('ref-height').value));
        state.picking = null;
        state.baseline = frameSignature(state.image);
        state.autoEnabled = true; status('Meetvlak ingesteld', 'Zoekt de snijrand.', 'warning'); scanCandidate();
      } catch (error) {state.corners = []; state.cal = null; fail(error);}
    } else pickStatus();
  } else {
    state.edge.push(p);
    if (state.edge.length === 3) {state.picking = null; status('Rand aangewezen', 'Tik Meet. Controleer de groene lijn.');}
    else pickStatus();
  }
  drawOverlay(); controls();
}

function drawOverlay() {
  const svg = $('overlay'); svg.replaceChildren();
  const scale = Math.max(.6, frame.width / 1000);
  if (state.image && state.autoEnabled && !state.picking && !state.edge.length) {
    const g = edgeGuide(state.image);
    svg.append(node('rect',{x:g.x0,y:g.y0,width:g.x1-g.x0,height:g.y1-g.y0,class:'overlay-guide','stroke-width':scale*1.2}));
    if (state.candidate) svg.append(node('polyline',{points:state.candidate.points.map(p=>`${p.x},${p.y}`).join(' '),class:'overlay-candidate','stroke-width':scale*2.7}));
  }
  if (state.corners.length) svg.append(node('polyline', {points: state.corners.map(p => `${p.x},${p.y}`).join(' ') + (state.cal ? ` ${state.corners[0].x},${state.corners[0].y}` : ''), class: 'overlay-ref', 'stroke-width': scale * 1.5}));
  if (state.result && state.cal) {
    const target = state.result.profile.map(p => project(state.cal.inverse, state.result.toWorld(p.x, p.target)));
    const measured = state.latest?.imagePoints ?? [];
    const stale = state.fresh ? '' : ' stale-line';
    svg.append(node('polyline', {points: target.map(p => `${p.x},${p.y}`).join(' '), class: `overlay-target${stale}`, 'stroke-width': scale * 2}));
    svg.append(node('polyline', {points: measured.map(p => `${p.x},${p.y}`).join(' '), class: `overlay-line${stale}`, 'stroke-width': scale * 2}));
  }
  const dots = [...state.corners.map((p, i) => ({...p, label: ['A', 'B', 'C', 'D'][i], ref: true})), ...state.edge.map((p, i) => ({...p, label: ['Begin', 'Eind', 'Rand'][i]}))];
  for (const p of dots) {
    svg.append(node('circle', {cx: p.x, cy: p.y, r: 5 * scale, class: `marker${p.ref ? ' ref' : ''}`, 'stroke-width': 2 * scale}));
    svg.append(node('text', {x: p.x + 10 * scale, y: p.y - 10 * scale, class: 'point-label', style: `font-size:${12 * scale}px;stroke-width:${3 * scale}px`}, p.label));
  }
}

function measure(isLive = false) {
  if (!state.image || !state.cal || state.edge.length !== 3 || state.picking) return;
  noCurrent();
  if (!modeReady()) {status('Zet de machine stil', 'Bevestig de stilstaande, veilige meetopstelling voordat je meet.', 'warning'); return;}
  try {
    const r = radius();
    const traced = traceEdge(state.image, state.edge[0], state.edge[1], state.edge[2]);
    const worldPoints = traced.points.map(p => project(state.cal.forward, p));
    const result = analyzeProfile(worldPoints, r, Number($('direction').value));
    if (result.maxDelta > 3 || result.fitRms > .25) throw new Error('Het profiel wijkt sterk af of de verkeerde rand wordt gevolgd. Controleer rand, schaal en opstelling.');
    state.result = result;
    state.latest = {worldPoints, imagePoints: traced.points, radiusM: r, direction: Number($('direction').value), mode: $('mode').value, skate: $('skate').value, cal: structuredClone(state.cal), demo: state.demo};
    state.measuredAt = new Date().toISOString(); state.fresh = true;
    $('radius-metric').textContent = result.radiusEstimate !== null && result.radiusEstimate <= 200 ? `${fmt(result.radiusEstimate)} m` : 'Bijna vlak';
    $('delta-metric').textContent = `${fmt(result.maxDelta, 3)} mm`;
    $('save').disabled = false; $('export').disabled = false;
    const wrongBulge = result.bulge !== Number($('direction').value);
    status(state.demo ? 'Rekenvoorbeeld, geen echte schaats' : isLive ? 'Nieuw stabiel beeld vergeleken' : 'Proefmeting berekend', wrongBulge ? 'Controleer boogrichting en rand.' : 'Controleer de lijn op de snijrand.', 'warning');
    drawOverlay(); drawChart();
  } catch (error) {state.result = null; state.latest = null; drawOverlay(); drawChart(); fail(error);}
}

function drawChart() {
  const svg = $('chart'); svg.replaceChildren();
  if (!state.result) {svg.append(node('text', {x: 450, y: 125, 'text-anchor': 'middle', class: 'chart-empty'}, 'Geen meting')); return;}
  const result = state.result, comparison = state.comparison;
  const extent = Math.max(.02, result.maxDelta * 1.2, comparison?.maxDelta * 1.2 || 0);
  const xp = x => 72 + x / result.length * 800, yp = y => 117 - y / extent * 77;
  for (let i = -2; i <= 2; i++) {
    const value = extent * i / 2, y = yp(value);
    svg.append(node('line', {x1: 72, x2: 872, y1: y, y2: y, stroke: i ? '#e5ece7' : '#dfa97d', 'stroke-dasharray': i ? '' : '5 5'}));
    svg.append(node('text', {x: 60, y: y + 4, 'text-anchor': 'end', fill: '#718177', 'font-size': 11}, fmt(value, 3)));
  }
  for (let i = 0; i <= 4; i++) {
    svg.append(node('text', {x: xp(result.length * i / 4), y: 216, 'text-anchor': 'middle', fill: '#718177', 'font-size': 11}, fmt(result.length * i / 4, 0)));
  }
  svg.append(node('text', {x: 72, y: 21, fill: '#718177', 'font-size': 10}, `Afwijking in mm · ${state.demo ? 'REKENVOORBEELD' : state.fresh ? 'PROEFMETING' : 'EERDER BEELD'}`));
  svg.append(node('text', {x: 870, y: 239, 'text-anchor': 'end', fill: '#718177', 'font-size': 10}, `Positie over ${fmt(result.length, 0)} mm glijgedeelte`));
  if (comparison) svg.append(node('polyline', {points: comparison.profile.map(p => `${xp(p.x / comparison.length * result.length)},${yp(p.delta)}`).join(' '), fill: 'none', stroke: '#98a9b5', 'stroke-width': 2, 'stroke-dasharray': '4 4'}));
  svg.append(node('polyline', {points: result.profile.map(p => `${xp(p.x)},${yp(p.delta)}`).join(' '), fill: 'none', stroke: '#127b70', 'stroke-width': 2, opacity: state.fresh ? 1 : .4}));
  $('result-note').textContent = `Meetlengte ${fmt(result.length, 1)} mm · vormverschil na uitlijning · hoogte uitvergroot.${comparison ? ' Grijs: eerdere meting. Zelfde fysieke meetposities nodig.' : ''}`;
}

function stopLive() {state.live = false; $('live').checked = false; state.stable = 0;}
function liveToggle() {
  state.live = $('live').checked;
  if (state.live) {
    state.frozen = false; state.previousSignature = null; state.stable = 0; noCurrent();
    status('Wacht op stabiel beeld', 'Maak de rand vrij; houd de opstelling vast.', 'warning');
  } else {state.frozen = true; noCurrent(); status('Volgen gepauzeerd', 'Tik Meet of hervat volgen.');}
  controls();
}
let lastPreviewFrame = 0;
function tick(time) {
  if (state.stream && !state.frozen && $('video').readyState >= 2 && !document.hidden && time - lastPreviewFrame >= 120) {
    lastPreviewFrame = time;
    takeFrame($('video'), $('video').videoWidth, $('video').videoHeight);
    if (!state.live && state.autoEnabled && !state.edge.length && !state.picking && time-state.lastAuto>850) {state.lastAuto=time;scanCandidate();}
    if (state.live && time - state.lastAnalysis > 700) {
      state.lastAnalysis = time;
      const signature = frameSignature(state.image);
      const motion = frameDifference(signature, state.previousSignature), shifted = frameDifference(signature, state.baseline);
      state.previousSignature = signature;
      if (!modeReady() || motion > 2.5 || shifted > 12) {
        state.stable = 0; noCurrent();
        status('Wacht: beeld veranderd of afgedekt', 'Maak de rand vrij. Controleer het meetvlak.', 'warning');
      } else if (++state.stable >= 3) measure(true);
    }
  }
  requestAnimationFrame(tick);
}

function record() {
  if (!state.latest || !state.fresh) throw new Error('Maak eerst een nieuwe meting.');
  const m = state.latest;
  return {schema: 'schaatsradius/1', status: 'experimental', createdAt: state.measuredAt, radiusM: m.radiusM, direction: m.direction, mode: m.mode, skate: m.skate, demo: m.demo, worldPoints: m.worldPoints, calibration: {corners: m.cal.corners, width: m.cal.width, height: m.cal.height, imageWidth: frame.width, imageHeight: frame.height, lensCorrection: false}, limitations: ['Niet fysiek gevalideerd', 'Geen correctie van lensvervorming', 'Geen advies over materiaalafname']};
}
function persistRecords() {
  try {localStorage.setItem(storageKey, JSON.stringify(state.records)); return true;}
  catch { $('history-status').textContent = 'Opslaan in deze browser lukt niet. Exporteer de meting als JSON.'; return false;}
}
function saveRecord() {
  try {
    const r = record();
    if (state.records.some(v => v.createdAt === r.createdAt)) {$('history-status').textContent = 'Deze meting is al bewaard.'; return;}
    const next = [r, ...state.records].slice(0, 12);
    const old = state.records; state.records = next;
    if (!persistRecords()) {state.records = old; return;}
    $('history-status').textContent = 'Meting bewaard op dit apparaat. Er is plaats voor de twaalf recentste metingen.';
    renderRecords(); status('Meting bewaard', 'Op dit apparaat.');
  } catch (error) {fail(error);}
}
function exportRecord() {
  try {
    const r = record(), url = URL.createObjectURL(new Blob([JSON.stringify(r, null, 2)], {type: 'application/json'}));
    const a = document.createElement('a'); a.href = url; a.download = `schaatsradius-${r.skate}-${r.createdAt.replaceAll(':', '-')}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) {fail(error);}
}
function renderRecords() {
  $('records').replaceChildren(); $('clear-history').hidden = !state.records.length;
  if (!state.records.length) {const p = document.createElement('p'); p.className = 'empty-records'; p.textContent = 'Nog geen metingen bewaard.'; $('records').append(p); return;}
  for (const r of state.records) {
    const row = document.createElement('div'); row.className = 'record';
    const info = document.createElement('div'); info.className = 'record-info';
    const title = document.createElement('strong'); title.textContent = `${r.skate === 'left' ? 'Links' : 'Rechts'} · doel ${fmt(r.radiusM)} m${r.demo ? ' · rekenvoorbeeld' : ''}`;
    const small = document.createElement('small'); small.textContent = `${new Date(r.createdAt).toLocaleString('nl-NL')} · proefmeting`;
    info.append(title, small); row.append(info);
    const compare = document.createElement('button'); compare.className = 'text-button'; compare.type = 'button'; compare.textContent = 'Vergelijk';
    compare.addEventListener('click', () => {
      try {
        if (!state.result || !state.latest) throw new Error('Maak eerst een actuele meting om mee te vergelijken.');
        if (Boolean(r.demo) !== Boolean(state.demo)) throw new Error('Vergelijk een rekenvoorbeeld niet met een echte schaats.');
        if (r.skate !== state.latest.skate || r.direction !== state.latest.direction || r.mode !== state.latest.mode) throw new Error('Kies dezelfde schaats, boogrichting en slijpmethode.');
        const previous = analyzeProfile(r.worldPoints, state.latest.radiusM, state.latest.direction);
        if (Math.abs(previous.length - state.result.length) > 2) throw new Error('De meetlengtes verschillen meer dan 2 mm. Gebruik dezelfde fysieke eindpunten.');
        state.comparison = previous; drawChart(); $('history-status').textContent = 'Grijze stippellijn toegevoegd. Controleer zelf dat beide metingen op dezelfde fysieke plekken beginnen en eindigen.';
      } catch (error) {$('history-status').textContent = error.message;}
    });
    const remove = document.createElement('button'); remove.className = 'text-button danger'; remove.type = 'button'; remove.textContent = 'Wis'; remove.setAttribute('aria-label', `Wis meting van ${small.textContent}`);
    remove.addEventListener('click', () => {const old = state.records; state.records = old.filter(v => v !== r); if (!persistRecords()) {state.records = old; return;} state.comparison = null; drawChart(); renderRecords();});
    row.append(compare, remove); $('records').append(row);
  }
}
async function importRecord(event) {
  const file = event.target.files?.[0]; event.target.value = '';
  if (!file) return;
  try {
    if (file.size > 1024 * 1024) throw new Error('Het meetbestand is te groot. Maximaal 1 MB.');
    const imported = validateRecord(JSON.parse(await file.text()));
    // Whitelist imported fields, never put imported text in innerHTML.
    const r = {schema: imported.schema, status: 'experimental', createdAt: imported.createdAt, radiusM: imported.radiusM, direction: imported.direction, mode: imported.mode, skate: imported.skate, demo: imported.demo === true, worldPoints: imported.worldPoints.map(p => ({x: p.x, y: p.y}))};
    const old = state.records; state.records = [r, ...old.filter(v => v.createdAt !== r.createdAt)].slice(0, 12);
    if (!persistRecords()) {state.records = old; return;}
    renderRecords(); $('history-status').textContent = 'Eerdere meting geïmporteerd. De camerameting is hierdoor niet veranderd.';
  } catch (error) {$('history-status').textContent = `Import niet gelukt: ${error.message}`;}
}

function demo() {
  closeCamera(); resetMeasurement();
  frame.width = 1800; frame.height = 700; $('overlay').setAttribute('viewBox', '0 0 1800 700');
  ctx.fillStyle = '#dce4df'; ctx.fillRect(0, 0, 1800, 700);
  const corners = [{x: 100, y: 390}, {x: 1700, y: 390}, {x: 1700, y: 590}, {x: 100, y: 590}];
  ctx.fillStyle = '#ccd6d1'; ctx.fillRect(100, 390, 1600, 200);
  ctx.strokeStyle = '#80948a'; ctx.lineWidth = 2; ctx.strokeRect(100, 390, 1600, 200);
  ctx.fillStyle = '#52685f'; ctx.font = '17px monospace';
  for (let i = 0; i <= 40; i++) {const x = 100 + i * 40; ctx.fillRect(x, 390, 1, i % 5 ? 13 : 25); if (!(i % 5)) ctx.fillText(String(i * 10), x - 11, 445);}
  ctx.beginPath(); ctx.moveTo(100, 200); ctx.lineTo(1700, 200); ctx.lineTo(1700, 340);
  for (let i = 400; i >= 0; i--) ctx.lineTo(100 + i * 4, 340 + arcHeight(i, 400, 23, 1) * 4);
  ctx.closePath(); ctx.fillStyle = '#1a2c39'; ctx.fill();
  ctx.fillStyle = '#829088'; ctx.font = '18px sans-serif'; ctx.fillText('SYNTHETISCH BEELD · 23 m · GEEN ECHTE SCHAATS', 100, 100);
  state.image = ctx.getImageData(0, 0, 1800, 700); state.demo = true; state.frozen = true; state.autoEnabled = false;
  state.cal = calibration(corners, 400, 50); state.corners = corners;
  state.edge = [{x: 100, y: 340}, {x: 1700, y: 340}, {x: 900, y: 340 + arcHeight(200, 400, 23) * 4}];
  $('ref-width').value = 400; $('ref-height').value = 50; $('direction').value = '1'; $('plane-check').checked = true;
  setSource('REKENVOORBEELD');
  // The example uses exact mathematical points, deliberately not a camera claim.
  const exampleImagePoints = Array.from({length: 401}, (_, x) => ({x: 100 + x * 4, y: 340 + arcHeight(x, 400, 23) * 4}));
  const worldPoints = exampleImagePoints.map(p => project(state.cal.forward, p));
  state.result = analyzeProfile(worldPoints, radius(), 1);
  state.latest = {worldPoints, imagePoints: worldPoints.map(p => project(state.cal.inverse, p)), radiusM: radius(), direction: 1, mode: $('mode').value, skate: $('skate').value, cal: structuredClone(state.cal), demo: true};
  state.measuredAt = new Date().toISOString(); state.fresh = true;
  $('radius-metric').textContent = `${fmt(state.result.radiusEstimate)} m`; $('delta-metric').textContent = `${fmt(state.result.maxDelta, 3)} mm`;
  $('save').disabled = false; $('export').disabled = false;
  status('Rekenvoorbeeld, geen echte schaats', '23 m berekend, geen camerameting.', 'warning');
  drawOverlay(); drawChart(); controls();
}

$('camera').addEventListener('click', openCamera);
$('photo').addEventListener('change', loadPhoto);
$('freeze').addEventListener('click', freezeToggle);
$('calibrate').addEventListener('click', () => startPicking('calibration'));
$('auto-scan').addEventListener('click',autoScan);
$('accept-edge').addEventListener('click',acceptCandidate);
for(const button of document.querySelectorAll('[data-tray]'))button.addEventListener('click',()=>showTray(button.dataset.tray));
$('tray-close').addEventListener('click',()=>showTray(null));
document.addEventListener('keydown',e=>{if(e.key==='Escape')showTray(null);});
new ResizeObserver(fitFrame).observe($('stage'));
$('pick-edge').addEventListener('click', () => startPicking('edge'));
$('overlay').addEventListener('click', pointClick);
$('measure').addEventListener('click', () => measure());
$('live').addEventListener('change', liveToggle);
$('undo').addEventListener('click', () => {const points = state.picking === 'calibration' ? state.corners : state.edge; points.pop(); pickStatus(); drawOverlay();});
$('demo').addEventListener('click', () => {try {radius(); demo();showTray(null);} catch (error) {fail(error);}});
$('save').addEventListener('click', saveRecord); $('export').addEventListener('click', exportRecord);
$('import').addEventListener('change', importRecord);
$('clear-history').addEventListener('click', () => {
  if (!confirm('Alle bewaarde metingen op dit apparaat wissen? Geëxporteerde bestanden blijven bestaan.')) return;
  const old = state.records; state.records = []; if (!persistRecords()) {state.records = old; return;}
  state.comparison = null; drawChart(); renderRecords(); $('history-status').textContent = 'Bewaarde metingen gewist.';
});
function targetChanged() {
  stopLive(); state.comparison = null;
  try {const r = radius(); $('target-metric').replaceChildren(document.createTextNode(`${fmt(r, r % 1 ? 1 : 0)} `), nodeSmall('m'));}
  catch (error) {invalidate(); fail(error); return;}
  for (const button of document.querySelectorAll('[data-radius]')) button.setAttribute('aria-pressed', Number(button.dataset.radius) === Number($('radius').value));
  invalidate('Doel of meetinstelling veranderd. Maak een nieuwe meting met deze instelling.');
}
function nodeSmall(text) {const n = document.createElement('small'); n.textContent = text; return n;}
$('radius').addEventListener('input', targetChanged);
for (const button of document.querySelectorAll('[data-radius]')) button.addEventListener('click', () => {$('radius').value = button.dataset.radius; targetChanged();});
for (const id of ['mode', 'skate', 'direction']) $(id).addEventListener('change', () => {
  $('machine-wrap').hidden = $('mode').value !== 'machine'; $('machine-stopped').checked = false; targetChanged();
});
$('machine-stopped').addEventListener('change', () => {stopLive(); invalidate('Controleer de stilstaande meetopstelling en meet opnieuw.');});
for (const id of ['ref-width', 'ref-height']) $(id).addEventListener('input', () => {resetMeasurement(); status('Referentiematen gewijzigd', 'Bevestig de werkelijke maten en kies de vier hoeken opnieuw.', 'warning');});
$('plane-check').addEventListener('change', () => {if (!$('plane-check').checked) resetMeasurement(); controls();});
document.addEventListener('visibilitychange', () => {if (document.hidden && state.stream) {stopLive(); state.frozen = true; noCurrent(); status('Camera gepauzeerd', 'Je hebt de app verlaten. Controleer de opstelling en meet opnieuw.'); controls();}});
window.addEventListener('pagehide', closeCamera);
try {const saved = JSON.parse(localStorage.getItem(storageKey) || '[]'); if (Array.isArray(saved)) state.records = saved.slice(0, 12).filter(r => {try {validateRecord(r); return true;} catch {return false;}});}
catch {$('history-status').textContent = 'Bewaarde metingen konden niet worden gelezen. Je kunt een geëxporteerd bestand importeren.';}
$('radius-metric').textContent = '-'; $('delta-metric').textContent = '-';
renderRecords(); controls(); fitFrame(); requestAnimationFrame(tick);
