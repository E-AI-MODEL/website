import { buildCase, designText, examples, inputKeys, inputs, missingContext, parseSuggestion, suggestionKeys } from './core.mjs';

const $ = id => document.getElementById(id);
const read = keys => Object.fromEntries(keys.map(key => [key, $(key).value]));
const assign = (keys, data) => keys.forEach(key => { $(key).value = data[key] ?? ''; });
const names = {lesson:'de opdracht', goal:'het leerdoel', phase:'de fase', ai:'een concrete AI-handeling (of ‘geen AI’)', core:'de stap van de leerling'};
let worker, generation = 0, checkedData = null, hasSuggestion = false;
let unavailableMessage = navigator.gpu && typeof Worker === 'function'
  ? ''
  : 'Lokaal model niet beschikbaar op dit apparaat of in deze browser. Je kunt alles zelf invullen.';
function setDownloads(disabled) {
  $('download').disabled = disabled;
  $('download-text').disabled = disabled;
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
  if (!hasSuggestion) return;
  assign(suggestionKeys, {boundary:'unknown'});
  hasSuggestion = false;
  $('origin').textContent = 'De opdracht is veranderd. Maak een nieuw voorstel of vul de uitkomst zelf in.';
}
inputKeys.forEach(key => $(key).addEventListener('input', forget));
suggestionKeys.forEach(key => $(key).addEventListener('input', () => {
  if (worker) { end(); $('model-status').textContent = 'Het voorstel is gestopt zodat je invoer behouden blijft.'; }
  invalidate();
  hasSuggestion = true;
  $('origin').textContent = 'Zelf ingevuld of aangepast. Controleer of dit nog past bij je doel en fase.';
}));
$('reviewed').addEventListener('change', () => {
  checkedData = null;
  setDownloads(true);
  $('check-status').textContent = 'Controleer opnieuw voordat je downloadt.';
});
document.querySelectorAll('[data-example]').forEach(button => button.addEventListener('click', () => {
  const example = examples[button.dataset.example];
  end();
  assign(inputKeys, example.input);
  invalidate();
  assign(suggestionKeys, example.output);
  hasSuggestion = true;
  $('origin').textContent = 'Uitgewerkt, fictief voorbeeld. Je kunt alle velden aanpassen.';
  $('model-status').textContent = unavailableMessage;
  focusResult();
}));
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
  $('model-status').textContent = 'Browsermodel voorbereiden…';
  const id = ++generation;
  try { worker = new Worker(new URL('./model-worker.mjs', import.meta.url), {type:'module'}); }
  catch {
    end();
    $('model-status').textContent = 'Het browsermodel kon niet starten. Vul de uitkomst zelf in.';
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
        $('origin').textContent = 'Bewerkbaar voorstel van je lokale model. Controleer de inhoud voordat je het gebruikt.';
        $('model-status').textContent = 'Het lokale voorstel staat klaar.';
        focusResult();
        return;
      } catch {
        end();
        $('model-status').textContent = 'Het model leverde geen bruikbaar voorstel. Je kunt zelf verder.';
        return;
      }
    }
    if (data.type === 'no-gpu') {
      unavailableMessage = 'Geen geschikte WebGPU-verbinding. Vul de uitkomst zelf in.';
    }
    end();
    const storageMessage = data.type === 'storage'
      ? 'De browser heeft te weinig opslagruimte voor de modelbestanden. Je kunt de lescheck zelf invullen.'
      : '';
    $('model-status').textContent = unavailableMessage || storageMessage || 'Het model kon niet antwoorden. Vul de uitkomst zelf in.';
  };
  worker.onerror = () => {
    if (generation !== id) return;
    end();
    $('model-status').textContent = 'Het browsermodel kon niet starten. Vul de uitkomst zelf in.';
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
    if (!validate(caseData)) { $('check-status').textContent = 'De casus past niet in de structuur van EAI Standard 0.5.0-candidate.'; return; }
    checkedData = caseData;
    setDownloads(false);
    const caveat = !reviewed ? ' De inhoud is nog niet door jou bevestigd.' : '';
    const evidence = !result.evidence.trim() ? ' Een zelfstandige demonstratie ontbreekt nog.' : '';
    $('check-status').textContent = 'De structuur past in het EAI-casusschema. Dit is geen didactisch oordeel.' + caveat + evidence;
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
  if (checkedData) downloadFile(designText(checkedData), 'text/plain;charset=utf-8', 'eai-lesontwerp.txt');
});
