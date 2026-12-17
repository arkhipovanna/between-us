// ═══════════════════════════ Presentation & Animation ═══════════════════════════
// Stories-плеер: полный экран, стрелки, свайпы, пробел, автопоказ с прогрессом, миниатюры, переход к слайду.

const motionOK = () => !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) && !document.body.classList.contains('nomotion');

// Вставляет кадр в контейнер и масштабирует под ширину/высоту (вписывает целиком).
function mountFrame(host, html, maxW, maxH) {
  host.innerHTML = html;
  const fr = host.firstElementChild;
  const w = fr.offsetWidth || parseFloat(fr.style.width), h = fr.offsetHeight || parseFloat(fr.style.height);
  const k = Math.min(maxW / w, maxH ? maxH / h : Infinity);
  host.style.width = (w * k) + 'px'; host.style.height = (h * k) + 'px';
  fr.style.transform = `scale(${k})`; fr.style.transformOrigin = '0 0';
  fitFrame(fr);
  return fr;
}
// Счётчики «набегают» до финального значения.
function countUp(fr) {
  if (!motionOK()) return;
  for (const el of fr.querySelectorAll('[data-count]')) {
    const target = +el.dataset.count, isF = el.dataset.f === '1', final = el.textContent;
    if (!(target > 3)) continue;
    const t0 = performance.now(), dur = 1100;
    const step = now => {
      const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = p >= 1 ? final : (isF ? f1(target * e) : fmt(Math.round(target * e)));
      if (p < 1 && el.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}

const Player = {
  open(M, slides, start = 0, opts = {}) {
    this.M = M; this.slides = slides; this.i = Math.max(0, Math.min(start, slides.length - 1));
    this.dur = opts.duration || 6; this.playing = !!opts.autoplay; this.onFormat = opts.onFormat;
    const el = document.createElement('div');
    el.id = 'player'; el.className = 'player'; el.tabIndex = -1;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Презентация');
    el.innerHTML = `<div class="pl-prog">${slides.map(() => '<i><b></b></i>').join('')}</div>
<div class="pl-stage" aria-live="polite"><div class="pl-host"></div></div>
<button class="pl-nav pl-prev" aria-label="Назад">‹</button><button class="pl-nav pl-next" aria-label="Вперёд">›</button>
<div class="pl-bar">
  <button data-act="prev" title="Назад (←)">←</button>
  <button data-act="play" title="Пауза / автопоказ (пробел)" class="pl-play">▶</button>
  <button data-act="next" title="Вперёд (→)">→</button>
  <span class="pl-num"><input type="number" min="1" max="${slides.length}" aria-label="Номер слайда"> / ${slides.length}</span>
  <label title="Длительность слайда при автопоказе">⏱ <select data-act="dur">${[3, 5, 6, 8, 12, 20].map(s => `<option value="${s}"${s === this.dur ? ' selected' : ''}>${s} с</option>`).join('')}</select></label>
  ${opts.formats ? `<label title="Формат">▭ <select data-act="fmt">${Object.entries(FORMATS).map(([k, f]) => `<option value="${k}"${k === opts.fmt ? ' selected' : ''}>${f.name}</option>`).join('')}</select></label>` : ''}
  <button data-act="motion" title="Анимации" aria-pressed="${!document.body.classList.contains('nomotion')}">✦</button>
  <button data-act="thumbs" title="Все слайды (T)">▦</button>
  <button data-act="fs" title="Полный экран (F)">⛶</button>
  <button data-act="close" title="Закрыть (Esc)">✕</button>
</div>
<div class="pl-thumbs" hidden></div>`;
    document.body.append(el); document.body.classList.add('playing');
    this.el = el; this.host = el.querySelector('.pl-host');
    this.bind(); this.show(this.i, 0); el.focus();
    this.resizeH = () => this.show(this.i, 0, true); window.addEventListener('resize', this.resizeH);
    if (this.playing) this.play(true);
  },
  close() {
    if (!this.el) return;
    this.stopTimer(); window.removeEventListener('resize', this.resizeH); document.removeEventListener('keydown', this.keyH);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    this.el.remove(); this.el = null; document.body.classList.remove('playing');
  },
  show(i, dir = 1, quiet) {
    this.i = (i + this.slides.length) % this.slides.length;
    const st = this.el.querySelector('.pl-stage');
    const W = st.clientWidth - 16, H = st.clientHeight - 16;
    const fr = mountFrame(this.host, this.slides[this.i].html, W, H);
    if (!quiet && motionOK()) {
      this.host.classList.remove('in-l', 'in-r'); void this.host.offsetWidth;
      this.host.classList.add(dir < 0 ? 'in-l' : 'in-r');
      fr.classList.add('play'); countUp(fr);
    }
    this.el.querySelector('.pl-num input').value = this.i + 1;
    [...this.el.querySelectorAll('.pl-prog i')].forEach((x, k) => { x.className = k < this.i ? 'done' : k === this.i ? 'cur' : ''; x.firstChild.style.width = k < this.i ? '100%' : '0'; });
    if (this.playing && !quiet) this.startTimer();
  },
  next() { if (this.i < this.slides.length - 1) this.show(this.i + 1, 1); else { this.pause(); } },
  prev() { this.show(this.i - 1, -1); },
  play(start) { this.playing = true; this.el.querySelector('.pl-play').textContent = '❚❚'; if (start !== false) this.startTimer(); },
  pause() { this.playing = false; this.stopTimer(); this.el.querySelector('.pl-play').textContent = '▶'; },
  startTimer() {
    this.stopTimer();
    const bar = this.el.querySelectorAll('.pl-prog i')[this.i].firstChild, t0 = performance.now(), dur = this.dur * 1000;
    this.held = 0;
    const tick = now => {
      if (!this.el) return;
      const p = Math.min(1, (now - t0 - this.held) / dur);
      bar.style.width = (p * 100) + '%';
      if (p >= 1) { this.next(); return; }
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  },
  stopTimer() { cancelAnimationFrame(this.raf); },
  thumbs(show) {
    const t = this.el.querySelector('.pl-thumbs');
    if (show == null) show = t.hidden;
    t.hidden = !show;
    if (show) {
      this.pause();
      t.innerHTML = this.slides.map((s, k) => `<button class="pl-th${k === this.i ? ' cur' : ''}" data-k="${k}" aria-label="Слайд ${k + 1}"><span class="pl-thh"></span><em>${k + 1}. ${esc(s.title)}</em></button>`).join('');
      t.querySelectorAll('.pl-th').forEach((b, k) => mountFrame(b.querySelector('.pl-thh'), this.slides[k].html, 180, 200));
      const cur = t.querySelector('.cur'); if (cur) cur.scrollIntoView({ block: 'center' });
    }
  },
  bind() {
    const el = this.el;
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-act],.pl-th,.pl-nav'); if (!b) return;
      if (b.classList.contains('pl-th')) { this.thumbs(false); this.show(+b.dataset.k, 1); return; }
      if (b.classList.contains('pl-prev')) return this.prev();
      if (b.classList.contains('pl-next')) return this.next();
      const a = b.dataset.act;
      if (a === 'prev') this.prev(); else if (a === 'next') this.next();
      else if (a === 'play') this.playing ? this.pause() : this.play();
      else if (a === 'thumbs') this.thumbs();
      else if (a === 'close') this.close();
      else if (a === 'fs') this.fullscreen();
      else if (a === 'motion') { document.body.classList.toggle('nomotion'); b.setAttribute('aria-pressed', String(!document.body.classList.contains('nomotion'))); saveSettings(); }
    });
    el.addEventListener('change', e => {
      const a = e.target.dataset.act;
      if (a === 'dur') { this.dur = +e.target.value; if (this.playing) this.startTimer(); }
      if (a === 'fmt' && this.onFormat) { const i = this.i, slides = this.onFormat(e.target.value); if (slides) { this.slides = slides; this.show(i, 0); } }
      if (e.target.type === 'number') this.show(Math.max(1, Math.min(this.slides.length, +e.target.value || 1)) - 1, 1);
    });
    this.keyH = e => {
      if (!this.el || e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      const k = e.key;
      if (k === 'ArrowRight' || k === 'PageDown') { e.preventDefault(); this.next(); }
      else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); this.prev(); }
      else if (k === ' ') { e.preventDefault(); this.playing ? this.pause() : this.play(); }
      else if (k === 'Home') this.show(0, -1);
      else if (k === 'End') this.show(this.slides.length - 1, 1);
      else if (k === 'Escape') { if (!this.el.querySelector('.pl-thumbs').hidden) this.thumbs(false); else if (!document.fullscreenElement) this.close(); }
      else if (k === 'f' || k === 'F' || k === 'а' || k === 'А') this.fullscreen();
      else if (k === 't' || k === 'T' || k === 'е' || k === 'Е') this.thumbs();
    };
    document.addEventListener('keydown', this.keyH);
    // свайпы и касания; удержание — пауза, как в сторис
    const stage = el.querySelector('.pl-stage'); let sx = 0, sy = 0, st = 0, holdT = 0;
    stage.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; st = performance.now(); holdT = st; });
    stage.addEventListener('pointerup', e => {
      const dx = e.clientX - sx, dy = e.clientY - sy, dt = performance.now() - st;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) { dx < 0 ? this.next() : this.prev(); return; }
      if (dy > 120 && Math.abs(dy) > Math.abs(dx)) { this.close(); return; }
      if (dt > 350) { if (this.playing) this.held += dt; return; }
      const r = stage.getBoundingClientRect();
      (e.clientX - r.left) < r.width * 0.3 ? this.prev() : this.next();
    });
    // автоскрытие элементов управления
    let idle;
    const wake = () => { el.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => el && el.classList.add('idle'), 2600); };
    el.addEventListener('pointermove', wake); el.addEventListener('keydown', wake); wake();
  },
  fullscreen() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else if (this.el.requestFullscreen) this.el.requestFullscreen().catch(() => {});
    else if (this.el.webkitRequestFullscreen) this.el.webkitRequestFullscreen();
  },
};

