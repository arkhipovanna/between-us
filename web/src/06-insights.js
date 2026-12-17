// ═══════════════════════════ Temporal & Insights ═══════════════════════════
// Эволюция по месяцам/кварталам/годам, темы, эмоции, история, масштаб, сравнение периодов, воспоминания.

const SERIES_KEYS = {
  msgs: ['Сообщения', M => M.cnt.total()],
  words: ['Слова', M => M.words.total()],
  love: ['Признания', M => M.love.total()],
  laugh: ['Смех', M => M.laugh.total()],
  cute: ['Ласковые слова', M => M.cute.total()],
  q: ['Вопросы', M => M.q.total()],
  night: ['Ночные сообщения', M => M.night.total()],
  voice: ['Голосовые, мин', M => M.voice.total() / 60],
};

// Сколько дней периода анализа приходится на месяц mk (для честного сравнения неполных месяцев).
function monthCoverage(R, mk) {
  const y = Math.floor(mk / 12), m = mk % 12;
  const a = Math.max(R.start, dayOf(y, m, 1)), b = Math.min(R.end, dayOf(y, m + 1, 1) - 1);
  return { days: Math.max(0, b - a + 1), full: dayOf(y, m + 1, 1) - dayOf(y, m, 1) };
}

// Серии по периодам. unit: 'month' | 'quarter' | 'year'. Значения нормированы на день, чтобы
// неполный месяц или год не выглядел «провалом». partial = покрыто меньше 80% периода.
function evolution(R, unit = 'month') {
  const buckets = new Map();
  const keyOf = mk => unit === 'year' ? Math.floor(mk / 12) : unit === 'quarter' ? Math.floor(mk / 12) * 4 + Math.floor((mk % 12) / 3) : mk;
  const startMk = monthKey(R.start), endMk = monthKey(R.end);
  for (let mk = startMk; mk <= endMk; mk++) {
    const k = keyOf(mk); let B = buckets.get(k);
    if (!B) { B = { k, days: 0, full: 0, vals: Object.fromEntries(Object.keys(SERIES_KEYS).map(x => [x, 0])), per: {} }; buckets.set(k, B); }
    const cov = monthCoverage(R, mk); B.days += cov.days; B.full += cov.full;
    const M = R.months.get(mk);
    if (!M) continue;
    for (const [x, [, f]] of Object.entries(SERIES_KEYS)) B.vals[x] += f(M);
    for (const s of R.people) B.per[s] = (B.per[s] || 0) + M.cnt.g(s);
  }
  const label = k => unit === 'year' ? String(k) : unit === 'quarter' ? `${(k % 4) + 1} кв. ${Math.floor(k / 4)}` : mkLabel(k);
  return [...buckets.values()].map(B => ({
    k: B.k, label: label(B.k), days: B.days, partial: B.days < B.full * 0.8,
    total: B.vals, perDay: Object.fromEntries(Object.entries(B.vals).map(([x, v]) => [x, B.days ? v / B.days : 0])), per: B.per,
  }));
}

// 4.5 Темы. Сообщение может не относиться ни к одной теме — его никуда не «приписываем».
function topicsSummary(R, custom = {}) {
  const tot = new Counter();
  for (const s of R.people) R.topicBy[s].forEach((v, k) => tot.inc(k, v));
  const textMsgs = sum(R.people.map(s => R.pp[s].text_msgs)) || 1;
  const rows = tot.most().map(([k, v]) => ({ k, n: v, share: v / textMsgs, per: Object.fromEntries(R.people.map(s => [s, R.topicBy[s].g(k)])) }));
  const byMonth = [...R.months].sort((a, b) => a[0] - b[0]).map(([mk, M]) => [mk, M.topics.most(1)[0] || null]);
  return { rows, textMsgs, byMonth, untagged: Math.max(0, 1 - sum(R.people.map(s => R.pp[s].topic_msgs)) / textMsgs) };
}

// 4.6 Эмоциональная палитра: доли явных речевых маркеров. Не диагноз и не оценка отношений.
function emotionPalette(R) {
  const tot = new Counter();
  for (const s of R.people) R.emoBy[s].forEach((v, k) => tot.inc(k, v));
  const all = tot.total() || 1;
  const rows = tot.most().map(([k, v]) => ({ k, n: v, share: v / all, color: EMOTION_COLORS[k] || '#999', per: Object.fromEntries(R.people.map(s => [s, R.emoBy[s].g(k)])) }));
  const byMonth = [...R.months].sort((a, b) => a[0] - b[0]).map(([mk, M]) => { const t = M.emos.total() || 1; return [mk, Object.fromEntries(M.emos.most().map(([k, v]) => [k, v / t]))]; });
  return { rows, byMonth, total: tot.total() };
}

