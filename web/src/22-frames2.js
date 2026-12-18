// ═══════════════════════════ Кадры v2.1: история, мессенджеры, дружба, компания, семья, вселенная, номинации ═══════════════════════════
// Новые главы встраиваются в общий реестр перед «Финалом». Глава показывается, если подходит тип отношений
// (выбирает пользователь) и есть данные. Кадр не показывается, если источник не сообщает нужных данных.

const NEW_CHAPTERS = [
  ['hist', 'История', 'Как всё складывалось'], ['yoy', 'Год к году', 'Этот год против прошлого'], ['plat', 'Мессенджеры', 'Где мы общались'],
  ['friend', 'Дружба', 'Бро, подруга, легенда'], ['squad', 'Компания', 'Все вместе'],
  ['family', 'Семья', 'Свои люди'], ['uni', 'Вселенная', 'Все, с кем вы на связи'], ['noms', 'Номинации', 'И награда достаётся…'],
];
CHAPTERS.splice(CHAPTERS.findIndex(c => c[0] === 'final'), 0, ...NEW_CHAPTERS);
CHAPTERS.forEach((c, i) => { CH_IDX[c[0]] = i; });
// Какие главы для какого типа отношений (тип выбирает пользователь; без выбора — «любовь», как в 2.0)
const CHAPTER_REL = {
  love: ['love'], tender: ['love', 'family'], friend: ['friendship', 'squad', 'universal'], family: ['family'],
};
const relOk = (M, ch) => !CHAPTER_REL[ch] || CHAPTER_REL[ch].includes(M.rel || 'love');

// Расширение модели социальными данными (вызывается после buildModel)
function extendModel(M, cfg) {
  M.rel = cfg.rel || 'love'; M.scope = cfg.scope || 'single'; M.soc = cfg.social || null; M.noms = cfg.noms || [];
  M.knownSince = cfg.knownSince || null; M.yoy = cfg.yoy || null;
  const all = Object.assign({}, cfg.allNames || {});
  if (M.soc) {
    const order = M.soc.group.list.map(p => p.sid);
    if (M.soc.uni) M.soc.uni.list.forEach(p => order.includes(p.pid) || order.push(p.pid));
    order.forEach((s, i) => {
      const n = all[s] || s;
      if (M.names[s]) all[s] = M.names[s];
      else if (M.cfg.anon === 'generic') all[s] = `Участник ${i + 1}`;
      else if (M.cfg.anon === 'initials') all[s] = (first(n.trim()) || '?').toUpperCase() + '.';
      else all[s] = n;
    });
  }
  M.allNames = all;
  return M;
}
const an = (c, s) => esc((c.M.allNames && c.M.allNames[s]) || c.M.names[s] || s);
const acol = (c, s) => (c.M.pidx[s] != null && s !== c.R.OTHER ? c.col(s) : 'color-mix(in srgb, var(--fg) 45%, var(--bg))');
const S_ = M => M.soc;
const H_ = M => M.soc && M.soc.hist;
const PL_ = M => M.soc && M.soc.multiPlat ? M.soc.platforms : null;
const FR_ = M => M.soc && M.soc.friend;
const G_ = M => M.soc && M.soc.group.people >= 3 && (M.scope === 'group' || (M.scope === 'single' && M.R.group)) ? M.soc.group : null;
const U_ = M => M.soc && M.soc.uni;
const platName = p => (PLATFORMS[p] || { name: p }).name;
const platCol = p => (PLATFORMS[p] || {}).color || 'var(--fg)';
const quoteOk = (M, m) => M.quotes && m && m.text && !SENSITIVE_RE.test(m.text) && m.text.length <= 220;
const qblock = (c, m) => `<blockquote class="q2" data-fit>«${esc(snippet(m.text, 180))}»</blockquote><p class="nt">${an(c, m.sid)} · ${fdate(m.day, true)}</p>`;
const topRows = (c, list, f, n = 8) => list.slice(0, n).map(p => [an(c, p.sid || p.pid), f(p), acol(c, p.sid || p.pid)]);
const showV = v => (typeof v === 'number' ? fmt(v) : esc(v));

