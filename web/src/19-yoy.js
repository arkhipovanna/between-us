// ═══════════════════════════ «Этот год против прошлого» ═══════════════════════════
// Выбранный год сравнивается с предыдущим по ВСЕМ сообщениям охвата (а не только по выбранному периоду).
// Всё в пересчёте на день покрытия экспортом, чтобы неполный год сравнивался честно.
// Покрытие года — дни года между первым и последним сообщением всего экспорта: отсутствие сообщений
// за пределами экспорта не считается «тишиной».

const YOY_MIN_DAYS = 60, YOY_MIN_MSGS = 50;

function yoyCompare(parsed, R, opt = {}) {
  const all = parsed.msgs.filter(m => !m.service && !m.fwd && m.sid !== '__svc' && m.sid !== 'unknown');
  if (all.length < YOY_MIN_MSGS * 2) return null;
  const firstDay = all[0].day, lastDay = all[all.length - 1].day;
  const Y = /^\d{4}$/.test(String(opt.period || '')) ? +opt.period : dYear(lastDay), P = Y - 1;
  const cover = y => { const a = Math.max(firstDay, dayOf(y, 0, 1)), b = Math.min(lastDay, dayOf(y, 11, 31)); return b >= a ? { a, b, days: b - a + 1 } : null; };
  const cY = cover(Y), cP = cover(P);
  if (!cY || !cP || cP.days < YOY_MIN_DAYS || cY.days < 30) return null;

  const isIgnored = makeIgnore([...(opt.ignore || []), ...makeFillers(opt.fillers).single]);
  const stat = cv => {
    const S = { days: cv.days, msgs: 0, words: 0, voice: 0, photos: 0, night: 0, laugh: 0, q: 0, dayset: new Set(), per: new Counter(), w: new Counter(), streak: 0 };
    for (const m of all) {
      if (m.day < cv.a || m.day > cv.b) continue;
      S.msgs++; S.words += m.rawToks.length; S.per.inc(m.sid); S.dayset.add(m.day);
      if (m.media === 'voice_message' || m.media === 'video_message') S.voice++;
      if (m.media === 'photo') S.photos++;
      const h = new Date(m.t).getUTCHours(); if (h < 5) S.night++;
      if (m.text.includes('?')) S.q++;
      if (m.rawToks.some(t => LAUGH_TOKEN_RE.test(t) || LAUGH_TOKEN_RE.test(squeeze(t))) || emojis(m.text).some(e => LAUGH_EMOJI.has(first(e)))) S.laugh++;
      for (const t of m.toks) if (t.length >= 3 && !/\d/.test(t) && !STOPWORDS.has(t) && !isIgnored(t) && !LAUGH_TOKEN_RE.test(t)) S.w.inc(t);
    }
    // самая длинная серия дней подряд
    const ds = [...S.dayset].sort((a, b) => a - b); let run = 0;
    ds.forEach((d, i) => { run = i && d === ds[i - 1] + 1 ? run + 1 : 1; if (run > S.streak) S.streak = run; });
    S.active = S.dayset.size;
    return S;
  };
  const A = stat(cP), B = stat(cY);
  if (A.msgs < YOY_MIN_MSGS || B.msgs < 10) return null;

  const per = (S, k) => S[k] / Math.max(S.days, 1);
  const ch = (a, b) => (a > 0 ? b / a - 1 : null);
  const rows = [
    { k: 'perday', label: 'сообщений в день', a: per(A, 'msgs'), b: per(B, 'msgs'), f: f1 },
    { k: 'active', label: 'дней на связи', a: A.active / A.days, b: B.active / B.days, f: v => Math.round(v * 100) + '%' },
    { k: 'len', label: 'слов в сообщении', a: A.words / A.msgs, b: B.words / B.msgs, f: f1 },
    { k: 'streak', label: 'дней подряд — рекорд', a: A.streak, b: B.streak, f: fmt, abs: true },
    { k: 'laugh', label: 'смеха в день', a: per(A, 'laugh'), b: per(B, 'laugh'), f: f1 },
    { k: 'night', label: 'ночных (00–05) в день', a: per(A, 'night'), b: per(B, 'night'), f: f1 },
    { k: 'voice', label: 'голосовых в день', a: per(A, 'voice'), b: per(B, 'voice'), f: f1 },
    { k: 'photos', label: 'фото в день', a: per(A, 'photos'), b: per(B, 'photos'), f: f1 },
    { k: 'q', label: 'вопросов в день', a: per(A, 'q'), b: per(B, 'q'), f: f1 },
  ].filter(r => r.a > 0 || r.b > 0).map(r => Object.assign(r, { change: ch(r.a, r.b) }));

  // слова года: заметно чаще, чем в прошлом году (с поправкой на объём), и наоборот
  const nA = Math.max(1, A.w.total()), nB = Math.max(1, B.w.total());
  const lift = (w, X, nX, Z, nZ) => ((X.g(w) + 1) / nX) / ((Z.g(w) + 1) / nZ);
  const pick = (X, nX, Z, nZ) => X.most(400).filter(([w, c]) => c >= 4 && lift(w, X, nX, Z, nZ) >= 3).sort((p, q) => q[1] * lift(q[0], X, nX, Z, nZ) - p[1] * lift(p[0], X, nX, Z, nZ)).slice(0, 8);
  const newWords = pick(B.w, nB, A.w, nA), fadedWords = pick(A.w, nA, B.w, nB);

  // люди: доля каждого в прошлом и этом году; новые лица (были 0 сообщений в прошлом году)
  const sids = new Set([...A.per.keys(), ...B.per.keys()]);
  const people = [...sids].map(s => ({ sid: s, a: A.per.g(s), b: B.per.g(s), ra: A.per.g(s) / A.days, rb: B.per.g(s) / B.days }))
    .sort((p, q) => q.b - p.b);
  const me = opt.me || null;
  const newPeople = people.filter(p => p.sid !== me && p.a === 0 && p.b >= 20).slice(0, 8);
  const closer = people.filter(p => p.sid !== me && p.a >= 20 && p.rb > p.ra * 1.5).sort((p, q) => q.rb / q.ra - p.rb / p.ra).slice(0, 5);
  const main = rows[0];
  return {
    Y, P, prev: { days: A.days, msgs: A.msgs, partial: A.days < 300 }, cur: { days: B.days, msgs: B.msgs, partial: B.days < 300 },
    rows, main, newWords, fadedWords, people, newPeople, closer,
  };
}
