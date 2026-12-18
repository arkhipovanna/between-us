// «Этот год против прошлого»: выбранный год против предыдущего по всем сообщениям охвата.
const test = require('node:test'), assert = require('node:assert');
const L = require('./load')('19');

test('год к году: пара из демо, честные дни покрытия, слова и люди', async () => {
  const S = new L.Session();
  for (const e of L.makeDemoUniverse()) S.addSource(e, await L.detectAndImport(e.files));
  const by = n => S.people.list().find(p => p.name === n);
  const me = by('Аня').pid;
  S.people.setMe(me);
  const conv = L.convsWith(S, by('Миша').pid)[0];
  const parsed = await L.scopeMessages(S, { kind: 'single', convKeys: [conv.key] }, {});
  const R = await L.analyze(parsed.msgs, parsed.names, { period: '2026', me, maxPeople: 6 });
  const Y = L.yoyCompare(parsed, R, { period: '2026', me });
  assert.ok(Y, 'сравнение посчитано');
  assert.strictEqual(Y.Y, 2026); assert.strictEqual(Y.P, 2025);
  // переписка в демо идёт со 2 января 2025 по 30 ноября 2026: считаются только дни внутри экспорта
  assert.strictEqual(Y.prev.days, 364);
  assert.strictEqual(Y.cur.days, 334);
  assert.ok(Y.rows.length >= 4 && Y.rows[0].k === 'perday');
  assert.ok(Y.people.length === 2);
  assert.ok(Y.rows.every(r => r.change == null || Number.isFinite(r.change)));
  // слова — без служебных
  assert.ok(Y.newWords.every(([w]) => !L.STOPWORDS.has(w)));
  // если прошлого года нет в экспорте — честно не сравниваем
  assert.strictEqual(L.yoyCompare(parsed, R, { period: '2025', me }), null);
  // без выбранного года — последний год экспорта против предыдущего
  assert.strictEqual(L.yoyCompare(parsed, R, { period: 'all', me }).Y, 2026);
});
