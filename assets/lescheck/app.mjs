import { buildCase, designText, examples, inputKeys, inputs, missingContext, parseSuggestion, suggestionKeys } from './core.mjs';

const $ = id => document.getElementById(id);
const read = keys => Object.fromEntries(keys.map(key => [key, $(key).value]));
const assign = (keys, data) => keys.forEach(key => { $(key).value = data[key] ?? ''; });
const names = {lesson:'de opdracht', goal:'het leerdoel', phase:'de fase', ai:'een concrete AI-handeling (of ‘geen AI’)', core:'de stap van de leerling'};
let worker, generation = 0, checkedData = null, hasSuggestion = false;
let selected = 'own', ownDraft = null, exampleDirty = false, manualEdits = false;
function showOrigin(message) {
  $('origin').textContent = message;
  $('origin').hidden = !message;
}
function renderJudgment() {
  const value = $('boundary').value;
  $('judgment').dataset.boundary = value;
  const showGoal = $('goal').value.trim();
  $('current-goal').hidden = !showGoal;
  $('current-goal').textContent = showGoal;
  $('example-strip').hidden = selected === 'own';
  $('goal-switch').hidden = !['taalDoel','taalGrammatica'].includes(selected);
  $('example-strip').dataset.boundary = value;
  const message = {
    support:'De leerling houdt de leerstap zelf.',
    overlap:'AI doet mogelijk de leerstap.',
    none:'Hier is geen AI.',
    unknown:'Kijk opnieuw naar de leerstap.'
  }[value];
  if ($('example-takeaway').textContent !== message) $('example-takeaway').textContent = message;
}
function refreshSave() {
  $('download-text').disabled = Boolean(missingContext(read(inputKeys)).length || !$('core').value.trim());
  $('save-status').textContent = '';
  renderJudgment();
}
const noModel = 'AI-voorstel niet beschikbaar in deze browser. Je kunt zelf verder.';
let unavailableMessage = navigator.gpu && typeof Worker === 'function'
  ? ''
  : noModel;