// ── История (§8) ──
F('hist-span', 'hist', 'Сколько лет переписке', {
  when: M => H_(M) && H_(M).spanDays >= 30, prefer: ['archive', 'swiss', 'midnight'], anim: 'count',
  body: c => { const h = H_(c.M), y = h.spanDays / 365.25; return { main: `${kick('на связи')}${y >= 1.5 ? bigN(Math.floor(y * 10) / 10, 'лет переписки', f1) : bigN(h.spanDays, plural(h.spanDays, DAYS))}${hl(`с ${fdate(h.first.day, true)} по ${fdate(h.last.day, true)}`, 'small')}`, foot: 'По загруженным экспортам. Если часть истории не попала в экспорт, на самом деле — дольше.' }; },
});
F('hist-known', 'hist', 'Знакомы с…', {
  when: M => !!M.knownSince, prefer: ['paper', 'archive'], anim: 'type',
  body: c => { const d = parseIsoDay(c.M.knownSince), y = Math.floor((c.R.end - d) / 365.25); return { main: `${kick('знакомы')}${bigT(y >= 1 ? `${y} ${plural(y, ['год', 'года', 'лет'])}` : 'меньше года')}${hl(`с ${fdate(d, true)} — дата, которую вы указали сами`, 'small')}` }; },
});
F('hist-first', 'hist', 'Первое сообщение', {
  when: M => H_(M) && quoteOk(M, H_(M).first), prefer: ['archive', 'paper', 'romance'], anim: 'type',
  body: c => ({ main: `${kick('самое первое сообщение в архиве')}${qblock(c, H_(c.M).first)}` }),
});
F('hist-active', 'hist', 'Активные дни', {
  when: M => H_(M) && H_(M).spanDays >= 14, prefer: ['swiss', 'matcha'], anim: 'count',
  body: c => { const h = H_(c.M); const p = h.activeDays / h.spanDays * 100; return { main: `${kick('дней с сообщениями')}${bigN(h.activeDays, `из ${fmt(h.spanDays)} — ${chgPct(p)}`)}`, viz: `<div class="sp" data-a="grow"><span style="--c:var(--pa);flex:${h.activeDays}"><b>${chgPct(p)}</b></span><span style="--c:var(--mut);flex:${Math.max(h.silentDays, 0.0001)}"><b></b></span></div>`, foot: `${fmt(h.silentDays)} ${plural(h.silentDays, DAYS)} без сообщений в экспорте — это не значит, что вы не общались: могли видеться или созваниваться.` }; },
});
F('hist-streak', 'hist', 'Самая длинная серия', {
  when: M => H_(M) && H_(M).streak[0] >= 3, prefer: ['electric', 'acid'], anim: 'count',
  body: c => { const s = H_(c.M).streak; return { main: `${kick('дней подряд без перерыва')}${bigN(s[0], plural(s[0], DAYS))}${hl(`${fdate(s[1], true)} — ${fdate(s[2], true)}`, 'small')}` }; },
});
F('hist-gap', 'hist', 'Самая долгая пауза', {
  when: M => H_(M) && H_(M).gap[0] >= 7, prefer: ['ink', 'ocean'], anim: 'count',
  body: c => { const g = H_(c.M).gap; return { main: `${kick('самая долгая пауза в переписке')}${bigN(g[0], plural(g[0], DAYS))}${hl(`и снова на связи ${fdate(g[2], true)}`, 'small')}`, foot: 'Только по загруженным перепискам: вы могли общаться в другом месте.' }; },
});
F('hist-resume', 'hist', 'Возвращения', {
  when: M => H_(M) && H_(M).resumptions.length >= 1, prefer: ['retro', 'lavender'], anim: 'pop',
  body: c => { const r = H_(c.M).resumptions; return { main: `${kick('после пауз больше месяца')}${bigN(r.length, plural(r.length, ['раз вернулись', 'раза вернулись', 'раз вернулись']))}`, viz: chips(r.slice(-6).map(x => `${fdate(x.day, true)} · ${fmt(x.after)} дн.`)) }; },
});
F('hist-sessions', 'hist', 'Разговоры', {
  when: M => H_(M) && H_(M).sessions >= 10, prefer: ['butter', 'swiss'], anim: 'count',
  body: c => { const h = H_(c.M); return { main: `${kick('отдельных разговоров')}${bigN(h.sessions, `пауза больше ${c.R.opt.gapMinutes} мин — новый разговор`)}`, foot: `≈ ${f1(h.sessions / Math.max(1, h.activeDays))} за активный день` }; },
});
F('hist-peak', 'hist', 'Самое активное время', {
  when: M => H_(M) && H_(M).topDay, prefer: ['tangerine', 'acid'], anim: 'slide',
  body: c => { const h = H_(c.M); return { main: `${kick('рекорды')}${hl('Пики переписки')}`, viz: `<div class="sc" data-a="slide"><div style="--i:0"><b>${fdate(h.topDay[0], true)}</b><span>самый активный день</span><em>${fmt(h.topDay[1])} сообщ.</em></div><div style="--i:1"><b>${mkLabel(h.topMonth[0])}</b><span>самый активный месяц</span><em>${fmt(h.topMonth[1])} сообщ.</em></div><div style="--i:2"><b>${h.topYear[0]}</b><span>самый активный год</span><em>${fmt(h.topYear[1])} сообщ.</em></div></div>` }; },
});
F('hist-years', 'hist', 'По годам', {
  when: M => H_(M) && H_(M).perYear.length >= 2, prefer: ['midnight', 'ultramarine'], anim: 'rise',
  body: c => { const py = H_(c.M).perYear.slice(-8), mx = py.reduce((a, b) => (b.msgs > a.msgs ? b : a)); return { main: `${kick('эволюция по годам')}${hl(`Больше всего — в ${mx.year}`)}`, viz: vbars(py.map(x => x.msgs), py.map(x => x.year), py.indexOf(mx)), foot: py.map(x => `${x.year}: ${f1(x.avgLen)} сл./сообщ.`).join(' · ') }; },
});
F('hist-weekday', 'hist', 'Дни недели', {
  when: M => H_(M) && H_(M).activeDays >= 30, prefer: ['paper', 'matcha'], anim: 'rise',
  body: c => { const w = H_(c.M).weekday, i = w.indexOf(maxOf(w)); return { main: `${kick('любимый день недели')}${bigT(WEEKDAYS_FULL[i])}`, viz: vbars(w, WEEKDAYS, i) }; },
});