// Мини-плеер для экспортированной HTML-презентации (вставляется в файл как текст функции).
function standalonePlayer() {
  var frames = [].slice.call(document.querySelectorAll('.fr')), i = 0, playing = false, timer = null, dur = 6000;
  var prog = document.getElementById('prog'), num = document.getElementById('num');
  prog.innerHTML = frames.map(function () { return '<i></i>'; }).join('');
  function fit() {
    frames.forEach(function (f) {
      var w = f.offsetWidth, h = f.offsetHeight, k = Math.min((innerWidth - 16) / w, (innerHeight - 70) / h);
      f.style.transform = 'translate(-50%,-50%) scale(' + k + ')';
    });
  }
  function show(n) {
    i = Math.max(0, Math.min(frames.length - 1, n));
    frames.forEach(function (f, k) { f.style.display = k === i ? '' : 'none'; f.classList.remove('play'); });
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduce) { void frames[i].offsetWidth; frames[i].classList.add('play'); }
    [].forEach.call(prog.children, function (b, k) { b.className = k <= i ? 'on' : ''; });
    num.textContent = (i + 1) + ' / ' + frames.length;
    if (playing) { clearTimeout(timer); timer = setTimeout(function () { if (i < frames.length - 1) show(i + 1); else toggle(); }, dur); }
  }
  function toggle() { playing = !playing; document.getElementById('pp').textContent = playing ? '❚❚' : '▶'; show(i); }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight' || e.key === 'PageDown') show(i + 1);
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') show(i - 1);
    else if (e.key === ' ') { e.preventDefault(); toggle(); }
    else if (e.key === 'Home') show(0); else if (e.key === 'End') show(frames.length - 1);
    else if (e.key === 'f') document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
  });
  var sx = 0;
  document.addEventListener('pointerdown', function (e) { sx = e.clientX; });
  document.addEventListener('pointerup', function (e) {
    if (e.target.closest('button')) return;
    var dx = e.clientX - sx;
    if (Math.abs(dx) > 50) show(dx < 0 ? i + 1 : i - 1); else show(e.clientX < innerWidth * 0.3 ? i - 1 : i + 1);
  });
  document.getElementById('pp').onclick = toggle;
  document.getElementById('fs').onclick = function () { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); };
  addEventListener('resize', fit); fit(); show(0);
}
