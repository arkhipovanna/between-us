// Общий код отчёта: подсказки при наведении и квадратные карточки.
// Вшивается и в страницу-приложение, и в сохранённый дашборд (.html).
(function () {
  'use strict';
  const tip = document.getElementById('tip');
  function show(e) {
    const t = e.target.closest ? e.target.closest('[data-tip]') : null;
    if (!t) { tip.style.opacity = 0; return; }
    tip.textContent = t.dataset.tip; tip.style.opacity = 1;
    const r = tip.getBoundingClientRect(); let x = e.clientX + 14, y = e.clientY + 14;
    if (x + r.width > innerWidth - 8) x = e.clientX - r.width - 14;
    if (y + r.height > innerHeight - 8) y = e.clientY - r.height - 14;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }
  document.addEventListener('mousemove', show);
  document.addEventListener('click', show);
  document.addEventListener('scroll', () => { tip.style.opacity = 0; }, { passive: true });

  function button(text, cls, onclick) {
    const b = document.createElement('button');
    b.className = 'btn' + (cls ? ' ' + cls : ''); b.textContent = text; b.onclick = onclick; return b;
  }

  // Каждая карточка → квадрат. Карточка верстается в натуральную величину (без transform внутри),
  // квадрат подгоняется под неё, а уже готовый квадрат масштабируется под ширину окна или страницы PDF.
  function fit(st) {
    const cl = st.querySelector('.card'); let best = null;
    st.style.transform = 'none'; st.style.width = st.style.height = '4000px';
    for (const w of [480, 540, 600, 680, 760, 860, 980]) {
      cl.style.width = w + 'px';
      const r = cl.getBoundingClientRect();
      const ww = Math.ceil(Math.max(r.width, cl.scrollWidth)), h = Math.ceil(Math.max(r.height, cl.scrollHeight));
      const D = Math.max(ww, h);
      if (!best || D < best.D) best = { w, ww, h, D };
    }
    cl.style.width = best.w + 'px';
    cl.style.left = Math.round((best.D - best.ww) / 2) + 'px';
    cl.style.top = Math.round((best.D - best.h) / 2) + 'px';
    st.style.width = st.style.height = best.D + 'px';
    st.dataset.d = best.D;
  }
  function rescale(size) {
    document.querySelectorAll('#sq .sqw').forEach(wr => {
      const st = wr.firstElementChild, s = size || wr.clientWidth;
      st.style.transform = `scale(${s / +st.dataset.d})`;
    });
  }
  window.squares = function (print) {
    let host = document.getElementById('sq');
    if (!host) { host = document.createElement('div'); host.id = 'sq'; document.body.append(host); }
    host.innerHTML = '';
    const bar = document.createElement('div'); bar.className = 'sqbar';
    if (window.exportPNG) bar.append(button('Скачать PNG-картинки (zip)', '', () => window.exportPNG()));
    bar.append(button('Сохранить PDF', window.exportPNG ? 'ghost' : '', () => window.print()));
    bar.append(button('← Назад к дашборду', 'ghost', window.unsquares));
    host.append(bar);
    document.querySelectorAll('.wrap .card').forEach(c => {
      const wr = document.createElement('div'); wr.className = 'sqw';
      const st = document.createElement('div'); st.className = 'stage';
      const cl = c.cloneNode(true); cl.classList.remove('wide'); cl.removeAttribute('style');
      st.append(cl); wr.append(st); host.append(wr);
    });
    document.body.classList.add('squares'); window.scrollTo(0, 0);
    host.querySelectorAll('.stage').forEach(fit);
    rescale();
    if (print) setTimeout(() => window.print(), 300);
    return host.querySelectorAll('.stage').length;
  };
  addEventListener('resize', () => { if (document.body.classList.contains('squares')) rescale(); });
  addEventListener('beforeprint', () => { if (document.body.classList.contains('squares')) rescale(1080); });
  addEventListener('afterprint', () => { if (document.body.classList.contains('squares')) rescale(); });
  window.unsquares = function () {
    document.body.classList.remove('squares');
    const host = document.getElementById('sq'); if (host) host.innerHTML = '';
  };
})();