// ── Мессенджеры (§9) ──
F('plat-count', 'plat', 'Сколько мессенджеров', {
  when: M => PL_(M), prefer: ['cosmos', 'electric'], anim: 'count',
  body: c => { const l = PL_(c.M).list; return { main: `${kick('мы общались в')}${bigN(l.length, plural(l.length, ['мессенджере', 'мессенджерах', 'мессенджерах']))}`, viz: chips(l.map(p => `<i class="pd" style="--c:${platCol(p.plat)}"></i>${platName(p.plat)}`)) }; },
});
F('plat-share', 'plat', 'Доли мессенджеров', {
  when: M => PL_(M), prefer: ['swiss', 'paper'], anim: 'slide',
  body: c => { const l = PL_(c.M).list; return { main: `${kick('где больше всего сообщений')}${hl(platName(l[0].plat))}`, viz: hbars(l.map(p => [platName(p.plat), p.msgs, platCol(p.plat), chgPct(p.share)])) }; },
});
F('plat-move', 'plat', 'Переезды', {
  when: M => PL_(M) && PL_(M).transitions.length >= 1, prefer: ['retro', 'ocean'], anim: 'slide',
  body: c => { const P = PL_(c.M), tr = P.transitions; const last = tr[tr.length - 1];
    return { main: `${kick('переезд')}${hl(`${platName(last.from)} → ${platName(last.to)}`)}`, viz: `<div class="pt2" data-a="grow">${P.timeline.slice(-36).map((x, i) => `<i style="--c:${platCol(x.main)};--i:${i}" title=""></i>`).join('')}</div>${chips(P.list.map(p => `<i class="pd" style="--c:${platCol(p.plat)}"></i>${platName(p.plat)}`))}`,
      foot: `Основной мессенджер месяца. Смен: ${tr.length}. Последняя — ${mkLabel(last.k)}.` }; },
});
F('plat-start', 'plat', 'Где всё началось', {
  when: M => PL_(M), prefer: ['archive', 'paper'], anim: 'type',
  body: c => { const l = PL_(c.M).list.slice().sort((a, b) => a.first - b.first), now = PL_(c.M).list.slice().sort((a, b) => b.last - a.last)[0];
    return { main: `${kick('началось в')}${bigT(platName(l[0].plat))}${hl(`а сейчас — ${platName(now.plat)}`, 'small')}`, foot: l.map(p => `${platName(p.plat)}: ${dm(p.first)}.${new Date(p.first).getUTCFullYear()} — ${dm(p.last)}.${new Date(p.last).getUTCFullYear()}`).join(' · ') }; },
});
F('plat-style', 'plat', 'Где пишем длиннее', {
  when: M => PL_(M), prefer: ['lavender', 'butter'], anim: 'slide',
  body: c => { const l = PL_(c.M).list.slice().sort((a, b) => b.avgLen - a.avgLen); return { main: `${kick('самые длинные сообщения')}${hl(platName(l[0].plat))}`, viz: hbars(l.map(p => [platName(p.plat), p.avgLen, platCol(p.plat), f1(p.avgLen) + ' сл.'])) }; },
});
F('plat-media', 'plat', 'Медиа по мессенджерам', {
  when: M => PL_(M) && PL_(M).list.some(p => p.media), prefer: ['ink', 'midnight'], anim: 'slide',
  body: c => ({ main: `${kick('фото, видео, голосовые')}${hl('Что и где')}`, viz: `<div class="tb2" data-a="slide"><div><b></b><span>медиа</span><span>голосовые</span><span>их длина</span><span>реакции</span></div>${PL_(c.M).list.map((p, i) => `<div style="--i:${i}"><b>${platName(p.plat)}</b><span>${fmt(p.media)}</span><span>${fmt(p.voice)}</span><span>${showV(p.voiceDurShown)}</span><span>${showV(p.reactShown)}</span></div>`).join('')}</div>`, foot: '«нет данных» — мессенджер не сохраняет это в экспорте; это не ноль.' }),
});

