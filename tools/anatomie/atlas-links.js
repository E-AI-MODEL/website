/* Explicit, bounded handoff from the educational mirror to the real atlas. */
(() => {
  'use strict';
  const structures = new Map([['mandible', { query: 'onderkaak', part: 'Mandible' }]]);
  for (const [part, query] of [['Humerus','opperarmbeen'],['Radius','spaakbeen'],['Ulna','ellepijp']]) {
    for (const side of ['r','l']) structures.set(part.toLowerCase()+'-'+side, {query,part:part+'.'+side});
  }
  const params = new URLSearchParams(location.search);
  const requested = params.getAll('structure');
  const choice = requested.length === 1 && structures.get(requested[0]);
  if (!choice) return;

  const input = document.getElementById('searchInput');
  const results = document.getElementById('searchResults');
  if (!input || !results) return;
  const deadline = Date.now() + 60000;
  let submitted = false;
  const stop = () => {
    clearInterval(timer);
    input.removeEventListener('input', cancelOnUserInput);
  };
  const cancelOnUserInput = event => { if (event.isTrusted) stop(); };
  const tick = () => {
    if (Date.now() > deadline) { stop(); return; }
    if (!window.__EAI_ANATOMY_UI_READY) return;
    if (!submitted) {
      if (input.value) { stop(); return; }
      submitted = true;
      input.value = choice.query;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    if (input.value !== choice.query) { stop(); return; }
    // Select only the verified model ID. Never click a fuzzy or first match.
    const result = Array.from(results.querySelectorAll('.search-result-item[data-part]'))
      .find(row => row.dataset.part === choice.part);
    if (!result) return;
    stop();
    result.click();
  };
  const timer = setInterval(tick, 100);
  input.addEventListener('input', cancelOnUserInput);
  tick();
})();
