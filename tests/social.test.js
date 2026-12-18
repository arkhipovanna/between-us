// v2.1: мульти-демо → сеанс → реестр → режимы → analyze → социальная аналитика → номинации.
const test = require('node:test'), assert = require('node:assert');
const L = require('./load')('19');

async function session() {
  const S = new L.Session();
  for (const e of L.makeDemoUniverse()) S.addSource(e, await L.detectAndImport(e.files));
  return S;
}
test('мульти-демо: источники, участники, подсказки, объединение и отмена', async () => {
  const S = await session();
  assert.strictEqual(S.sources.length, 3);
  assert.strictEqual(S.sources.map(s => s.plat).join(), 'telegram,whatsapp,vk');
  assert.ok(S.sources.every(s => s.status === 'ok'));
  assert.strictEqual(S.convList().length, 5);
  const P = S.people;
  const by = n => P.list().find(p => p.name === n);
  P.setMe(by('Аня').pid);
  const sug = P.suggestions(S.personStats());
  const has = (a, b) => sug.some(s => [s.a, s.b].sort().join() === [a, b].sort().join());
  assert.ok(has(by('Аня').pid, by('Anya').pid), 'Аня ~ Anya');
  assert.ok(has(by('Лиза').pid, by('Liza Petrova').pid), 'Лиза ~ Liza Petrova');
  assert.ok(has(by('Аня').pid, by('Вы').pid), 'оба «я»');
  assert.ok(!has(by('Аня').pid, by('Лиза').pid));
  const n0 = P.list().length;
  P.merge(by('Лиза').pid, by('Liza Petrova').pid);
  assert.strictEqual(P.list().length, n0 - 1);
  P.undo();
  assert.strictEqual(P.list().length, n0);
  // повторная загрузка того же Telegram — без дублей
  const e = L.makeDemoUniverse()[0];
  const before = S.convList().reduce((a, c) => a + c.msgs.length, 0);
  S.addSource(e, await L.detectAndImport(e.files));
  assert.strictEqual(S.convList().reduce((a, c) => a + c.msgs.length, 0), before);
  S.removeSource(S.sources[3].id);
  assert.strictEqual(S.sources.length, 3);
});

test('объединённая история с Лизой (WA→TG), группа без лимита, вселенная, номинации', async () => {
  const S = await session();
  const P = S.people, by = n => P.list().find(p => p.name === n);
  P.setMe(by('Аня').pid);
  P.merge(by('Аня').pid, by('Anya').pid); P.merge(by('Аня').pid, by('Вы').pid);
  P.merge(by('Лиза').pid, by('Liza Petrova').pid);
  const liza = by('Лиза').pid, me = by('Аня').pid;
  const keys = L.convsWith(S, liza).map(c => c.key);
  assert.strictEqual(keys.length, 2);
  const parsed = await L.scopeMessages(S, { kind: 'unified', convKeys: keys }, { tz: 'export', dayStart: 0 });
  assert.strictEqual([...parsed.plats].sort().join(), 'telegram,whatsapp');
  const R = await L.analyze(parsed.msgs, parsed.names, { period: 'all', me, maxPeople: 6 });
  assert.strictEqual(R.people.length, 2);
  const soc = L.buildSocial(S, parsed, R, { scope: 'unified', rel: 'friendship' });
  assert.strictEqual(soc.platforms.list.length, 2);
  assert.ok(soc.platforms.transitions.some(t => t.from === 'whatsapp' && t.to === 'telegram'));
  const wa = soc.platforms.list.find(p => p.plat === 'whatsapp');
  assert.strictEqual(wa.reactShown, 'нет данных');
  assert.ok(soc.friend.support.total() > 0 && soc.friend.plans.propose.total() > 0 && soc.friend.memo.length > 0);
  assert.ok(soc.hist.activeDays > 100 && soc.hist.perYear.length >= 3);

  const g = S.convList().find(c => c.type === 'group');
  const gp = await L.scopeMessages(S, { kind: 'group', convKeys: [g.key] }, {});
  const GR = await L.analyze(gp.msgs, gp.names, { period: 'all', me, maxPeople: 6 });
  const gs = L.buildSocial(S, gp, GR, { scope: 'group', rel: 'squad' });
  assert.strictEqual(gs.group.people, 8, 'все 8 участников, без лимита 6');
  assert.ok(gs.inter.has.reply && gs.inter.has.react && gs.inter.has.ment);
  assert.ok(gs.inter.edges.length >= 10);
  const noms = L.nominations(gp, GR, gs);
  assert.ok(noms.length >= 20, 'номинаций: ' + noms.length);
  assert.ok(L.NOMS.length >= 40);

  const all = S.convList().map(c => c.key);
  const up = await L.scopeMessages(S, { kind: 'universe', convKeys: all }, {});
  const UR = await L.analyze(up.msgs, up.names, { period: 'all', me, maxPeople: 6 });
  const us = L.buildSocial(S, up, UR, { scope: 'universe' });
  assert.ok(us.uni.people >= 7);
  assert.strictEqual(us.uni.list[0].pid, by('Миша').pid);
  assert.ok(us.uni.list.find(p => p.pid === by('Дмитрий Орлов').pid).plats.has('vk'));
});

test('исключение людей: один, несколько, все; себя исключить нельзя', async () => {
  const S = await session();
  const P = S.people, by = n => P.list().find(p => p.name === n);
  P.setMe(by('Аня').pid);
  P.merge(by('Аня').pid, by('Anya').pid); P.merge(by('Аня').pid, by('Вы').pid);
  const me = by('Аня').pid, liza = by('Лиза').pid;
  const keys = S.convList().map(c => c.key);
  const all = await L.scopeMessages(S, { kind: 'universe', convKeys: keys }, { tz: 'export' });
  P.setOff(liza, true);
  assert.ok(P.isOff(liza));
  const one = await L.scopeMessages(S, { kind: 'universe', convKeys: keys }, { tz: 'export' });
  assert.ok(!one.msgs.some(m => m.sid === liza), 'нет сообщений Лизы');
  assert.ok(one.offMsgs > 0 && one.msgs.length < all.msgs.length);
  // личная переписка только с ней убрана целиком — вместе с моими сообщениями
  const lizaOnly = S.convList().filter(c => c.type !== 'group' && L.convOthers(S, c).every(p => p === liza)).map(c => c.key);
  assert.ok(lizaOnly.length && !one.msgs.some(m => lizaOnly.includes(m.cv)));
  P.setOff(P.list().map(p => p.pid), true);
  assert.ok(!P.isOff(me), 'себя исключить нельзя');
  const none = await L.scopeMessages(S, { kind: 'universe', convKeys: keys }, { tz: 'export' });
  assert.ok(none.msgs.every(m => m.sid === me || m.service));
  P.undo();
  assert.ok(P.isOff(liza) && P.list().some(p => !p.me && !p.off));
  P.setOff(P.list().map(p => p.pid), false);
  assert.ok(P.list().every(p => !p.off));
});