// ── Дружба (§10) ──
F('fr-nick', 'friend', 'Как мы друг друга называем', {
  when: M => FR_(M) && FR_(M).nick.size && sum([...FR_(M).nick.values()].map(x => x.total())) >= 5, prefer: ['sunny', 'poppink', 'butter'], anim: 'slide',
  body: c => { const all = new Counter(); FR_(c.M).nick.forEach(x => x.forEach((v, k) => all.inc(k, v))); const top = all.most(6); return { main: `${kick('обращения')}${hl(`«${esc(top[0][0])}» — ${fmt(top[0][1])} ${plural(top[0][1], TIMES)}`)}`, viz: wordStack(top) }; },
});
F('fr-nick-who', 'friend', 'Кто чаще обращается по-дружески', {
  when: M => FR_(M) && FR_(M).nick.size >= 2, prefer: ['electric', 'sunny'], anim: 'grow',
  body: c => { const v = c.by(s => (FR_(c.M).nick.get(s) || new Counter()).total()); return { main: `${kick('бро, подруга, легенда')}${hl(leaderLine(c, v, 'Чаще всех —'))}`, viz: `${splitBar(c, v)}${legend(c, s => fmt(v[s]))}` }; },
});
F('fr-nick-new', 'friend', 'Новые прозвища', {
  when: M => FR_(M) && FR_(M).appeared.length >= 1, prefer: ['acid', 'matcha'], anim: 'pop',
  body: c => { const f = FR_(c.M); return { main: `${kick(`новое в ${f.years[f.years.length - 1]}`)}${hl('Появились обращения')}`, viz: chips(f.appeared.slice(0, 8).map(([w, n]) => `${esc(w)} · ${n}`)) }; },
});
F('fr-nick-gone', 'friend', 'Ушедшие прозвища', {
  when: M => FR_(M) && FR_(M).vanished.length >= 1, prefer: ['archive', 'monolight'], anim: 'pop',
  body: c => { const f = FR_(c.M); return { main: `${kick(`было в ${f.years[f.years.length - 2]}, пропало`)}${hl('Куда делись?')}`, viz: chips(f.vanished.slice(0, 8).map(([w, n]) => `${esc(w)} · ${n}`)) }; },
});
F('fr-support', 'friend', 'Поддержка', {
  when: M => FR_(M) && FR_(M).support.total() >= 3, prefer: ['forest', 'romance', 'matcha'], anim: 'count',
  body: c => { const s = FR_(c.M).support, v = c.by(x => s.g(x)); return { main: `${kick('«держись», «я рядом», «горжусь тобой»')}${bigN(s.total(), 'слов поддержки')}`, viz: legend(c, x => fmt(v[x])) }; },
});
F('fr-plans', 'friend', 'Планы и встречи', {
  when: M => FR_(M) && FR_(M).plans.propose.total() >= 3, prefer: ['tangerine', 'sunny'], anim: 'count',
  body: c => { const p = FR_(c.M).plans, v = c.by(x => p.propose.g(x)); return { main: `${kick('«давай встретимся?», «го гулять»')}${bigN(p.propose.total(), plural(p.propose.total(), ['предложение', 'предложения', 'предложений']))}${hl(`и ${fmt(p.done.total())} раз «было круто!» после`, 'small')}`, viz: legend(c, x => fmt(v[x])), foot: 'Предложения и отзывы считаются отдельно: не каждое «давай» стало встречей.' }; },
});
F('fr-memory', 'friend', 'А помнишь…', {
  when: M => FR_(M) && FR_(M).memo.length >= 2, prefer: ['archive', 'burgundy'], anim: 'type',
  body: c => { const m = FR_(c.M).memo, q = m.slice().reverse().find(x => quoteOk(c.M, x)); return { main: `${kick('«а помнишь…»')}${bigN(m.length, plural(m.length, TIMES) + ' вспоминали')}${q ? qblock(c, q) : ''}` }; },
});
F('fr-advice', 'friend', 'Советы', {
  when: M => FR_(M) && FR_(M).advice.total() >= 3, prefer: ['ocean', 'lavender'], anim: 'grow',
  body: c => { const v = c.by(s => FR_(c.M).advice.g(s)); return { main: `${kick('«советую», «попробуй»')}${bigN(sum(Object.values(v)), 'советов')}`, viz: `${splitBar(c, v)}${legend(c, s => fmt(v[s]))}` }; },
});
F('fr-news', 'friend', 'Новости', {
  when: M => FR_(M) && FR_(M).news.total() >= 3, prefer: ['electric', 'butter'], anim: 'grow',
  body: c => { const v = c.by(s => FR_(c.M).news.g(s)); return { main: `${kick('«прикинь», «представляешь»')}${hl(leaderLine(c, v, 'Новостное агентство —'))}`, viz: `${splitBar(c, v)}${legend(c, s => fmt(v[s]))}` }; },
});
F('fr-stories', 'friend', 'Истории', {
  when: M => FR_(M) && FR_(M).stories.total() >= 2, prefer: ['paper', 'ink'], anim: 'count',
  body: c => { const v = c.by(s => FR_(c.M).stories.g(s)); return { main: `${kick('сообщений длиннее 400 символов')}${bigN(sum(Object.values(v)), 'длинных историй')}`, viz: legend(c, s => fmt(v[s])) }; },
});
F('fr-podcast', 'friend', 'Ваш личный подкаст', {
  when: M => FR_(M) && FR_(M).voice.total() >= 5, prefer: ['midnight', 'cosmos'], anim: 'count',
  body: c => { const f = FR_(c.M), dur = f.voiceDur.total(); return { main: `${kick('ваш личный подкаст')}${bigN(f.voice.total(), 'выпусков-голосовых')}${hl(dur ? `${fmtDur(dur)} эфира${f.voiceUnknown ? ' (без учёта голосовых, длина которых неизвестна)' : ''}` : 'длительность: нет данных', 'small')}`, viz: legend(c, s => fmt(f.voice.g(s))) }; },
});
F('fr-otd', 'friend', 'В этот день', {
  when: M => M.soc && M.soc.otd.some(m => quoteOk(M, m)), prefer: ['retro', 'archive'], anim: 'type',
  body: c => { const m = c.M.soc.otd.filter(x => quoteOk(c.M, x)).pop(); return { main: `${kick(`в этот день, ${dYear(m.day)}`)}${qblock(c, m)}` }; },
});

