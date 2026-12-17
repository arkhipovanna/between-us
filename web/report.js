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

  // Каждая карточка → квадрат 1080×1080: подбираем ширину, при которой карточка крупнее всего влезает.
  window.squares = function (print) {
    const S = 1080;
    let host = document.getElementById('sq');
    if (!host) { host = document.createElement('div'); host.id = 'sq'; document.body.append(host); }
    host.innerHTML = '';
    const bar = document.createElement('div'); bar.className = 'sqbar';
    if (window.exportPNG) bar.append(button('Скачать PNG-картинки (zip)', '', () => window.exportPNG()));
    bar.append(button('Сохранить PDF', window.exportPNG ? 'ghost' : '', () => window.print()));
    bar.append(button('← Назад к дашборду', 'ghost', window.unsquares));
    host.append(bar);
    document.querySelectorAll('.wrap .card').forEach(c => {
      const st = document.createElement('div'); st.className = 'stage';
      const cl = c.cloneNode(true); cl.classList.remove('wide'); st.append(cl); host.append(st);
    });
    document.body.classList.add('squares'); window.scrollTo(0, 0);
    host.querySelectorAll('.stage').forEach(st => {
      const cl = st.querySelector('.card'); let best = null; cl.style.transform = 'none';
      for (const w of [480, 540, 600, 680, 760, 860, 980]) {
        cl.style.width = w + 'px'; const h = cl.offsetHeight; const sc = Math.min(S / w, S / h);
        if (!best || sc > best.sc + 1e-3) best = { w, h, sc };
      }
      cl.style.width = best.w + 'px';
      const x = (S - best.w * best.sc) / 2, y = (S - best.h * best.sc) / 2;
      cl.style.transform = `translate(${x}px,${y}px) scale(${best.sc})`;
    });
    if (print) setTimeout(() => window.print(), 300);
    return host.querySelectorAll('.stage').length;
  };
  window.unsquares = function () {
    document.body.classList.remove('squares');
    const host = document.getElementById('sq'); if (host) host.innerHTML = '';
  };
})();