function setDownloads(disabled) {
  $('download').disabled = disabled;
}
function invalidate() {
  $('reviewed').checked = false;
  checkedData = null;
  setDownloads(true);
  $('check-status').textContent = '';
}
function end() {
  worker?.terminate();
  worker = null;
  generation++;
  $('cancel').hidden = true;
  $('suggest').disabled = Boolean(unavailableMessage);
}
function issues(keys) { return keys.map(key => names[key]).join(', '); }
function focusResult() { $('uitkomst').focus(); }
function forget() {
  invalidate();
  end();
  $('model-status').textContent = unavailableMessage;
  if (selected !== 'own') exampleDirty = true;
  if (hasSuggestion) {
    if (!manualEdits) assign(suggestionKeys, {boundary:'unknown'});
    else $('boundary').value = 'unknown';
    hasSuggestion = manualEdits;
    showOrigin('Je les is gewijzigd. Kijk opnieuw wie de leerstap zet.');
  }
  refreshSave();
}
inputKeys.forEach(key => $(key).addEventListener('input', forget));
suggestionKeys.forEach(key => $(key).addEventListener('input', () => {
  if (worker) { end(); $('model-status').textContent = 'Het voorstel is gestopt zodat je invoer behouden blijft.'; }
  invalidate();
  hasSuggestion = true;
  manualEdits = true;
  if (selected !== 'own') exampleDirty = true;
  refreshSave();
}));
$('reviewed').addEventListener('change', () => {
  checkedData = null;
  setDownloads(true);
  $('check-status').textContent = 'Controleer opnieuw voordat je downloadt.';
});
const exampleButtons = [...document.querySelectorAll('[data-example]')];
function choose(key) {
  if (key === selected) return;
  if (selected !== 'own' && exampleDirty && !window.confirm('Je hebt dit voorbeeld aangepast. Wil je het vervangen?')) return;
  if (selected === 'own') ownDraft = { input:read(inputKeys), output:read(suggestionKeys),
    reviewed:$('reviewed').checked, hasSuggestion, manualEdits };
  selected = key;
  end();
  invalidate();
  const example = key === 'own' ? ownDraft : examples[key];
  assign(inputKeys, example?.input ?? {});
  assign(suggestionKeys, example?.output ?? {boundary:'unknown'});
  hasSuggestion = key === 'own' ? Boolean(example?.hasSuggestion) : true;
  manualEdits = key === 'own' && Boolean(example?.manualEdits);
  $('reviewed').checked = key === 'own' && Boolean(example?.reviewed);
  exampleDirty = false;
  $('own').setAttribute('aria-pressed', String(key === 'own'));
  exampleButtons.forEach(button => {
    const groupButton = button.closest('.examples') && button.dataset.example === 'taalDoel';
    button.setAttribute('aria-pressed', String(button.dataset.example === key || (groupButton && key === 'taalGrammatica')));
  });
  $('opdracht').textContent = key === 'own' ? 'Mijn les' : 'Voorbeeldles';
  showOrigin('');
  $('model-status').textContent = unavailableMessage;
  refreshSave();
  // Keep the scenario choice in view, especially when comparing goals on a phone.
}
$('own').addEventListener('click', () => choose('own'));
exampleButtons.forEach(button => button.addEventListener('click', () => choose(button.dataset.example)));
$('manual').addEventListener('click', () => {
  if (worker) { end(); $('model-status').textContent = 'Het modelvoorstel is gestopt.'; }
  $('core').focus();
});
$('cancel').addEventListener('click', () => {
  end();
  $('model-status').textContent = 'Gestopt. Je kunt zelf verder invullen.';
  $('suggest').focus();
});
$('suggest').disabled = Boolean(unavailableMessage);
$('model-status').textContent = unavailableMessage;
$('suggest').addEventListener('click', () => {
  if (unavailableMessage || worker) return;
  const snapshot = inputs(read(inputKeys));
  const missing = missingContext(snapshot);
  if (missing.length) {
    $('model-status').textContent = 'Vul eerst in: ' + issues(missing) + '.';
    $(missing[0]).focus();
    return;
  }
  $('suggest').disabled = true;
  $('cancel').hidden = false;
  $('model-status').textContent = 'AI-voorstel voorbereiden…';
  if (manualEdits && !window.confirm('Wil je je afweging vervangen door een AI-voorstel?')) {
    end();
    $('model-status').textContent = '';
    return;
  }
  const id = ++generation;
  try { worker = new Worker(new URL('./model-worker.mjs', import.meta.url), {type:'module'}); }
  catch {
    end();
    $('model-status').textContent = 'AI kon niet starten. Je kunt zelf verder.';
    return;
  }
  worker.onmessage = ({data}) => {
    if (generation !== id) return;
    if (data.type === 'progress') { $('model-status').textContent = data.message; return; }
    if (data.type === 'result') {
      try {
        const proposal = parseSuggestion(data.text);
        end();
        invalidate();
        assign(suggestionKeys, proposal);
        hasSuggestion = true;
        manualEdits = false;
        if (selected !== 'own') exampleDirty = true;
        showOrigin('AI-voorstel. Pas het aan waar nodig.');
        refreshSave();
        $('model-status').textContent = 'Je voorstel staat klaar.';
        focusResult();
        return;
      } catch {
        end();
        $('model-status').textContent = 'Het model leverde geen bruikbaar voorstel. Je kunt zelf verder.';
        return;
      }
    }
    if (data.type === 'no-gpu') {
      unavailableMessage = noModel;
    }
    end();
    const storageMessage = data.type === 'storage'
      ? 'Te weinig opslagruimte voor het AI-model. Je kunt zelf verder.'
      : '';
    $('model-status').textContent = unavailableMessage || storageMessage || 'Het model kon niet antwoorden. Vul de uitkomst zelf in.';
  };
  worker.onerror = () => {
    if (generation !== id) return;
    end();
    $('model-status').textContent = 'AI kon niet starten. Je kunt zelf verder.';
  };
  worker.postMessage(snapshot);
});
$('check').addEventListener('click', async () => {
  checkedData = null;
  const values = read(inputKeys), result = read(suggestionKeys), reviewed = $('reviewed').checked;
  setDownloads(true);
  const {caseData, missing} = buildCase(values, result, {reviewed});
  if (!caseData) { $('check-status').textContent = 'Nog nodig: ' + issues(missing) + '.'; return; }
  const token = JSON.stringify([values, result, reviewed]);
  $('check').disabled = true;
  try {
    const {default: validate} = await import('./case-schema.generated.mjs');
    if (JSON.stringify([read(inputKeys), read(suggestionKeys), $('reviewed').checked]) !== token) return;
    if (!validate(caseData)) { $('check-status').textContent = 'Het bestand past niet in het EAI-schema.'; return; }
    checkedData = caseData;
    setDownloads(false);
    const caveat = !reviewed ? ' De inhoud is nog niet door jou bevestigd.' : '';
    const evidence = !result.evidence.trim() ? ' Vul eventueel nog in hoe je zonder AI kijkt wat de leerling zelf kan.' : '';
    $('check-status').textContent = 'Het bestand past in het EAI-schema.' + caveat + evidence;
  } catch {
    $('check-status').textContent = 'Het casusschema kon niet worden geladen. De structuur is niet gecontroleerd.';
  } finally { $('check').disabled = false; }
});
function downloadFile(contents, type, filename) {
  const file = new Blob([contents], {type});
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$('download').addEventListener('click', () => {
  if (checkedData) downloadFile(JSON.stringify(checkedData, null, 2) + '\n', 'application/json', 'eai-lescheck-kandidaatcasus.json');
});
$('download-text').addEventListener('click', () => {
  const {caseData} = buildCase(read(inputKeys), read(suggestionKeys), {reviewed:$('reviewed').checked});
  if (!caseData) return;
  downloadFile(designText(caseData), 'text/plain;charset=utf-8', 'eai-lesontwerp.txt');
  $('save-status').textContent = 'Lesnotitie gedownload.';
});