// ── Компания (§12–13) ──
F('sq-size', 'squad', 'Состав', {
  when: M => G_(M), prefer: ['squad', 'acid'], anim: 'count',
  body: c => { const g = G_(c.M); return { main: `${kick('в компании')}${bigN(g.people, plural(g.people, ['участник', 'участника', 'участников']))}${hl(`${fmt(g.total)} ${plural(g.total, MSGS)}`, 'small')}`, viz: chips(g.list.slice(0, 12).map(p => an(c, p.sid))) }; },
});
F('sq-share', 'squad', 'Кто сколько пишет', {
  when: M => G_(M), prefer: ['swiss', 'paper'], anim: 'slide',
  body: c => { const g = G_(c.M); const L = leaders(g.list, p => p.msgs); return { main: `${kick('голос чата')}${hl(L.who.map(p => an(c, p.sid)).join(' и '))}`, viz: hbars(topRows(c, g.list, p => p.msgs, 8).map((r, i) => [...r, chgPct(g.list[i].share)])), foot: g.people > 8 ? `и ещё ${g.people - 8} — все учтены в расчётах` : '' }; },
});
F('sq-starters', 'squad', 'Кто начинает разговоры', {
  when: M => G_(M), prefer: ['electric', 'ultramarine'], anim: 'slide',
  body: c => { const l = G_(c.M).list.slice().sort((a, b) => b.starts - a.starts); return { main: `${kick('ледокол компании')}${hl(an(c, l[0].sid))}`, viz: hbars(topRows(c, l, p => p.starts, 6)) }; },
});
F('sq-night', 'squad', 'Ночной дозор', {
  when: M => G_(M) && G_(M).list.some(p => p.night >= 3), prefer: ['midnight', 'ink'], anim: 'slide',
  body: c => { const l = G_(c.M).list.slice().sort((a, b) => b.night - a.night).filter(p => p.night); return { main: `${kick('пишут с 00:00 до 05:00')}${hl(an(c, l[0].sid))}`, viz: hbars(topRows(c, l, p => p.night, 6)) }; },
});
F('sq-media', 'squad', 'Фотохроника', {
  when: M => G_(M) && G_(M).list.some(p => p.media >= 3), prefer: ['butter', 'tangerine'], anim: 'slide',
  body: c => { const l = G_(c.M).list.slice().sort((a, b) => b.media - a.media).filter(p => p.media); return { main: `${kick('больше всех фото и видео')}${hl(an(c, l[0].sid))}`, viz: hbars(topRows(c, l, p => p.media, 6)) }; },
});
F('sq-replies', 'squad', 'Магнит для ответов', {
  when: M => G_(M) && M.soc.inter.has.reply, prefer: ['lavender', 'poppink'], anim: 'slide',
  body: c => { const l = G_(c.M).list.slice().sort((a, b) => b.repliesGot - a.repliesGot); return { main: `${kick('на сообщения чаще всего отвечают через «Ответить»')}${hl(an(c, l[0].sid))}`, viz: hbars(topRows(c, l, p => p.repliesGot, 6)), foot: 'Только явные ответы: следующее сообщение в чате ответом не считается.' }; },
});
F('sq-reacts', 'squad', 'Реакции', {
  when: M => G_(M) && M.soc.inter.has.react, prefer: ['poppink', 'sunny'], anim: 'slide',
  body: c => { const l = G_(c.M).list.slice().sort((a, b) => b.reactGot - a.reactGot); return { main: `${kick('больше всех реакций на свои сообщения')}${hl(an(c, l[0].sid))}`, viz: hbars(topRows(c, l, p => p.reactGot, 6)) }; },
});
F('sq-galaxy', 'squad', 'Галактика друзей', {
  when: M => G_(M) && M.soc.inter.edges.length >= 3, prefer: ['cosmos', 'midnight'], anim: 'pop',
  body: c => ({ cls: 'wide-viz', main: `${kick('галактика друзей')}${hl('Кто с кем на связи')}`, viz: galaxySvg(c, 12), foot: 'Линии — явные ответы, упоминания и реакции. Это карта общения в чате, а не оценка дружбы.' }),
});
F('sq-pairs', 'squad', 'Самые активные пары', {
  when: M => G_(M) && M.soc.inter.edges.length >= 2, prefer: ['retro', 'ocean'], anim: 'slide',
  body: c => { const e = c.M.soc.inter.edges.slice(0, 5); return { main: `${kick('чаще всего отвечают и реагируют друг другу')}${hl(`${an(c, e[0].a)} и ${an(c, e[0].b)}`)}`, viz: hbars(e.map(x => [`${an(c, x.a)} ↔ ${an(c, x.b)}`, x.w])) }; },
});
F('sq-days', 'squad', 'Постоянство', {
  when: M => G_(M), prefer: ['matcha', 'forest'], anim: 'slide',
  body: c => { const l = G_(c.M).list.slice().sort((a, b) => b.activeDays - a.activeDays); return { main: `${kick('больше всего дней в чате')}${hl(an(c, l[0].sid))}`, viz: hbars(topRows(c, l, p => p.activeDays, 6)) }; },
});
F('sq-laugh', 'squad', 'Смех компании', {
  when: M => G_(M) && G_(M).list.some(p => p.laugh >= 5), prefer: ['acid', 'butter'], anim: 'slide',
  body: c => { const l = G_(c.M).list.slice().sort((a, b) => b.laugh - a.laugh); return { main: `${kick('чаще всех смеётся')}${hl(an(c, l[0].sid))}`, viz: hbars(topRows(c, l, p => p.laugh, 6)) }; },
});

