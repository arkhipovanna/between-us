// Сквозная проверка в браузере: node tests/e2e.js  (нужен Playwright с Chromium)
// Открывает between-us.html: демо-пара, демо-«вселенная» (Telegram + WhatsApp + ВКонтакте) во всех режимах,
// загрузка файлов через окно выбора (WhatsApp, ВКонтакте, Instagram, CSV, ZIP). Проверяет отсутствие ошибок,
// сетевых запросов и кадров, которые не помещаются, во всех четырёх форматах.
const path = require('path'), fs = require('fs'), zlib = require('zlib');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.log('Playwright не установлен — пропускаю.'); process.exit(0); }
const URL = 'file://' + path.resolve(__dirname, '..', 'between-us.html');
const FX = n => path.join(__dirname, 'fixtures', n);

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1320, height: 900 }, acceptDownloads: true });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  ctx.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) errs.push('сеть: ' + r.url()); });
  p.on('dialog', d => d.accept());
  const tabs = async label => {
    for (const t of await p.$$eval('#tabs button[data-tab]', x => x.map(b => b.dataset.tab))) { await p.evaluate(t => showTab(t), t); await p.waitForTimeout(120); }
    console.log(`  ${label}: вкладок ${await p.$$eval('#tabs button[data-tab]', x => x.length)}`);
  };
  // все доступные кадры (не только колода) во всех форматах
  const overflow = async label => {
    for (const fmt of ['916', '11', '45', '169']) {
      const bad = await p.evaluate(fmt => {
        const host = document.createElement('div'); document.body.append(host);
        const items = availableItems(state.M, true).map(it => ({ ...it, uid: it.key }));
        const out = deckSlides(state.M, { ...state.deck, fmt, items }).map(s => { const d = document.createElement('div'); host.append(d); const o = overflowOf(mountFrame(d, s.html, 300)); return o.length ? s.key : null; }).filter(Boolean);
        host.remove(); return out;
      }, fmt);
      if (bad.length) errs.push(`${label} ${fmt}: не помещаются ${bad.join(', ')}`);
    }
    console.log(`  ${label}: кадров ${await p.evaluate(() => availableItems(state.M, false).length)}`);
  };
  const back = async () => { await p.click('#shBack'); await p.waitForSelector('#landing:not([hidden])'); };
  const built = () => p.waitForSelector('#shell:not([hidden])', { timeout: 90000 });
  const rebuild = async () => { await p.evaluate(() => { document.getElementById('shell').hidden = true; }); await p.click('#build'); await built(); };

  await p.goto(URL);
  // 1. демо-пара (как в 2.0)
  await p.click('#demo'); await built();
  await tabs('пара'); await overflow('пара');
  await p.click('#shPlay'); await p.waitForSelector('#player');
  for (const k of ['ArrowRight', 'ArrowRight', 'ArrowLeft', 'End', 'Home']) await p.keyboard.press(k);
  await p.keyboard.press('Escape');
  await p.click('#tabs button[data-tab="present"]');
  for (const x of ['json', 'csv', 'html']) {
    const [d] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.click(`#pExport [data-x="${x}"]`)]);
    if (!/^between-us-[\w.-]+$/.test(d.suggestedFilename())) errs.push('имя файла: ' + d.suggestedFilename());
  }
  // безопасная публикация: в JSON нет имён
  await p.check('#pExport [data-e="pub"]');
  for (const x of ['json', 's-social']) {
    const [d] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.click(`#pExport [data-x="${x}"]`)]);
    const txt = fs.readFileSync(await d.path(), 'utf8');
    if (/Аня|Миша|аня|миша/.test(txt)) errs.push(`безопасный ${x}: в файле остались имена`);
  }
  // смена типа отношений без пересчёта
  await p.selectOption('#shRel', 'friendship'); await p.waitForTimeout(200);
  if (await p.evaluate(() => availableItems(state.M, false).some(it => FRAME_BY_ID[it.id].ch === 'love'))) errs.push('после смены на «Дружбу» остались кадры о любви');

  // 2. демо-вселенная: объединённая история с Лизой (WhatsApp → Telegram)
  await back();
  await p.click('#demoUni'); await p.waitForSelector('#peoplePanel:not([hidden])');
  await rebuild();
  await tabs('дружба WA+TG'); await overflow('дружба WA+TG');
  // групповой чат
  await back();
  await p.check('input[name="scope"][value="group"]');
  await p.selectOption('#scRel', 'squad');
  await rebuild();
  await tabs('компания'); await overflow('компания');
  await p.click('#tabs button[data-tab="squad"]');
  await p.click('[data-gx="in"]'); await p.selectOption('[data-gx="kind"]', 'react');
  await p.click('#tabs button[data-tab="present"]');
  const [g] = await Promise.all([p.waitForEvent('download'), p.click('#pExport [data-x="s-galaxy"]')]);
  if (!/\.svg$/.test(g.suggestedFilename())) errs.push('галактика: ' + g.suggestedFilename());
  // вселенная
  await back();
  await p.check('input[name="scope"][value="universe"]');
  await p.selectOption('#scRel', 'universal');
  await rebuild();
  await tabs('вселенная'); await overflow('вселенная');
  await p.click('#tabs button[data-tab="universe"]');
  await p.evaluate(() => { window.__m = state.M; });
  await p.click('#v-universe [data-open]'); await p.waitForFunction(() => state.M !== window.__m && !document.getElementById('shell').hidden, null, { timeout: 60000 });
  console.log('  открыт Wrapped из вселенной:', await p.evaluate(() => Imp.scope.kind + ' · ' + state.M.title));
  // исключение людей на шаге 3: снять одного → его нет в анализе; галочка «все» снята → понятная ошибка; поставлена — все вернулись
  await back();
  await p.check('input[name="scope"][value="universe"]'); await p.selectOption('#scRel', 'universal');
  const offPid = await p.$eval('#peoplePanel input[data-p="on"]:not([disabled])', e => e.dataset.id);
  await p.uncheck(`#peoplePanel input[data-p="on"][data-id="${offPid}"]`);
  await rebuild();
  if (await p.evaluate(pid => state.parsed.msgs.some(m => m.sid === pid), offPid)) errs.push('исключённый человек попал в анализ');
  await back();
  await p.check('#peoplePanel [data-p="chkAll"]'); await p.uncheck('#peoplePanel [data-p="chkAll"]');
  await p.click('#build'); await p.waitForTimeout(400);
  if (!(await p.$eval('#landing', e => !e.hidden))) errs.push('сборка без собеседников не остановлена');
  await p.check('#peoplePanel [data-p="chkAll"]');
  if (await p.evaluate(() => Imp.S.people.list().some(x => x.off))) errs.push('галочка «все» не вернула людей');
  console.log('  исключение людей: ок');

  // 3. загрузка своих файлов: WhatsApp TXT, ВКонтакте HTML, Instagram JSON, ZIP и CSV с сопоставлением
  const p2 = await ctx.newPage();
  p2.on('pageerror', e => errs.push('p2 pageerror: ' + e.message));
  p2.on('console', m => { if (m.type() === 'error') errs.push('p2 console: ' + m.text()); });
  p2.on('dialog', d => d.accept());
  await p2.goto(URL);
  const zip = path.join(require('os').tmpdir(), 'bu-wa.zip');
  fs.writeFileSync(zip, makeZip([['WhatsApp Chat with Mike.txt', fs.readFileSync(FX('wa_ios_en.txt'))]]));
  await p2.setInputFiles('#file', [FX('wa_android_ru.txt'), FX('vk.html'), FX('meta.json'), zip]);
  await p2.waitForFunction(() => Imp.S.sources.length === 4, null, { timeout: 30000 });
  await p2.setInputFiles('#file', [FX('sample.csv')]);
  await p2.waitForSelector('#mapping:not([hidden])');
  await p2.click('#mapping [data-a="ok"]');
  await p2.waitForFunction(() => Imp.S.sources.length === 5);
  const st = await p2.evaluate(() => Imp.S.sources.map(s => `${s.plat}:${s.status}:${s.msgs}`).join(' '));
  console.log('  источники:', st);
  if (/error/.test(st)) errs.push('источник с ошибкой: ' + st);
  await p2.selectOption('#scRel', 'friendship');
  await p2.click('#build'); await p2.waitForSelector('#shell:not([hidden])', { timeout: 60000 });
  // очистка: в браузере ничего не остаётся
  await p2.click('#shBack'); await p2.click('#setup .clearAll'); await p2.waitForTimeout(800);
  const left = await p2.evaluate(() => [Imp.S.sources.length, Object.keys(localStorage).join(), typeof indexedDB !== 'undefined' && indexedDB.databases ? 0 : 0]);
  if (left[0] || left[1]) errs.push('после очистки остались данные: ' + left);

  await b.close();
  if (errs.length) { console.error('ОШИБКИ:\n' + [...new Set(errs)].join('\n')); process.exit(1); }
  console.log('e2e: всё в порядке');
})();

function makeZip(items) {
  const parts = [], cd = []; let off = 0;
  for (const [name, data] of items) {
    const nb = Buffer.from(name, 'utf8'), comp = zlib.deflateRawSync(data);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x800, 6); h.writeUInt16LE(8, 8); h.writeUInt32LE(comp.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(nb.length, 26);
    parts.push(h, nb, comp);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x800, 8); c.writeUInt16LE(8, 10); c.writeUInt32LE(comp.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(nb.length, 28); c.writeUInt32LE(off, 42);
    cd.push(c, nb); off += h.length + nb.length + comp.length;
  }
  const cdb = Buffer.concat(cd), e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(items.length, 8); e.writeUInt16LE(items.length, 10); e.writeUInt32LE(cdb.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cdb, e]);
}
