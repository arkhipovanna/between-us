// Сквозная проверка в браузере: node tests/e2e.js  (нужен Playwright с Chromium)
// Открывает between-us.html, строит демо, проходит все вкладки, плеер и экспорт,
// проверяет, что нет ошибок, сетевых запросов и кадров, которые не помещаются.
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.log('Playwright не установлен — пропускаю.'); process.exit(0); }
const URL = 'file://' + path.resolve(__dirname, '..', 'between-us.html');

(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1320, height: 900 }, acceptDownloads: true })).newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  p.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) errs.push('сеть: ' + r.url()); });
  p.on('dialog', d => d.accept());
  await p.goto(URL);
  await p.click('#demo');
  await p.waitForSelector('#shell:not([hidden])', { timeout: 60000 });
  for (const t of await p.$$eval('#tabs button[data-tab]', x => x.map(b => b.dataset.tab))) {
    await p.click(`#tabs button[data-tab="${t}"]`); await p.waitForTimeout(150);
  }
  await p.click('#shPlay'); await p.waitForSelector('#player');
  for (const k of ['ArrowRight', 'ArrowRight', 'ArrowLeft', 'End', 'Home']) await p.keyboard.press(k);
  await p.keyboard.press('Escape');
  await p.click('#tabs button[data-tab="present"]');
  for (const x of ['json', 'csv', 'html']) {
    const [d] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.click(`#pExport [data-x="${x}"]`)]);
    if (!/^between-us-[\w.-]+$/.test(d.suggestedFilename())) errs.push('имя файла: ' + d.suggestedFilename());
  }
  for (const fmt of ['916', '11', '45', '169']) {
    const bad = await p.evaluate(fmt => {
      const host = document.createElement('div'); document.body.append(host);
      const out = deckSlides(state.M, { ...state.deck, fmt }).map(s => { const d = document.createElement('div'); host.append(d); const o = overflowOf(mountFrame(d, s.html, 300)); return o.length ? s.key : null; }).filter(Boolean);
      host.remove(); return out;
    }, fmt);
    if (bad.length) errs.push(`${fmt}: не помещаются ${bad.join(', ')}`);
  }
  await b.close();
  if (errs.length) { console.error('ОШИБКИ:\n' + errs.join('\n')); process.exit(1); }
  console.log('e2e: всё в порядке');
})();