// 4.7 История. Первое сообщение экспорта — не обязательно начало знакомства, и мы так и пишем.
function timeline(R) {
  const ev = [];
  const add = (t, day, title, text, kind, sid) => ev.push({ t, day, title, text, kind, sid });
  const fm = R.firstMsg;
  add(fm.t, fm.day, 'Первое сообщение в этом экспорте', R.range.exportStartKnown ? 'Начало выбранного периода' : 'Возможно, вы общались и раньше — экспорт начинается здесь', 'start', fm.sid);
  const F = R.firsts;
  if (F.love) add(F.love.t, F.love.day, 'Первое «люблю» за период', `Первым признался(-ась): ${R.names[F.love.sid]}`, 'love', F.love.sid);
  if (F.cute) add(F.cute.t, F.cute.day, 'Первое ласковое слово', '', 'cute', F.cute.sid);
  if (F.photo) add(F.photo.t, F.photo.day, 'Первое фото за период', '', 'photo', F.photo.sid);
  if (F.voice) add(F.voice.t, F.voice.day, 'Первое голосовое', '', 'voice', F.voice.sid);
  let rec = null; for (const [d, D] of R.byDay) { const n = D.cnt.total(); if (!rec || n > rec[1]) rec = [d, n]; }
  if (rec && rec[1]) add(rec[0] * DAY, rec[0], 'Рекордный день', `${fmt(rec[1])} ${plural(rec[1], MSGS)} за день`, 'record');
  const [bs, br] = R.bestStreak;
  if (br && bs >= 7) add(br[0] * DAY, br[0], `Начало серии в ${bs} ${plural(bs, DAYS)}`, `Каждый день без пропусков до ${fdate(br[1], true)}`, 'streak');
  if (R.longestGap[0] > 2 * DAY) add(R.longestGap[1], Math.floor(R.longestGap[1] / DAY), 'Самая долгая пауза', fmtDur(R.longestGap[0] / 1000), 'gap');
  if (R.biggestConv) add(R.biggestConv[0], Math.floor(R.biggestConv[0] / DAY), 'Самый длинный разговор', `${fmt(R.biggestConv[3])} ${plural(R.biggestConv[3], MSGS)} без перерыва`, 'conv');
  let lm = null; for (const [mk, M] of R.months) { const v = M.love.total(); if (!lm || v > lm[1]) lm = [mk, v]; }
  if (lm && lm[1] >= 5) add(dayOf(Math.floor(lm[0] / 12), lm[0] % 12, 1) * DAY, null, `Самый влюблённый месяц — ${MONTHS[lm[0] % 12]}`, `${fmt(lm[1])} ${plural(lm[1], ['признание', 'признания', 'признаний'])}`, 'lovemonth');
  return ev.sort((a, b) => a.t - b.t);
}

// 4.8 Масштаб: понятные сравнения с формулами.
const SCALE_CONST = { wordsPerPage: 250, wordsPerBook: 80000, readWpm: 200, typeWpm: 35 };
function scale(R) {
  const words = sum(R.people.map(s => R.pp[s].words)), chars = sum(R.people.map(s => R.pp[s].chars));
  const voice = sum(R.people.map(s => R.pp[s].dur_voice_message + R.pp[s].dur_video_message));
  const C = SCALE_CONST, rows = [];
  if (words) {
    rows.push({ k: 'pages', v: words / C.wordsPerPage, unit: ['страница', 'страницы', 'страниц'], label: 'книжных страниц', formula: `${fmt(words)} слов ÷ ${C.wordsPerPage} слов на странице` });
    if (words >= C.wordsPerBook / 4) rows.push({ k: 'books', v: words / C.wordsPerBook, unit: ['книга', 'книги', 'книг'], label: 'романов среднего размера', formula: `${fmt(words)} слов ÷ ${fmt(C.wordsPerBook)} слов в романе` });
    rows.push({ k: 'read', v: words / C.readWpm / 60, unit: ['час', 'часа', 'часов'], label: 'часов, чтобы всё перечитать', formula: `${fmt(words)} слов ÷ ${C.readWpm} слов в минуту ÷ 60` });
    rows.push({ k: 'type', v: words / C.typeWpm / 60, unit: ['час', 'часа', 'часов'], label: 'часов набора текста', formula: `${fmt(words)} слов ÷ ${C.typeWpm} слов в минуту на телефоне ÷ 60` });
  }
  if (voice > 60) rows.push({ k: 'voice', v: voice / 3600, unit: ['час', 'часа', 'часов'], label: 'часов голосовых и кружков', formula: 'сумма длительностей из экспорта ÷ 3600' });
  if (R.calls.dur > 60) rows.push({ k: 'calls', v: R.calls.dur / 3600, unit: ['час', 'часа', 'часов'], label: 'часов звонков', formula: 'сумма длительностей звонков ÷ 3600' });
  const active = R.daysTotal - R.silent.length;
  rows.push({ k: 'perday', v: R.total / Math.max(active, 1), unit: MSGS, label: 'сообщений в день общения', formula: `${fmt(R.total)} ÷ ${fmt(active)} ${plural(active, DAYS)} с сообщениями` });
  return { words, chars, voice, rows };
}