// ── Семья (§11): родство указывает только пользователь ──
F('fam-roles', 'family', 'Наша семья', {
  when: M => M.soc && M.soc.family.length >= 1, prefer: ['forest', 'archive'], anim: 'pop',
  body: c => ({ main: `${kick('семья')}${hl('Свои люди')}`, viz: chips(c.M.soc.family.map(p => `${an(c, p.pid)}${p.kin ? ' · ' + KIN[p.kin] : ''}`)), foot: 'Роли указаны вами вручную.' }),
});
F('fam-care', 'family', 'Забота', {
  when: M => M.soc && M.soc.care && M.soc.care.total() >= 3, prefer: ['forest', 'butter'], anim: 'count',
  body: c => { const v = c.by(s => c.M.soc.care.g(s)); return { main: `${kick('«поел?», «оденься теплее», «как здоровье?»')}${bigN(c.M.soc.care.total(), 'проявлений заботы')}`, viz: legend(c, s => fmt(v[s])) }; },
});
F('fam-greet', 'family', 'Поздравления', {
  when: M => M.soc && M.soc.greet && M.soc.greet.total() >= 2, prefer: ['sunny', 'cherry'], anim: 'count',
  body: c => { const v = c.by(s => c.M.soc.greet.g(s)); return { main: `${kick('«с днём рождения», «с праздником»')}${bigN(c.M.soc.greet.total(), 'поздравлений')}`, viz: legend(c, s => fmt(v[s])) }; },
});
F('fam-calls', 'family', 'Звонки', {
  when: M => M.rel === 'family' && M.R.calls.count >= 3, prefer: ['ocean', 'forest'], anim: 'count',
  body: c => ({ main: `${kick('созванивались')}${bigN(c.R.calls.count, plural(c.R.calls.count, TIMES))}${hl(`${fmtDur(c.R.calls.dur)} разговоров`, 'small')}`, foot: 'Звонки есть только в экспорте Telegram.' }),
});

// ── Социальная вселенная (§14) ──
F('uni-size', 'uni', 'Ваша вселенная', {
  when: M => U_(M), prefer: ['cosmos', 'midnight'], anim: 'count',
  body: c => { const u = U_(c.M); return { main: `${kick('ваша социальная вселенная')}${bigN(u.people, plural(u.people, ['человек', 'человека', 'человек']))}${hl(`${fmt(u.convN)} ${plural(u.convN, ['переписка', 'переписки', 'переписок'])} · ${fmt(u.total)} ${plural(u.total, MSGS)}`, 'small')}` }; },
});
F('uni-top', 'uni', 'Самые частые собеседники', {
  when: M => U_(M) && U_(M).list.length >= 2, prefer: ['swiss', 'cosmos'], anim: 'slide',
  body: c => ({ main: `${kick('больше всего сообщений в личных переписках')}${hl('С кем вы на связи')}`, viz: hbars(U_(c.M).list.slice().sort((a, b) => b.total - a.total).slice(0, 7).map(p => [an(c, p.pid), p.total, acol(c, p.pid)])), foot: 'Это количество сообщений, а не степень близости.' }),
});
F('uni-circle', 'uni', 'Круг общения по годам', {
  when: M => U_(M) && U_(M).years.length >= 2, prefer: ['ultramarine', 'ocean'], anim: 'rise',
  body: c => { const cr = U_(c.M).circle.slice(-8); return { main: `${kick('людей, с кем больше 5 сообщений за год')}${hl('Круг общения')}`, viz: vbars(cr.map(x => x.people), cr.map(x => x.y), cr.length - 1) }; },
});
F('uni-new', 'uni', 'Новые люди', {
  when: M => U_(M) && U_(M).circle.some(x => x.newPeople), prefer: ['acid', 'sunny'], anim: 'rise',
  body: c => { const cr = U_(c.M).circle.slice(-8); const last = cr[cr.length - 1]; return { main: `${kick(`новых собеседников в ${last.y}`)}${bigN(last.newPeople, 'новых в переписках')}`, viz: vbars(cr.map(x => x.newPeople), cr.map(x => x.y), cr.length - 1) }; },
});
F('uni-balance', 'uni', 'Где вы пишете больше', {
  when: M => U_(M) && U_(M).list.filter(p => p.total >= 50).length >= 2, prefer: ['lavender', 'paper'], anim: 'slide',
  body: c => { const l = U_(c.M).list.filter(p => p.total >= 50 && p.myShare != null).sort((a, b) => b.myShare - a.myShare).slice(0, 6); return { main: `${kick('ваша доля сообщений в личных переписках')}${hl('Баланс')}`, viz: hbars(l.map(p => [an(c, p.pid), p.myShare, acol(c, p.pid), chgPct(p.myShare)])), foot: 'Больше 50% — вы пишете больше собеседника. Это не оценка отношений.' }; },
});
F('uni-plats', 'uni', 'Мессенджеры вселенной', {
  when: M => U_(M) && U_(M).plats.size >= 2, prefer: ['retro', 'electric'], anim: 'slide',
  body: c => ({ main: `${kick('все переписки по мессенджерам')}${hl(platName(U_(c.M).plats.most(1)[0][0]))}`, viz: hbars(U_(c.M).plats.most().map(([p, n]) => [platName(p), n, platCol(p)])) }),
});
F('uni-longest', 'uni', 'Самая долгая связь', {
  when: M => U_(M) && U_(M).list.length >= 2, prefer: ['archive', 'forest'], anim: 'type',
  body: c => { const p = U_(c.M).list.slice().sort((a, b) => (b.last - b.first) - (a.last - a.first))[0]; const y = (p.last - p.first) / DAY / 365.25; return { main: `${kick('дольше всех в переписке')}${bigT(an(c, p.pid))}${hl(y >= 1 ? `${f1(y)} ${plural(Math.round(y), ['год', 'года', 'лет'])} в архиве` : `${fmt(Math.round((p.last - p.first) / DAY))} дней`, 'small')}` }; },
});
F('uni-groups', 'uni', 'Личные и групповые', {
  when: M => U_(M) && U_(M).convTypes.group >= 1, prefer: ['squad', 'tangerine'], anim: 'grow',
  body: c => { const t = U_(c.M).convTypes; return { main: `${kick('переписок')}${hl(`${fmt(t.personal)} личных и ${fmt(t.group)} ${plural(t.group, ['групповая', 'групповые', 'групповых'])}`)}`, viz: `<div class="sp" data-a="grow"><span style="--c:var(--pa);flex:${t.personal}"><b>${t.personal}</b></span><span style="--c:var(--pb);flex:${t.group}"><b>${t.group}</b></span></div>` }; },
});

