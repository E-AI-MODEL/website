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
    stage.dataset.look = project.look || 'classic';
    stage.dataset.transition = project.transition === 'preset' ? scene.transition || 'glide' : project.transition;
    stage.dataset.motion = project.animate === false ? 'none' : scene.motion || 'rise';
    stage.style.setProperty('--transition-time', (scene.transitionSeconds || .52)+'s');
    stage.style.setProperty('--accent', project.accent || '');
    const layer = el('div', 'bw-scene bw-' + scene.kind);
    const add = (tag, cls, value, delay) => {
      const node = el(tag, cls + ' bw-in', value);
      node.style.setProperty('--delay', delay + 's');
      layer.append(node);
      return node;
    };
    layer.append(el('div', 'bw-shape'));
    if(scene.kind==='cover'&&project.look==='year'&&scene.value) {
      const year=add('span','bw-year',scene.value,.18);year.setAttribute('aria-hidden','true');
    }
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
    if (scene.kind === 'timeline' || scene.kind === 'metrics') {
      const timeline=scene.kind==='timeline', items=add('ol',timeline?'bw-road':'bw-tiles',null,.42);
      items.style.setProperty('--tiles', String(scene.items.length > 1 ? 2 : 1));
      scene.items.forEach((value,i)=>{
        const pipe=value.indexOf('|'), detail=pipe>=0?value.slice(pipe+1).trim():value;
        const key=pipe>=0?value.slice(0,pipe).trim():timeline?String(i+1).padStart(2,'0'):'';
        const row=el('li','bw-in');
        row.style.setProperty('--delay', ((timeline ? .62 : .5)+i*(timeline ? .44 : .26))+'s');
        if(key)row.append(el('strong','bw-item-key',key));
        row.append(el('span','bw-item-detail',detail));items.append(row);
      });
    }
    if (scene.kind === 'strip') {
      const film = add('div', 'bw-film', null, .45);
      const track = el('div', 'bw-track');
      track.style.setProperty('--travel', (-50 * Math.max(0, scene.items.length - 2)) + '%');
      track.style.setProperty('--roll', Math.max(.5, scene.seconds - 1.1) + 's');
      film.classList.toggle('bw-many-frames',scene.items.length>12);
      film.style.setProperty('--frame-size',scene.items.length>12?'33.3333333333%':'50%');
      if(scene.items.length>12)track.style.setProperty('--travel',(-100/3*Math.max(0,scene.items.length-3))+'%');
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
    const seekBar=el('div','bw-seekbar'), seek=el('input','bw-seek'), clock=el('output','bw-clock');
    seek.type='range';seek.min='0';seek.step='.1';seek.value='0';
    seek.setAttribute('aria-label','Tijd in presentatie');
    seekBar.append(seek,clock);
    root.replaceChildren(stage, progress, seekBar, nav);
    let elapsed = 0, last = 0, handle = 0, playing = false, ended = false;
    const audio = project.music ? new Audio(project.music) : null;
    const offsets = project.scenes.map((_, i) => project.scenes.slice(0, i).reduce((a,s)=>a+s.seconds,0));
    const total=offsets.at(-1)+project.scenes.at(-1).seconds, reduced=matchMedia('(prefers-reduced-motion: reduce)');
    seek.max=String(total);
    const timestamp=secs=>Math.floor(secs/60)+':'+String(Math.floor(secs%60)).padStart(2,'0');
    function updateClock() {
      const time=Math.min(total,offsets[index]+elapsed/1000);
      seek.value=String(time);clock.textContent=timestamp(time)+' / '+timestamp(total);
      seek.setAttribute('aria-valuetext',timestamp(time)+' van '+timestamp(total));
    }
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
      const target = stage.querySelector('.bw-scene:not(.bw-outgoing) .bw-value');
      if (!target || !/^\d{1,6}$/.test(current.value) || /^0[0-9]/.test(current.value) ||
          stage.dataset.motion === 'none' || reduced.matches) return;
      const ratio = Math.min(1, Math.max(0, (ms - 245) / 800));
      target.textContent = ratio === 1 ? current.value : String(Math.round(Number(current.value) * (1-(1-ratio)**3)));
    }
    function repaint(still = false, carry = false) {
      const prior=carry?stage.querySelector('.bw-scene:not(.bw-outgoing)')?.cloneNode(true):null;
      stage.dataset.still = String(still);
      stage.dataset.paused = 'false';
      render(stage, project, index);
      if(prior&&stage.dataset.transition!=='none'&&!reduced.matches){
        prior.classList.add('bw-outgoing');prior.setAttribute('aria-hidden','true');
        const nextLayer=stage.firstElementChild;
        stage.prepend(prior);
        nextLayer.addEventListener('animationend',e=>{if(e.target===nextLayer)prior.remove();});
      }
      updateClock();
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
        while(index<project.scenes.length-1&&elapsed>=project.scenes[index].seconds*1000){
          elapsed-=project.scenes[index].seconds*1000;index++;
        }
        if(index===project.scenes.length-1&&elapsed>=project.scenes[index].seconds*1000){
          elapsed=project.scenes[index].seconds*1000;
          if(position.textContent!==project.scenes.length+'/'+project.scenes.length)repaint(true);
          countUp(elapsed);updateClock();progress.value=1;ended=true;stop();return;
        }
        repaint(false,true);
        if(elapsed>34) syncEffects(elapsed);
      }
      countUp(elapsed);
      progress.value = Math.min(1,elapsed / (project.scenes[index].seconds * 1000));
      updateClock();handle = requestAnimationFrame(tick);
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
      repaint(!playing,playing);
      if (!playing) playBtn.textContent = 'Afspelen';
      alignAudio();
    }
    function syncEffects(ms) {
      if(typeof stage.getAnimations!=='function')return;
      for(const effect of stage.getAnimations({subtree:true}))effect.currentTime=ms;
    }
    seek.oninput=()=>{
      const seconds=Number(seek.value);
      let target=offsets.length-1;
      while(target>0&&offsets[target]>seconds)target--;
      index=target;elapsed=(seconds-offsets[index])*1000;last=0;
      ended=seconds>=total;
      repaint(false);
      if(!playing)stage.dataset.paused='true';
      // Styles must resolve before setting the time on CSS animations.
      void stage.offsetWidth;syncEffects(elapsed);
      countUp(elapsed);alignAudio();
      if(playing&&ended)stop();
      if(!playing)playBtn.textContent=ended?'Opnieuw':'Afspelen';
      progress.value=Math.min(1,elapsed/(project.scenes[index].seconds*1000));
    };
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
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.target.matches('input,select,textarea')) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); move(e.key === 'ArrowRight' ? 1 : -1); }
      if (e.code === 'Space' && e.target.tagName !== 'BUTTON') { e.preventDefault(); toggle(); }
    }
    root.addEventListener('keydown', key); repaint(true);
    return { close() { stop(); root.removeEventListener('keydown', key); if(audio){audio.removeAttribute('src');audio.load();} root.replaceChildren(); }, play: toggle };
  }
  return { render, mount };
}
