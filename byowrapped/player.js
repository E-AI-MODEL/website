/* One renderer for template cards, the editor, full preview and offline export. */
function createWrappedPlayer() {
  const el = (tag, cls, value) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (value != null) node.textContent = value;
    return node;
  };
  function render(stage, project, index) {
    const scene = project.scenes[index];
    stage.className = 'bw-stage theme-' + project.theme;
    stage.dataset.transition = project.transition;
    stage.style.setProperty('--accent', project.accent || '');
    const layer = el('div', 'bw-scene bw-' + scene.kind);
    const add = (tag, cls, value, delay) => {
      const node = el(tag, cls + ' bw-in', value);
      node.style.setProperty('--delay', delay + 's');
      layer.append(node);
      return node;
    };
    layer.append(el('div', 'bw-shape'));
    if (scene.kind === 'photo' && scene.image) {
      const pic = el('img', 'bw-photo-img');
      pic.src = scene.image; pic.alt = '';
      layer.classList.add('has-img'); layer.append(pic);
    }
    if (scene.kicker) add('div', 'bw-kick', scene.kicker, .1);
    if (scene.kind === 'number') {
      const value = scene.value || '0';
      add('div', 'bw-value' + (value.length > 6 ? ' bw-value-long' : ''), value, .24);
    }
    const title = scene.title || 'Jouw moment';
    add('h2', title.length > 40 ? 'bw-longer' : title.length > 24 ? 'bw-long' : '', title, scene.kind === 'number' ? .69 : .3);
    if (scene.kind === 'ranking') {
      const list = add('ol', '', null, .3);
      scene.items.forEach((value, i) => {
        const row = el('li', 'bw-in');
        row.style.setProperty('--delay', (.52 + i * .29) + 's');
        row.append(el('span', '', String(i + 1).padStart(2, '0')), el('span', '', value));
        list.append(row);
      });
    }
    if (scene.kind === 'strip') {
      const film = add('div', 'bw-film', null, .45);
      const track = el('div', 'bw-track');
      track.style.setProperty('--travel', (-50 * Math.max(0, scene.items.length - 2)) + '%');
      track.style.setProperty('--roll', Math.max(1, scene.seconds - 2) + 's');
      scene.items.forEach(item => track.append(el('div', 'bw-frame', item)));
      film.append(track);
    }
    if (scene.body && !['strip','ranking'].includes(scene.kind)) add('p', scene.body.length > 85 ? 'bw-body-long' : '', scene.body, .92);
    if (project.logo) {
      const logo = el('img', 'bw-logo');
      logo.src = project.logo; logo.alt = ''; layer.append(logo);
    }
    layer.append(el('span', 'bw-counter', (index + 1) + ' / ' + project.scenes.length));
    stage.replaceChildren(layer);
  }
  function mount(root, project, { index = 0 } = {}) {
    root.className = 'bw-player'; root.tabIndex = 0;
    const stage = el('div', 'bw-stage'); const nav = el('nav');
    nav.setAttribute('aria-label', 'Presentatiebediening');
    const prev = el('button', '', '‹ Vorige'), playBtn = el('button', '', 'Afspelen'), next = el('button', '', 'Volgende ›');
    const audioBtn = el('button', '', 'Geluid uit'), fullscreen = el('button', '', 'Volledig scherm');
    const position = el('span', 'bw-position'); position.setAttribute('aria-hidden', 'true');
    const progress = el('progress', 'bw-progress'); progress.max = 1; progress.value = 0; progress.setAttribute('aria-label', 'Voortgang scène');
    [prev, playBtn, next, audioBtn, fullscreen].forEach(b => b.type = 'button');
    nav.append(prev, playBtn, next, position);
    if (project.music) nav.append(audioBtn);
    if (root.requestFullscreen && document.fullscreenEnabled) nav.append(fullscreen);
    root.replaceChildren(stage, progress, nav);
    let elapsed = 0, last = 0, handle = 0, playing = false, ended = false;
    const audio = project.music ? new Audio(project.music) : null;
    const offsets = project.scenes.map((_, i) => project.scenes.slice(0, i).reduce((a,s)=>a+s.seconds,0));
    if (audio) {
      audio.preload = 'metadata';
      audio.addEventListener('loadedmetadata', () => alignAudio());
    }
    function alignAudio() {
      if (!audio || !Number.isFinite(audio.duration)) return;
      audio.currentTime = Math.min(audio.duration, offsets[index] + elapsed / 1000);
    }
    function countUp(ms) {
      const current = project.scenes[index];
      const target = stage.querySelector('.bw-value');
      if (!target || !/^\d{1,6}$/.test(current.value) || /^0[0-9]/.test(current.value) ||
          project.transition === 'none' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const ratio = Math.min(1, Math.max(0, (ms - 245) / 800));
      target.textContent = ratio === 1 ? current.value : String(Math.round(Number(current.value) * (1-(1-ratio)**3)));
    }
    function repaint(still = false) {
      stage.dataset.still = String(still);
      stage.dataset.paused = 'false';
      render(stage, project, index);
      position.textContent = (index + 1) + '/' + project.scenes.length;
      prev.disabled = index === 0;
      next.disabled = index === project.scenes.length - 1;
    }
    function stop() {
      playing = false;
      stage.dataset.paused = 'true';
      cancelAnimationFrame(handle);
      playBtn.textContent = ended ? 'Opnieuw' : 'Afspelen';
      audio?.pause();
    }
    function tick(now) {
      if (!playing) return;
      if (last) elapsed += now - last;
      last = now;
      const duration = project.scenes[index].seconds * 1000;
      if (elapsed >= duration) {
        if (index >= project.scenes.length - 1) {
          progress.value = 1; ended = true; stop(); return;
        }
        elapsed -= duration; index++; repaint();
      }
      countUp(elapsed);
      progress.value = Math.min(1,elapsed / (project.scenes[index].seconds * 1000));
      handle = requestAnimationFrame(tick);
    }
    function toggle() {
      if (playing) return stop();
      if (ended) { index = 0; ended = false; elapsed = 0; repaint(); }
      if (stage.dataset.still === 'true') repaint();
      playing = true; last = 0; stage.dataset.paused = 'false'; playBtn.textContent = 'Pauze';
      if (audio) { alignAudio(); audio.play().catch(() => { audioBtn.textContent = 'Speel muziek'; }); }
      handle = requestAnimationFrame(tick);
    }
    function move(step) {
      const nextIndex = index + step;
      if (nextIndex < 0 || nextIndex >= project.scenes.length) return;
      index = nextIndex; elapsed = 0; last = 0; ended = false; progress.value = 0;
      repaint(!playing);
      if (!playing) playBtn.textContent = 'Afspelen';
      alignAudio();
    }
    prev.onclick = () => move(-1);
    playBtn.onclick = toggle;
    next.onclick = () => move(1);
    fullscreen.onclick = () => { if (document.fullscreenElement) document.exitFullscreen().catch(()=>{}); else root.requestFullscreen().catch(()=>{}); };
    audioBtn.onclick = () => {
      if (!audio) return;
      if (playing && audio.paused && audio.currentTime < audio.duration) { alignAudio(); audio.play().then(() => audioBtn.textContent = 'Geluid uit').catch(()=>{}); return; }
      audio.muted = !audio.muted; audioBtn.textContent = audio.muted ? 'Geluid aan' : 'Geluid uit';
    };
    function key(e) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); move(e.key === 'ArrowRight' ? 1 : -1); }
      if (e.code === 'Space' && e.target.tagName !== 'BUTTON') { e.preventDefault(); toggle(); }
    }
    root.addEventListener('keydown', key); repaint(true);
    return { close() { stop(); root.removeEventListener('keydown', key); if(audio){audio.removeAttribute('src');audio.load();} root.replaceChildren(); }, play: toggle };
  }
  return { render, mount };
}