// ── Номинации (§17) ──
F('nom-board', 'noms', 'Доска номинаций', {
  when: M => M.noms && M.noms.length >= 3, prefer: ['sunny', 'acid', 'swiss'], anim: 'slide',
  body: c => ({ main: `${kick('номинации')}${hl(`${c.M.noms.length} наград`)}`, viz: `<div class="nb" data-a="slide">${c.M.noms.slice(0, 8).map((n, i) => `<div style="--i:${i}"><b>${esc(n.title)}</b><span>${n.who.map(s => an(c, s)).join(' и ')}</span></div>`).join('')}</div>` }),
});
FRAMES.push({ id: 'nom', ch: 'noms', title: 'Номинация', multi: M => (M.noms || []).map(n => n.id), prefer: ['sunny', 'electric', 'acid', 'poppink', 'cosmos', 'squad'], anim: 'pop',
  body: (c, arg) => { const n = c.M.noms.find(x => x.id === arg); return { main: `${kick('номинация')}${hl(esc(n.title))}${bigT(n.who.map(s => an(c, s)).join(' и '), 'title')}${hl(esc(n.value) + (n.tie ? ' — поровну' : ''), 'small')}`, foot: `Формула: ${esc(n.formula)}.` }; } });

// Карточка результата викторины (не входит в презентацию)
F('quiz-card', 'noms', 'Результат викторины', {
  when: () => false, prefer: ['sunny'], anim: 'pop',
  body: (c, a) => { const top = maxOf(a.players.map(p => p[1]), 0); return { main: `${kick(`викторина «между нами» · ${esc(a.aud || '')}`)}${hl(a.players.length > 1 ? (a.players.filter(p => p[1] === top).length > 1 ? 'Ничья!' : `Победа: ${esc(a.players.find(p => p[1] === top)[0])}`) : `${top} из ${a.n}`)}`,
    viz: hbars(a.players.map(([n, v]) => [esc(n), v, null, `${v} из ${a.n}`])) }; },
});

// ── Граф «Галактика»: детерминированная раскладка по кругу (крупные — ближе к центру) ──
function galaxyLayout(nodes, n) {
  const list = nodes.most(n).map(x => x[0]);
  const pos = {};
  list.forEach((s, i) => {
    const ring = i === 0 ? 0 : i <= 6 ? 1 : 2;
    const inRing = ring === 1 ? Math.min(6, list.length - 1) : list.length - 7;
    const k = ring === 1 ? i - 1 : i - 7;
    const a = (k / Math.max(1, inRing)) * 2 * Math.PI - Math.PI / 2 + (ring === 2 ? 0.3 : 0);
    const r = ring === 0 ? 0 : ring === 1 ? 110 : 175;
    pos[s] = [200 + r * Math.cos(a), 200 + r * Math.sin(a)];
  });
  return { list, pos };
}
function galaxySvg(c, n = 12, opts = {}) {
  const I = c.M.soc.inter, { list, pos } = galaxyLayout(I.nodes, n);
  const mx = maxOf(list.map(s => I.nodes.g(s)), 1), ew = maxOf(I.edges.map(e => e.w), 1);
  const edges = I.edges.filter(e => pos[e.a] && pos[e.b]).map(e => `<line x1="${pos[e.a][0].toFixed(1)}" y1="${pos[e.a][1].toFixed(1)}" x2="${pos[e.b][0].toFixed(1)}" y2="${pos[e.b][1].toFixed(1)}" stroke-width="${(0.6 + 5 * e.w / ew).toFixed(1)}" opacity="${(0.25 + 0.6 * e.w / ew).toFixed(2)}"/>`).join('');
  const dots = list.map((s, i) => { const [x, y] = pos[s], r = 9 + 22 * Math.sqrt(I.nodes.g(s) / mx); return `<g style="--i:${i}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" style="fill:${acol(c, s)}"/><text x="${x.toFixed(1)}" y="${(y + r + 14).toFixed(1)}">${an(c, s)}</text></g>`; }).join('');
  return `<svg class="gx${opts.cls ? ' ' + opts.cls : ''}" viewBox="0 0 400 420" data-a="pop"><g class="ge">${edges}</g>${dots}</svg>`;
}

// Обновить таблицу id → кадр

