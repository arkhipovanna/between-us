// Тесты ядра: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('./load.js')('21');

const chat = (messages, extra = {}) => ({ name: 'Тест', type: 'personal_chat', id: 1, messages, ...extra });
let id = 0;
const msg = (from, text, date = '2026-03-01T12:00:00', extra = {}) => ({ id: ++id, type: 'message', date, from, from_id: 'user' + from, text, ...extra });
async function run(c, opt = {}) {
  const { msgs, names } = await L.parseMessages(c, { dayStart: 5, ...opt });
  return L.analyze(msgs, names, { period: 'all', ...opt });
}

test('признания: объект, отрицания, неоднозначные, английский', () => {
  const cases = {
    'я тебя люблю': 'love', 'Люблю тебя!': 'love', 'люблю тебя очень': 'love', 'обожаю тебя': 'love',
    'Я не люблю это': 'negated', 'я тебя не люблю': 'negated', 'Люблю пиццу': 'other', 'люблю гулять по вечерам': 'other',
    'люблю ли я тебя': 'ambiguous', 'кажется, я тебя люблю': 'ambiguous', 'ты меня любишь?': null, 'i love you': 'love', "i don't love you": 'negated', 'I love pizza': null,
  };
  for (const [t, k] of Object.entries(cases)) assert.equal(L.classifyLove(t).kind, k, t);
});

test('стеммер сводит формы к одной основе', () => {
  const s = ['котик', 'котика', 'котику', 'котиком'].map(L.stem);
  assert.equal(new Set(s).size, 1);
});

test('демо: анализ, модель и все кадры строятся без ошибок', async () => {
  const c = L.makeDemoChat({ seed: 3 });
  const R = await run(c);
  assert.ok(R.total > 1000);
  assert.equal(R.people.length, 2);
  assert.ok(R.totalFwd > 0, 'репосты посчитаны отдельно');
  const M = L.buildModel(R, { lemma: true, metrics: L.METRIC_EXAMPLES });
  const items = L.availableItems(M, true);
  assert.ok(items.length >= 40 && items.length <= 70, `кадров: ${items.length}`);
  for (const fmt of Object.keys(L.FORMATS)) for (const it of items) {
    const html = L.renderFrame(M, it, { fmt, pal: 'swiss', i: 0, n: items.length });
    assert.ok(!/Не удалось/.test(html), `${fmt} ${it.key}`);
  }
  const j = JSON.stringify(L.modelJSON(M));
  assert.ok(!/«[^»]{40,}»/.test(j), 'в JSON нет длинных цитат');
});

test('групповой чат из 3+ участников', async () => {
  const people = ['Аня', 'Боря', 'Вика', 'Гоша'];
  const ms = [];
  for (let d = 1; d <= 20; d++) people.forEach((p, i) => ms.push(msg(p, `привет как дела ${i}`, `2026-03-${String(d).padStart(2, '0')}T1${i}:00:00`)));
  const R = await run(chat(ms, { type: 'private_group' }));
  assert.equal(R.people.length, 4);
  assert.ok(R.group);
});

test('пустой чат и чат без медиа', async () => {
  assert.equal(L.listChats({ messages: [] }).length, 0);
  const R = await run(chat([msg('А', 'привет'), msg('Б', 'привет!', '2026-03-01T12:01:00')]));
  assert.equal(R.total, 2);
  const M = L.buildModel(R, {});
  assert.ok(L.availableItems(M).length > 5);
});

test('будущие даты не считаются тишиной', async () => {
  const R = await run(chat([msg('А', 'привет', '2026-01-01T12:00:00'), msg('Б', 'привет', '2026-01-02T12:00:00')]), { period: 'custom', from: '2026-01-01', to: '2099-12-31' });
  assert.ok(R.daysTotal < 4000, `дней: ${R.daysTotal}`);
});

test('часовой пояс: date_unixtime пересчитывается', async () => {
  const unix = Date.UTC(2026, 2, 1, 23, 30) / 1000; // 23:30 UTC = 02:30 МСК следующего дня
  const c = chat([msg('А', 'ночь', '2026-03-01T23:30:00', { date_unixtime: String(unix) })]);
  const a = await L.parseMessages(c, { dayStart: 0, tz: 'export' });
  const b = await L.parseMessages(c, { dayStart: 0, tz: 'Europe/Moscow' });
  assert.equal(b.msgs[0].day - a.msgs[0].day, 1, 'в Москве это уже следующий день');
});

test('ничья при разнице до 2%', () => {
  assert.ok(L.leaderOf({ a: 100, b: 99 }).tie);
  assert.equal(L.leaderOf({ a: 100, b: 80 }).sid, 'a');
});

test('палитры: контраст текста не ниже 4.5', () => {
  for (const [k, p] of Object.entries(L.PALETTES)) {
    assert.ok(L.contrast(p.fg, p.bg) >= 4.5, k);
    assert.ok(L.contrast(p.mut, p.bg) >= 4.5, k + ' mut');
  }
  assert.ok(Object.keys(L.PALETTES).length >= 15);
});

test('викторина детерминирована и без чувствительных цитат', async () => {
  const c = L.makeDemoChat({ seed: 5 });
  const ms = c.messages;
  ms.push(msg(ms[0].from, 'мой пароль qwerty123 никому', ms[ms.length - 1].date));
  const R = await run(c);
  const o = { mode: 'mixed', level: 'normal', count: 15, seed: 42 };
  const a = L.generateQuiz(R, o), b = L.generateQuiz(R, o);
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  assert.ok(!JSON.stringify(a).includes('qwerty'));
  for (const q of a) assert.ok(q.answer >= 0 && q.answer < q.options.length);
});

test('свои метрики: валидация и подсчёт', async () => {
  const R = await run(chat([msg('А', 'пицца пицца'), msg('Б', 'суши', '2026-03-01T12:01:00')]));
  const d = L.validateMetricDef({ name: 'Пицца', terms: ['пицца'] });
  assert.ok(d);
  const r = L.computeMetric(R, d);
  assert.ok(r);
});

test('«Не учитывать слова» убирает все формы слова', async () => {
  const ms = [];
  for (let i = 0; i < 6; i++) ms.push(msg('Аня', 'Раиль посмотри керамику', `2026-03-0${1 + (i % 5)}T12:00:00`), msg('Миша', 'раиля позовём посмотрим керамика', `2026-03-0${1 + (i % 5)}T13:00:00`));
  const R = await run(chat(ms), { ignore: ['раиль', 'посмотрим'] });
  const words = R.allWords ? R.allWords : [...Object.values(R.wordsBy)].flatMap(c => c.most().map(x => x[0]));
  const all = words.map(x => Array.isArray(x) ? x[0] : x);
  for (const w of ['раиль', 'раиля', 'посмотри', 'посмотрим']) assert.ok(!all.includes(w), w);
  assert.ok(all.some(w => w.startsWith('керамик')));
});
