// ═══════════════════════════ Викторина v2.1: компании, семьи, вселенная ═══════════════════════════
// Режимы по составу игроков: пара, друзья, компания, семья, для себя. До 8 игроков по очереди.
// Новые вопросы — по социальной аналитике (мессенджеры, компания, номинации, прозвища, вселенная).

const QUIZ_AUDIENCE = { pair: 'Для пары', friends: 'Для друзей', company: 'Для компании', family: 'Для семьи', solo: 'Для себя' };
QUIZ_MODES.social = 'Компания, мессенджеры, номинации';
const QUIZ_AUDIENCE_MODE = { pair: 'mixed', friends: 'mixed', company: 'social', family: 'mixed', solo: 'mixed' };

function socialQuestions(M, r, level) {
  const out = [], soc = M.soc; if (!soc) return out;
  const nm = s => (M.allNames && M.allNames[s]) || M.names[s] || s;
  const g = soc.group.list.filter(p => p.sid !== 'unknown');
  const people = g.map(p => nm(p.sid));
  const ask = (q, ans, pool, explain) => { if (ans == null || pool.filter(x => x !== ans).length < 1) return; out.push({ type: 'choice', q, ...choiceOptions(r, ans, pool, level), explain }); };
  if (g.length >= 3) {
    const by = f => { const L = leaders(g, f); return L.who.length === 1 ? L.who[0] : null; };
    let p = by(x => x.starts); if (p) ask('Кто чаще всех начинает разговор после паузы?', nm(p.sid), people, `${nm(p.sid)} — ${fmt(p.starts)} разговоров.`);
    p = by(x => x.night); if (p && p.night >= 3) ask('Кто чаще всех пишет ночью (00–05)?', nm(p.sid), people, `${nm(p.sid)} — ${fmt(p.night)} ночных сообщений.`);
    p = by(x => x.media); if (p && p.media >= 3) ask('Кто отправил больше всего фото и видео?', nm(p.sid), people, `${nm(p.sid)} — ${fmt(p.media)}.`);
    p = by(x => x.laugh); if (p && p.laugh >= 3) ask('Кто чаще всех смеётся в чате?', nm(p.sid), people, `${nm(p.sid)} — ${fmt(p.laugh)} сообщений со смехом.`);
    if (soc.inter.has.react) { p = by(x => x.reactGot); if (p) ask('Чьи сообщения собрали больше всего реакций?', nm(p.sid), people, `${nm(p.sid)} — ${fmt(p.reactGot)} реакций.`); }
    if (soc.inter.edges.length >= 3) { const e = soc.inter.edges; const pairs = e.slice(0, 8).map(x => `${nm(x.a)} и ${nm(x.b)}`); ask('Какая пара чаще всего отвечает и реагирует друг другу?', pairs[0], pairs, `${pairs[0]}: ${fmt(e[0].w)} ответов, упоминаний и реакций.`); }
    out.push({ type: 'num', q: 'Сколько человек писали в этот чат за период?', ...numOptions(r, g.length, level), explain: `${g.length} — все участники учтены.` });
  }
  for (const n of (M.noms || []).filter(x => !x.tie).slice(0, 6)) ask(`Кто получил номинацию «${n.title}»?`, nm(n.who[0]), people.length >= 2 ? people : M.main.map(nm), `${nm(n.who[0])}: ${n.formula} (${n.value}).`);
  if (soc.multiPlat) {
    const l = soc.platforms.list, names = Object.values(PLATFORMS).map(p => p.name);
    ask('В каком мессенджере больше всего сообщений?', PLATFORMS[l[0].plat].name, names, l.map(p => `${PLATFORMS[p.plat].name}: ${fmt(p.msgs)}`).join(', '));
    const st = l.slice().sort((a, b) => a.first - b.first)[0];
    ask('Где началась переписка?', PLATFORMS[st.plat].name, names, `${PLATFORMS[st.plat].name}, ${new Date(st.first).getUTCFullYear()}.`);
  }
  const nick = new Counter(); soc.friend.nick.forEach(c => c.forEach((v, k) => nick.inc(k, v)));
  const top = nick.most(6);
  if (top.length >= 3 && top[0][1] >= 3) ask('Какое дружеское обращение звучит чаще всего?', top[0][0], top.slice(1).map(x => x[0]).concat(['бро', 'подруга', 'легенда', 'дружище']), `«${top[0][0]}» — ${fmt(top[0][1])} раз.`);
  if (soc.hist && soc.hist.streak[0] >= 3) out.push({ type: 'num', q: 'Самая длинная серия дней подряд с перепиской?', ...numOptions(r, soc.hist.streak[0], level), explain: `${soc.hist.streak[0]} дней.` });
  if (soc.uni) {
    out.push({ type: 'num', q: 'Со сколькими людьми вы переписываетесь (во всех загруженных чатах)?', ...numOptions(r, soc.uni.people, level), explain: `${soc.uni.people}.` });
    const t = soc.uni.list.slice().sort((a, b) => b.total - a.total).slice(0, 6);
    if (t.length >= 3) ask('С кем больше всего сообщений в личной переписке?', nm(t[0].pid), t.map(p => nm(p.pid)), `${nm(t[0].pid)} — ${fmt(t[0].total)}.`);
  }
  return out;
}

function generateQuiz2(M, opt = {}) {
  const r = rng((opt.seed || 1) + 991);
  const mode = opt.mode || QUIZ_AUDIENCE_MODE[opt.audience] || 'mixed';
  const social = shuffle(r, socialQuestions(M, r, opt.level || 'normal'));
  if (mode === 'social') return social.slice(0, opt.count || 10);
  const base = generateQuiz(M.R, Object.assign({}, opt, { mode }));
  if (mode !== 'mixed' || !social.length) return base;
  // в «Всё подряд» каждый третий вопрос — социальный
  const out = [];
  for (let i = 0; out.length < (opt.count || 10) && (base.length || social.length); i++) out.push((i % 3 === 2 && social.length) || !base.length ? social.shift() : base.shift());
  return out;
}