// ── Этот год против прошлого ──
const Y_ = M => M.yoy;
const chgPct = ch => (ch == null ? 'новое' : `${ch > 0 ? '+' : '−'}${Math.round(Math.abs(ch) * 100)}%`);
const yoyVerdict = ch => (ch == null ? 'впервые' : ch >= 0.1 ? 'больше, чем в прошлом году' : ch <= -0.1 ? 'меньше, чем в прошлом году' : 'почти как в прошлом году');
F('yoy-main', 'yoy', 'Этот год против прошлого', {
  when: M => !!Y_(M), prefer: ['acid', 'electric', 'tangerine'], anim: 'count',
  body: c => { const Y = Y_(c.M), m = Y.main;
    return { main: `${kick(`${Y.P} → ${Y.Y}`)}${bigT(chgPct(m.change), m.change != null && m.change < 0 ? 'dn' : 'up')}${hl(`сообщений в день — ${yoyVerdict(m.change)}`)}`,
      viz: `<div class="yy" data-a="slide"><div style="--i:0"><small>${Y.P}</small><b>${f1(m.a)}</b><span>в день</span></div><div class="ar" style="--i:1">→</div><div style="--i:2"><small>${Y.Y}</small><b>${f1(m.b)}</b><span>в день</span></div></div>`,
      foot: `В пересчёте на день, по всем загруженным сообщениям.${Y.cur.partial || Y.prev.partial ? ' Год покрыт экспортом не полностью — сравниваются только покрытые дни.' : ''}` }; },
});
F('yoy-grid', 'yoy', 'Что изменилось за год', {
  when: M => Y_(M) && Y_(M).rows.filter(r => r.change != null && Math.abs(r.change) >= 0.05).length >= 2, prefer: ['swiss', 'midnight', 'paper'], anim: 'slide',
  body: c => { const Y = Y_(c.M), rows = Y.rows.filter(r => r.change != null && Math.abs(r.change) >= 0.05).sort((a, b) => Math.abs(b.change) - Math.abs(a.change)).slice(0, 5);
    return { main: `${kick(`${Y.P} → ${Y.Y}`)}${hl('Что изменилось за год')}`,
      viz: `<div class="chg" data-a="slide">${rows.map((r, i) => `<div style="--i:${i}"><b class="${r.change > 0 ? 'up' : 'dn'}">${r.change > 0 ? '↑' : '↓'} ${Math.round(Math.abs(r.change) * 100)}%</b><span>${r.label}: ${r.f(r.a)} → ${r.f(r.b)}</span></div>`).join('')}</div>` }; },
});
F('yoy-words', 'yoy', 'Слова этого года', {
  when: M => Y_(M) && Y_(M).newWords.length >= 3, prefer: ['lavender', 'butter', 'poppink'], anim: 'pop',
  body: c => { const Y = Y_(c.M);
    return { main: `${kick(`появились в ${Y.Y}`)}${hl('Слова этого года')}${chips(Y.newWords.slice(0, 6).map(x => esc(x[0])))}${Y.fadedWords.length >= 2 ? `${kick(`остались в ${Y.P}`)}${chips(Y.fadedWords.slice(0, 4).map(x => esc(x[0])), 'mut')}` : ''}`,
      foot: 'Слова, которые в этом году звучали минимум в 3 раза чаще, чем в прошлом (с поправкой на объём переписки)' }; },
});
F('yoy-who', 'yoy', 'Кто стал писать больше', {
  when: M => Y_(M) && !G_(M) && M.scope !== 'universe' && Y_(M).people.filter(p => p.a && p.b).length >= 2, prefer: ['romance', 'ocean', 'matcha'], anim: 'slide',
  body: c => { const Y = Y_(c.M), ps = Y.people.filter(p => p.a && p.b).slice(0, 4);
    const best = ps.slice().sort((p, q) => q.rb / q.ra - p.rb / p.ra)[0];
    return { main: `${kick(`${Y.P} → ${Y.Y}`)}${hl(best.rb > best.ra * 1.05 ? `${c.pm(best.sid)}${an(c, best.sid)} пишет больше: ${chgPct(best.rb / best.ra - 1)}` : 'Оба пишут примерно как раньше')}`,
      viz: hbars(ps.map(p => [an(c, p.sid), p.rb, acol(c, p.sid), `${f1(p.ra)} → ${f1(p.rb)} в день`])) }; },
});
F('yoy-people', 'yoy', 'Новые люди года', {
  when: M => Y_(M) && (G_(M) || M.scope === 'universe') && (Y_(M).newPeople.length + Y_(M).closer.length) >= 2, prefer: ['matcha', 'ocean', 'cosmos'], anim: 'slide',
  body: c => { const Y = Y_(c.M), rows = [...Y.newPeople.slice(0, 4).map(p => [an(c, p.sid), p.b, acol(c, p.sid), `новый · ${fmt(p.b)}`]), ...Y.closer.slice(0, 4).map(p => [an(c, p.sid), p.b, acol(c, p.sid), `${chgPct(p.rb / p.ra - 1)}`])].slice(0, 6);
    return { main: `${kick(`${Y.Y}`)}${hl(Y.newPeople.length ? `${Y.newPeople.length} ${plural(Y.newPeople.length, ['новый человек', 'новых человека', 'новых человек'])} в переписке` : 'С кем стали общаться больше')}`,
      viz: hbars(rows), foot: '«Новый» — не писал в прошлом году в загруженных переписках. Это не значит, что вы не были знакомы.' }; },
});

FRAMES.forEach(f => { FRAME_BY_ID[f.id] = f; });