// 4.9 «Как всё изменилось»: годы (если их ≥ 2 и каждый покрыт хотя бы на 60 дней) или половины периода.
function comparePeriods(R) {
  const years = new Map();
  for (let d = R.start; d <= R.end; d++) { const y = dYear(d); years.set(y, (years.get(y) || 0) + 1); }
  let spans = [...years].filter(([, n]) => n >= 60).map(([y]) => ({ label: String(y), a: Math.max(R.start, dayOf(y, 0, 1)), b: Math.min(R.end, dayOf(y, 11, 31)) }));
  let mode = 'years';
  if (spans.length < 2) {
    if (R.daysTotal < 60) return null;
    const mid = R.start + Math.floor(R.daysTotal / 2);
    spans = [{ label: 'Первая половина', a: R.start, b: mid - 1 }, { label: 'Вторая половина', a: mid, b: R.end }];
    mode = 'halves';
  }
  spans = spans.slice(-4);
  const stat = sp => {
    const S = { days: sp.b - sp.a + 1, msgs: 0, words: 0, love: 0, laugh: 0, cute: 0, night: 0, voice: 0, q: 0, w: new Counter(), per: new Counter(), active: 0 };
    for (const m of R.real) {
      if (m.day < sp.a || m.day > sp.b) continue;
      S.msgs++; S.words += m.toks.length; S.per.inc(m.sid);
    }
    for (let d = sp.a; d <= sp.b; d++) { const D = R.byDay.get(d); if (D && D.first) S.active++; }
    // помесячные агрегаты, попадающие в интервал целиком или частично (пропорционально покрытию)
    for (const [mk, M] of R.months) {
      const y = Math.floor(mk / 12), mo = mk % 12, ma = dayOf(y, mo, 1), mb = dayOf(y, mo + 1, 1) - 1;
      const ov = Math.min(mb, sp.b) - Math.max(ma, sp.a) + 1; if (ov <= 0) continue;
      const cov = monthCoverage(R, mk).days || 1, f = Math.min(1, ov / cov);
      S.love += M.love.total() * f; S.laugh += M.laugh.total() * f; S.cute += M.cute.total() * f; S.night += M.night.total() * f;
      S.voice += M.voice.total() * f / 60; S.q += M.q.total() * f;
      if (f > 0.5) M.wordsC.forEach((v, w) => S.w.inc(w, v));
    }
    return S;
  };
  const stats = spans.map(sp => Object.assign(sp, stat(sp)));
  const A = stats[stats.length - 2], B = stats[stats.length - 1];
  const rate = (S, k) => S[k] / Math.max(S.days, 1);
  const metrics = ['msgs', 'words', 'love', 'laugh', 'cute', 'night', 'voice'].map(k => {
    const a = rate(A, k), b = rate(B, k);
    return { k, a, b, change: a ? (b - a) / a : null };
  });
  const topA = topSet(A.w, 60), topB = topSet(B.w, 60);
  const appeared = B.w.most(300).filter(([w, c]) => !topA.has(w) && A.w.g(w) * (B.days / Math.max(A.days, 1)) < c / 3 && c >= 5).slice(0, 6);
  const faded = A.w.most(300).filter(([w, c]) => !topB.has(w) && B.w.g(w) * (A.days / Math.max(B.days, 1)) < c / 3 && c >= 5).slice(0, 6);
  return { mode, spans: stats, A, B, metrics, appeared, faded };
}

// 4.10 Воспоминания. Только сообщения без чувствительных данных и не скрытые пользователем.
function memoryOk(m, hidden) {
  if (!m || m.fwd || !m.text || hidden.has(m.id)) return false;
  const n = m.toks.length;
  return n >= 3 && n <= 45 && !SENSITIVE_RE.test(m.text);
}
function memories(R, opt = {}) {
  const hidden = new Set(opt.hidden || []);
  const now = opt.today ? new Date(opt.today) : new Date();
  const md = [now.getMonth(), now.getDate()];
  const onThisDay = [];
  for (const m of R.real) {
    if (dMonth(m.day) === md[0] && dDate(m.day) === md[1] && memoryOk(m, hidden)) onThisDay.push(m);
  }
  const pickN = (arr, n, seed) => shuffle(rng(seed), arr).slice(0, n);
  const special = [];
  const idxs = [...R.loveSamples.love.slice(0, 50)];
  for (const i of idxs) { const m = R.real[i]; if (memoryOk(m, hidden)) special.push(m); }
  const seed = hashStr(String(R.start) + R.total);
  return { onThisDay: pickN(onThisDay, 6, seed), love: pickN(special, 6, seed + 1), date: md };
}
