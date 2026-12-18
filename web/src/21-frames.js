// ═══════════════════════════ Frames (Visualization) ═══════════════════════════
// Реестр фреймов. Каждый фрейм — отдельный постер: id, глава, название, условие показа (when),
// шаблон (body), предпочтительные палитры (prefer) и тип анимации (anim). Нулевые показатели не показываются.

const CHAPTERS = [
  ['start', 'Начало', 'С чего всё началось'], ['scale', 'Масштаб', 'Сколько всего мы друг другу написали'],
  ['time', 'Время', 'Когда мы на связи'], ['rhythm', 'Ритм', 'Кто начинает и как быстро отвечает'],
  ['love', 'Любовь', 'Самые важные слова'], ['tender', 'Нежность', 'Как мы друг друга называем'],
  ['laugh', 'Смех и эмоции', 'Ахахах и всё остальное'], ['words', 'Слова', 'Наш словарь'],
  ['you', 'Вы', 'Два почерка'], ['media', 'Не только слова', 'Фото, голосовые, звонки'],
  ['story', 'История', 'Что менялось со временем'], ['final', 'Финал', ''],
];
const CH_IDX = Object.fromEntries(CHAPTERS.map((c, i) => [c[0], i]));

function fctx(M) {
  const R = M.R;
  const c = {
    M, R, people: M.people, main: M.main,
    nm: s => esc(M.names[s] || s),
    col: s => personVar(M.pidx[s] || 0),
    shp: s => SHAPES[(M.pidx[s] || 0) % SHAPES.length],
    sumP: f => sum(M.people.map(f)),
  };
  c.pm = s => `<i class="pm" style="--c:${c.col(s)}">${c.shp(s)}</i>`;
  c.by = f => Object.fromEntries(M.people.map(s => [s, f(s)]));
  return c;
}

// ── строительные блоки ──
const kick = t => `<p class="kick">${t}</p>`;
const hl = (h, cls = '') => `<h2 class="hl ${cls}" data-fit>${h}</h2>`;
const note = t => `<p class="nt">${t}</p>`;
function bigN(v, unit, f = fmt) { return `<div class="big" data-fit><span class="num" data-count="${v}" data-f="${f === f1 ? 1 : 0}">${f(v)}</span></div>${unit ? `<p class="unit">${unit}</p>` : ''}`; }
const bigT = (t, cls = '') => `<div class="big ${cls}" data-fit>${t}</div>`;
function legend(c, f, people = c.people) { return `<ul class="lg${people.length > 2 ? ' many' : ''}">${people.map(s => `<li>${c.pm(s)}<span class="ln">${c.nm(s)}</span><span class="lv">${f(s)}</span></li>`).join('')}</ul>`; }
function splitBar(c, vals) {
  const tot = sum(c.people.map(s => vals[s] || 0)) || 1;
  return `<div class="sp" data-a="grow">${c.people.filter(s => vals[s] > 0).map((s, i) => `<span style="--c:${c.col(s)};flex:${vals[s]};--i:${i}"><b>${vals[s] / tot >= 0.06 ? Math.round(vals[s] / tot * 100) + '%' : ''}</b></span>`).join('')}</div>`;
}
function vbars(vals, labels, hi, opts = {}) {
  const mx = Math.max(1, ...vals);
  return `<div class="vb${opts.cls ? ' ' + opts.cls : ''}" data-a="rise"${vals.length > 24 ? ' data-clip' : ''}>${vals.map((v, i) => `<div class="vbc${i === hi ? ' hi' : ''}" style="--i:${i}"><i style="--h:${(v / mx * 100).toFixed(1)}%"></i>${labels ? `<span>${labels[i]}</span>` : ''}</div>`).join('')}</div>`;
}
function hbars(rows, opts = {}) { // rows: [label, value, color?, extra]
  const mx = Math.max(1, ...rows.map(r => r[1]));
  return `<div class="hb" data-a="slide">${rows.map(([l, v, col, ex], i) => `<div class="hbr" style="--i:${i}"><span class="hbl">${l}</span><span class="hbt"><i style="--w:${(v / mx * 100).toFixed(1)}%;${col ? `--c:${col}` : ''}"></i></span><span class="hbv">${ex != null ? ex : fmt(v)}</span></div>`).join('')}</div>`;
}
function leaderLine(c, vals, verb, unit = '') {
  const L = leaderOf(vals);
  if (L.tie) return `Почти поровну: ${c.nm(L.a[0])} и ${c.nm(L.b[0])}`;
  if (!L.sid) return '';
  const r = L.ratio && L.ratio >= 1.1 ? ` — в ${f1(L.ratio)} раза больше` : '';
  return `${verb} ${c.pm(L.sid)}${c.nm(L.sid)}${r}${unit}`;
}
// Точки по дням: месяцы × дни (до 14 месяцев) или годы × месяцы (длинные периоды).
function dayDots(c, colorOf) {
  const R = c.R, months = monthKey(R.end) - monthKey(R.start) + 1;
  if (months <= 14) {
    let rows = '';
    for (let mk = monthKey(R.start); mk <= monthKey(R.end); mk++) {
      const y = Math.floor(mk / 12), m = mk % 12; let cells = '';
      for (let dd = 1; dd <= 31; dd++) {
        const d = dayOf(y, m, dd);
        if (dMonth(d) !== m) { cells += '<i class="d n"></i>'; continue; }
        if (d < R.start || d > R.end) { cells += '<i class="d x"></i>'; continue; }
        const [cls, col, shp] = colorOf(d);
        cells += `<i class="d ${cls}${shp ? ' s' + shp : ''}" style="${col ? `--c:${col};` : ''}--i:${dd}"></i>`;
      }
      rows += `<span class="ml">${MON[m]}</span><div class="dr">${cells}</div>`;
    }
    return `<div class="dots" data-a="pop">${rows}</div>`;
  }
  // длинный период: доля активных дней в месяце
  const y0 = dYear(R.start), y1 = dYear(R.end); let rows = '';
  for (let y = y0; y <= y1; y++) {
    let cells = '';
    for (let m = 0; m < 12; m++) {
      let act = 0, n = 0;
      for (let d = dayOf(y, m, 1); d < dayOf(y, m + 1, 1); d++) { if (d < R.start || d > R.end) continue; n++; const D = R.byDay.get(d); if (D && D.first) act++; }
      cells += n ? `<i class="d" style="--c:var(--pa);opacity:${(0.15 + 0.85 * act / n).toFixed(2)};--i:${m}" title=""></i>` : '<i class="d x"></i>';
    }
    rows += `<span class="ml">${y}</span><div class="dr m12">${cells}</div>`;
  }
  return `<div class="dots long" data-a="pop">${rows}<span></span><div class="dr m12 ax">${MON.map(x => `<span>${x}</span>`).join('')}</div></div>`;
}
const shapeIdx = (c, s) => (c.M.pidx[s] || 0) % 2 ? 'q' : '';

function wordStack(list, n = 6) {
  const mx = list.length ? list[0][1] : 1;
  return `<ol class="ws" data-a="slide">${list.slice(0, n).map(([w, v], i) => `<li style="--i:${i};--s:${(0.55 + 0.45 * Math.sqrt(v / mx)).toFixed(2)}"><span>${esc(w)}</span><b>${fmt(v)}</b></li>`).join('')}</ol>`;
}
function chips(list, cls = '') { return `<div class="chips ${cls}" data-a="pop">${list.map((w, i) => `<span style="--i:${i}">${w}</span>`).join('')}</div>`; }
function clockSvg(vals, hiFrom, hiTo) {
  const mx = Math.max(1, ...vals), r0 = 34, r1 = 96; let p = '';
  vals.forEach((v, h) => {
    const a0 = (h / 24) * 2 * Math.PI - Math.PI / 2, a1 = ((h + 1) / 24) * 2 * Math.PI - Math.PI / 2 - 0.02;
    const r = r0 + (r1 - r0) * (0.12 + 0.88 * v / mx);
    const pt = (a, rr) => `${(100 + rr * Math.cos(a)).toFixed(2)} ${(100 + rr * Math.sin(a)).toFixed(2)}`;
    const night = h >= hiFrom && h < hiTo;
    p += `<path style="--i:${h}" class="${night ? 'nh' : ''}" d="M${pt(a0, r0)} L${pt(a0, r)} A${r} ${r} 0 0 1 ${pt(a1, r)} L${pt(a1, r0)} A${r0} ${r0} 0 0 0 ${pt(a0, r0)}Z"/>`;
  });
  const lbl = [0, 6, 12, 18].map(h => { const a = (h / 24) * 2 * Math.PI - Math.PI / 2; return `<text x="${(100 + 22 * Math.cos(a)).toFixed(1)}" y="${(100 + 22 * Math.sin(a) + 3).toFixed(1)}">${h}</text>`; }).join('');
  return `<svg class="clock" viewBox="0 0 200 200" data-a="pop">${p}${lbl}</svg>`;
}
function lineSvg(series, opts = {}) { // series: [{v, partial}]
  const W = 400, H = 160, n = series.length, mx = Math.max(1e-9, ...series.map(x => x.v));
  const X = i => (n === 1 ? W / 2 : 8 + i * (W - 16) / (n - 1)), Y = v => H - 10 - (v / mx) * (H - 30);
  const pts = series.map((x, i) => `${X(i).toFixed(1)},${Y(x.v).toFixed(1)}`).join(' ');
  const dots = series.map((x, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(x.v).toFixed(1)}" r="${x.partial ? 3.5 : 4.5}" class="${x.partial ? 'pt' : ''}"/>`).join('');
  return `<svg class="line" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" data-a="draw"><polyline points="${pts}" pathLength="1"/>${dots}</svg>`;
}

// ── реестр ──
const FRAMES = [];
const F = (id, ch, title, def) => FRAMES.push(Object.assign({ id, ch, title, anim: 'fade', prefer: [] }, def));

F('cover', 'start', 'Обложка', {
  prefer: ['swiss', 'electric', 'cherry', 'midnight'], anim: 'type',
  body: c => ({ cls: 'cover', main: `${kick(`итоги ${c.M.yearLbl}`)}${bigT(esc(c.M.title), 'title')}${hl(`${fmt(c.R.total)} ${plural(c.R.total, MSGS)} · ${fmt(c.R.daysTotal)} ${plural(c.R.daysTotal, DAYS)}`, 'small')}`,
    viz: `<div class="orbs n${Math.min(4, c.main.length)}" data-a="pop">${c.main.slice(0, 4).map((s, i) => `<span style="--c:${c.col(s)};--i:${i}">${esc(first(c.M.names[s]) || '')}</span>`).join('')}</div>` }),
});
F('intro', 'start', 'Период', {
  prefer: ['paper', 'lavender', 'butter'], anim: 'type',
  body: c => {
    const R = c.R, fm = R.firstMsg;
    return { main: `${kick('о чём этот рассказ')}${hl(`С ${fdate(R.start, true)} по ${fdate(R.end, true)}`)}`,
      foot: `Первое сообщение в этом экспорте — ${fdate(fm.day, true)}, ${hm(fm.t)}. ${R.range.exportStartKnown ? '' : 'Возможно, вы общались и раньше: экспорт начинается здесь.'} Репосты в статистику не входят.` };
  },
});
F('total', 'scale', 'Сообщения', {
  prefer: ['electric', 'swiss', 'ultramarine'], anim: 'count',
  body: c => ({ main: `${kick('всего')}${bigN(c.R.total, `${plural(c.R.total, MSGS)} друг другу`)}`, viz: `${splitBar(c, c.by(s => c.R.pp[s].msgs))}${legend(c, s => fmt(c.R.pp[s].msgs))}`,
    foot: `${f1(c.R.total / Math.max(c.R.daysTotal, 1))} в день в среднем` }),
});
F('who-more', 'scale', 'Кто пишет больше', {
  when: M => M.two, prefer: ['acid', 'tangerine', 'butter'], anim: 'grow',
  body: c => {
    const vals = c.by(s => c.R.pp[s].msgs), L = leaderOf(vals);
    const grpTie = L.tie && c.M.main.length > 2;
    return { main: `${kick('кто больше пишет')}${grpTie ? bigT(`${c.nm(L.a[0])} и ${c.nm(L.b[0])}`) : L.tie ? bigT('поровну') : bigT(c.nm(L.sid))}${hl(grpTie ? 'почти поровну: разница меньше 2%' : L.tie ? 'Вы пишете одинаково много' : L.ratio >= 1.1 ? `в ${f1(L.ratio)} раза больше сообщений` : 'совсем чуть-чуть больше')}`,
      viz: `${splitBar(c, vals)}${legend(c, s => `${fmt(vals[s])} · ${fmt(c.R.pp[s].words)} слов`)}` };
  },
});
F('words', 'scale', 'Слова', {
  prefer: ['lavender', 'swiss', 'matcha'], anim: 'count',
  when: M => M.scale.words >= 100,
  body: c => { const w = c.M.scale.words, pages = Math.round(w / SCALE_CONST.wordsPerPage); return { main: `${kick('слов написано')}${bigN(w, plural(w, WORDS_F))}${hl(`≈ ${fmt(pages)} ${plural(pages, ['страница', 'страницы', 'страниц'])} книги`)}`, viz: legend(c, s => `${fmt(c.R.pp[s].words)} · ${f1(c.R.pp[s].avg_words)} в сообщении`), foot: `${fmt(w)} слов ÷ ${SCALE_CONST.wordsPerPage} слов на странице` }; },
});
F('scale', 'scale', 'Масштаб', {
  prefer: ['ink', 'midnight', 'ocean'], anim: 'slide', when: M => M.scale.rows.length >= 3,
  body: c => ({ main: `${kick('если представить')}${hl('Масштаб переписки')}`,
    viz: `<div class="sc" data-a="slide">${c.M.scale.rows.slice(0, 5).map((r, i) => `<div style="--i:${i}"><b>${r.v >= 10 ? fmt(Math.round(r.v)) : f1(r.v)}</b><span>${r.label}</span><em>${esc(r.formula)}</em></div>`).join('')}</div>` }),
});
F('forwards', 'scale', 'Репосты', {
  prefer: ['butter', 'paper'], anim: 'count', when: M => M.R.totalFwd >= 10,
  body: c => ({ main: `${kick('репосты')}${bigN(c.R.totalFwd, plural(c.R.totalFwd, ['репост', 'репоста', 'репостов']))}${hl('мы не считали их сообщениями, но они были')}`, viz: legend(c, s => fmt(c.R.pp[s].fwd)) }),
});

F('days', 'time', 'Дни на связи', {
  prefer: ['swiss', 'paper', 'midnight'], anim: 'pop',
  body: c => {
    const R = c.R, act = R.daysTotal - R.silent.length;
    return { cls: 'wide-viz', main: `${bigN(act, `${plural(act, DAYS)} из ${fmt(R.daysTotal)}`)}${kick('дни, когда мы писали друг другу')}`,
      viz: `${dayDots(c, d => { const f = R.byDay.get(d).first; return f ? ['', c.col(f), shapeIdx(c, f)] : ['e']; })}${legend(c, s => `${fmt(R.firstCnt.g(s))} ${plural(R.firstCnt.g(s), DAYS)} первым`)}`,
      foot: `Цвет — кто написал первым в этот день. Пустые — ${fmt(R.silent.length)} ${plural(R.silent.length, DAYS)} тишины. День начинается в ${pad(R.opt.dayStart)}:00.` };
  },
});
F('peak-hour', 'time', 'Час-пик', {
  prefer: ['electric', 'acid', 'tangerine'], anim: 'rise',
  body: c => {
    const H = [...Array(24).keys()].map(h => c.sumP(s => c.R.hours[s][h])), pk = H.indexOf(Math.max(...H));
    return { main: `${kick('час-пик')}${bigT(`${pad(pk)}:00`)}${hl(`чаще всего пишем с ${pad(pk)} до ${pad((pk + 1) % 24)}`)}`, viz: vbars(H, H.map((_, h) => (h % 6 ? '' : h)), pk, { cls: 'h24' }), foot: `${fmt(H[pk])} ${plural(H[pk], MSGS)} в этот час за весь период` };
  },
});
F('night', 'time', 'Ночь', {
  prefer: ['midnight', 'ultramarine', 'ink'], anim: 'pop', when: M => sum(M.people.map(s => M.R.pp[s].night)) >= 10,
  body: c => {
    const H = [...Array(24).keys()].map(h => c.sumP(s => c.R.hours[s][h])), n = c.sumP(s => c.R.pp[s].night);
    const L = leaderOf(c.by(s => c.R.pp[s].night));
    return { main: `${kick('после полуночи')}${bigN(n, `${plural(n, MSGS)} с 00:00 до 05:00`)}${hl(L.sid && c.two ? `главная сова — ${c.pm(L.sid)}${c.nm(L.sid)}` : 'ночные разговоры')}`, viz: clockSvg(H, 0, 5) };
  },
});
F('weekday', 'time', 'День недели', {
  prefer: ['matcha', 'butter', 'romance'], anim: 'rise', when: M => M.R.daysTotal >= 14,
  body: c => { const W = [...Array(7).keys()].map(i => c.sumP(s => c.R.weekday[s][i])), t = W.indexOf(Math.max(...W)); return { main: `${kick('самый разговорчивый день')}${bigT(WEEKDAYS_FULL[t])}`, viz: vbars(W, WEEKDAYS, t, { cls: 'w7' }) }; },
});
F('best-month', 'time', 'Лучший месяц', {
  prefer: ['poppink', 'lavender', 'swiss'], anim: 'rise', when: M => M.R.months.size >= 3,
  body: c => {
    const ks = [...c.R.months.keys()].sort((a, b) => a - b), v = ks.map(k => c.R.months.get(k).cnt.total()), t = v.indexOf(Math.max(...v));
    return { main: `${kick('самый болтливый месяц')}${bigT(MONTHS[ks[t] % 12])}${hl(`${fmt(v[t])} ${plural(v[t], MSGS)}${ks.length > 12 ? ` · ${Math.floor(ks[t] / 12)}` : ''}`)}`, viz: vbars(v, ks.map(k => (ks.length > 24 ? (k % 12 === 0 ? "'" + String(Math.floor(k / 12)).slice(2) : '') : MON[k % 12].slice(0, ks.length > 14 ? 1 : 3))), t, { cls: 'mo' }) };
  },
});
F('record-day', 'time', 'Рекордный день', {
  prefer: ['tangerine', 'cherry', 'acid'], anim: 'count',
  body: c => {
    let best = null; for (const [d, D] of c.R.byDay) { const n = D.cnt.total(); if (!best || n > best[1]) best = [d, n]; }
    const D = c.R.byDay.get(best[0]);
    return { main: `${kick('рекордный день')}${bigT(fdate(best[0]))}${hl(`${fmt(best[1])} ${plural(best[1], MSGS)} за один день`)}`, viz: legend(c, s => fmt(D.cnt.g(s))), foot: `${WEEKDAYS_FULL[dWeekday(best[0])]}, ${dYear(best[0])}` };
  },
});

F('first-daily', 'rhythm', 'Кто пишет первым', {
  when: M => M.two, prefer: ['romance', 'swiss', 'lavender'], anim: 'grow',
  body: c => { const v = c.by(s => c.R.firstCnt.g(s)); return { main: `${kick('кто пишет первым каждый день')}${hl(leaderLine(c, v, 'Чаще первым пишет'))}`, viz: `${splitBar(c, v)}${legend(c, s => `${fmt(v[s])} ${plural(v[s], DAYS)}`)}`, foot: 'Первое сообщение после начала дня' }; },
});
F('daily-winner', 'rhythm', 'Кто больше за день', {
  when: M => M.two && M.R.daysTotal <= 430, prefer: ['paper', 'swiss'], anim: 'pop',
  body: c => {
    const R = c.R, lead = leaderOf(c.by(s => R.winCnt.g(s)));
    return { cls: 'wide-viz', main: `${kick('кто больше писал каждый день')}${hl(lead.sid ? `${c.pm(lead.sid)}${c.nm(lead.sid)} — ${fmt(R.winCnt.g(lead.sid))} ${plural(R.winCnt.g(lead.sid), DAYS)}` : 'поровну')}`,
      viz: `${dayDots(c, d => { const w = R.byDay.get(d).winner; return !w ? ['e'] : w === 'tie' ? ['t'] : ['', c.col(w), shapeIdx(c, w)]; })}${legend(c, s => `${fmt(R.winCnt.g(s))}`)}`, foot: R.winCnt.g('tie') ? `${fmt(R.winCnt.g('tie'))} ${plural(R.winCnt.g('tie'), DAYS)} — ничья` : '' };
  },
});
F('reply-speed', 'rhythm', 'Скорость ответа', {
  when: M => M.two && M.main.every(s => M.R.replyTimes[s].length >= 10), prefer: ['acid', 'electric'], anim: 'count',
  body: c => ({ main: `${kick('медиана ответа')}${hl('как быстро мы отвечаем')}`, viz: `<div class="duo">${c.main.slice(0, 4).map(s => `<div>${c.pm(s)}<b data-fit>${fmtDur(median(c.R.replyTimes[s]))}</b><span>${c.nm(s)}</span></div>`).join('')}</div>`, foot: 'Медиана: половина ответов быстрее, половина — медленнее. Паузы длиннее 6 часов не учитываются.' }),
});
F('streak', 'rhythm', 'Серия', {
  prefer: ['cherry', 'ultramarine', 'ink'], anim: 'pop', when: M => M.R.bestStreak[0] >= 3,
  body: c => { const [n, r] = c.R.bestStreak; return { main: `${bigN(n, `${plural(n, DAYS)} подряд`)}${kick('самая длинная серия без пропусков')}`, viz: `<div class="tally" data-a="pop">${Array.from({ length: Math.min(n, 140) }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div>`, foot: `${fdate(r[0], true)} — ${fdate(r[1], true)}` }; },
});
F('silence', 'rhythm', 'Тишина', {
  prefer: ['monolight', 'paper', 'ocean'], anim: 'fade', when: M => M.R.longestGap[0] >= 12 * HOUR,
  body: c => { const [g, a, b] = c.R.longestGap; return { main: `${kick('самая долгая пауза')}${bigT(fmtDur(g / 1000))}`, foot: `${dm(a)} ${hm(a)} → ${dm(b)} ${hm(b)}. Потом снова на связи.` }; },
});
F('conversation', 'rhythm', 'Самый длинный разговор', {
  prefer: ['butter', 'poppink'], anim: 'count', when: M => M.R.biggestConv && M.R.biggestConv[3] >= 30,
  body: c => { const b = c.R.biggestConv; return { main: `${kick('самый длинный разговор')}${bigN(b[3], `${plural(b[3], MSGS)} без перерыва`)}`, foot: `${fdate(Math.floor(b[0] / DAY), true)} · ${fmtDur((b[1] - b[0]) / 1000)} · пауза не дольше ${c.R.opt.gapMinutes} мин` }; },
});
F('starter', 'rhythm', 'Кто начинает разговор', {
  when: M => M.two && M.R.convs.length >= 10, prefer: ['matcha', 'lavender'], anim: 'grow',
  body: c => { const v = c.by(s => c.R.convStart.g(s)); return { main: `${kick('кто начинает разговор после паузы')}${hl(leaderLine(c, v, 'Чаще начинает'))}`, viz: `${splitBar(c, v)}${legend(c, s => fmt(v[s]))}`, foot: `${fmt(c.R.convs.length)} разговоров; разговор — без пауз дольше ${c.R.opt.gapMinutes} мин` }; },
});

F('love-total', 'love', 'Признания', {
  prefer: ['cherry', 'romance', 'poppink'], anim: 'count', when: M => sum(M.people.map(s => M.R.pp[s].love_msgs)) >= 1,
  body: c => { const v = c.by(s => c.R.pp[s].love_msgs), n = sum(Object.values(v)); return { main: `${kick('признания в любви')}${bigN(n, plural(n, ['раз «люблю тебя»', 'раза «люблю тебя»', 'раз «люблю тебя»']))}${c.two ? hl(leaderLine(c, v, 'Чаще признаётся')) : ''}`, viz: c.two ? `${splitBar(c, v)}${legend(c, s => fmt(v[s]))}` : '' }; },
});
F('love-first', 'love', 'Первое «люблю»', {
  prefer: ['romance', 'burgundy'], anim: 'type', when: M => !!M.R.firsts.love,
  body: c => { const f = c.R.firsts.love; return { main: `${kick('первое «люблю» за период')}${bigT(fdate(f.day))}${hl(`${c.pm(f.sid)}${c.nm(f.sid)}, ${hm(f.t)}`, 'serif')}`, foot: 'Это первое признание в выбранном периоде экспорта, а не обязательно первое вообще.' }; },
});
F('love-days', 'love', 'Календарь любви', {
  prefer: ['poppink', 'cherry'], anim: 'pop', when: M => M.R.loveDays.size >= 5,
  body: c => { const R = c.R; return { cls: 'wide-viz', main: `${bigN(R.loveDays.size, `${plural(R.loveDays.size, DAYS)} с признанием`)}${kick('дни, когда звучало «люблю»')}`, viz: dayDots(c, d => (R.loveDays.g(d) ? ['', 'var(--ac)'] : ['e'])) }; },
});
F('love-types', 'love', 'Как мы считали любовь', {
  prefer: ['paper', 'romance'], anim: 'slide', when: M => sum(M.people.map(s => M.R.pp[s].love_ambiguous + M.R.pp[s].love_negated + M.R.pp[s].love_other)) >= 3,
  body: c => {
    const t = k => c.sumP(s => c.R.pp[s]['love_' + k]);
    return { main: `${kick('честный подсчёт')}${hl('Не каждое «люблю» — признание')}`, viz: hbars([['признания', t('love'), 'var(--pa)'], ['неоднозначные', t('ambiguous'), 'var(--mut)'], ['«не люблю…»', t('negated'), 'var(--mut)'], ['«люблю пиццу»', t('other'), 'var(--pb)']]), foot: 'В итог идут только признания: «люблю тебя», «обожаю тебя», «ily». Остальное — отдельно.' };
  },
});

F('cute-word', 'tender', 'Милое слово года', {
  prefer: ['romance', 'butter', 'lavender'], anim: 'type', when: M => sum(M.people.map(s => M.R.pp[s].cute)) >= 5,
  body: c => {
    const tot = new Counter(); c.people.forEach(s => c.R.cuteBy[s].forEach((v, k) => tot.inc(k, v)));
    const [w, n] = tot.most(1)[0];
    return { main: `${kick('милое слово года')}${bigT(`«${esc(w)}»`, 'serif')}${hl(`${fmt(n)} ${plural(n, TIMES)}`)}`, viz: wordStack(tot.most(6).slice(1), 5), foot: 'Все формы вместе: «котик», «котёнок», «котя» → котик' };
  },
});
F('cute-who', 'tender', 'Как мы называем друг друга', {
  prefer: ['lavender', 'matcha'], anim: 'slide', when: M => M.two && M.main.every(s => M.R.cuteBy[s].total() >= 3),
  body: c => ({ main: `${kick('как мы называем друг друга')}${hl(leaderLine(c, c.by(s => c.R.pp[s].cute), 'Ласковее —'))}`, viz: `<div class="cols">${c.main.slice(0, 3).map(s => `<div><p class="ph">${c.pm(s)}${c.nm(s)}</p>${wordStack(c.R.cuteBy[s].most(4), 4)}</div>`).join('')}</div>` }),
});
F('hearts', 'tender', 'Сердечки', {
  prefer: ['cherry', 'poppink'], anim: 'pop', when: M => sum(M.people.map(s => M.R.pp[s].hearts)) >= 10,
  body: c => {
    const n = c.sumP(s => c.R.pp[s].hearts), tot = new Counter();
    c.people.forEach(s => c.R.emojiBy[s].forEach((v, e) => { if (HEARTS.has(first(e))) tot.inc(e, v); }));
    return { main: `${kick('сердечки и поцелуи')}${bigN(n, plural(n, ['сердечко', 'сердечка', 'сердечек']))}`, viz: `<div class="emo" data-a="pop">${tot.most(5).map(([e, v], i) => `<span style="--i:${i}">${esc(e)}<b>${fmt(v)}</b></span>`).join('')}</div>` };
  },
});
F('rituals', 'tender', 'Ритуалы', {
  prefer: ['ocean', 'midnight', 'butter'], anim: 'count', when: M => sum(M.people.map(s => M.R.ritualBy[s].g('доброе утро') + M.R.ritualBy[s].g('спокойной ночи'))) >= 5,
  body: c => { const g = k => c.sumP(s => c.R.ritualBy[s].g(k)); return { main: `${kick('ритуалы')}<div class="two"><div>${bigN(g('доброе утро'), '«доброе утро»')}</div><div>${bigN(g('спокойной ночи'), '«спокойной ночи»')}</div></div>`, viz: hbars(['целую', 'обнимаю', 'спасибо', 'прости'].map(k => [`«${k}»`, g(k)]).filter(r => r[1] > 0)) }; },
});
F('miss', 'tender', 'Скучаю', {
  prefer: ['ultramarine', 'burgundy'], anim: 'count', when: M => sum(M.people.map(s => M.R.ritualBy[s].g('скучаю'))) >= 5,
  body: c => { const v = c.by(s => c.R.ritualBy[s].g('скучаю')), n = sum(Object.values(v)); return { main: `${bigN(n, `${plural(n, TIMES)} «скучаю»`)}${c.two ? hl(leaderLine(c, v, 'Чаще скучает'), 'serif') : ''}`, viz: c.two ? legend(c, s => fmt(v[s])) : '' }; },
});

F('laugh', 'laugh', 'Смех', {
  prefer: ['acid', 'butter', 'tangerine'], anim: 'count', when: M => sum(M.people.map(s => M.R.pp[s].laugh_msgs)) >= 5,
  body: c => {
    const v = c.by(s => c.R.pp[s].laugh_msgs), n = sum(Object.values(v)), ll = c.R.longestLaugh;
    return { main: `${kick('ахахах')}${bigN(n, `${plural(n, TIMES)} смеялись`)}${c.two ? hl(leaderLine(c, c.by(s => c.R.pp[s].laugh_msgs / Math.max(c.R.pp[s].msgs, 1)), 'Чаще смеётся')) : ''}`,
      viz: ll[1] ? `<div class="laughline" data-fit>${esc(ll[0].slice(0, 40))}</div>` : '', foot: ll[1] ? `Самый длинный смех — ${ll[0].length} букв, ${c.nm(ll[1])}` : '' };
  },
});
F('emotions', 'laugh', 'Эмоциональная палитра', {
  prefer: ['paper', 'ink', 'swiss'], anim: 'grow', when: M => M.emo.total >= 30,
  body: c => ({ main: `${kick('эмоциональная палитра')}${hl(`больше всего — ${esc(c.M.emo.rows[0].k)}`)}`,
    viz: `<div class="pal" data-a="grow">${c.M.emo.rows.slice(0, 7).map((r, i) => `<span style="--c:${r.color};flex:${r.share};--i:${i}"></span>`).join('')}</div><ul class="pl">${c.M.emo.rows.slice(0, 7).map(r => `<li><i style="--c:${r.color}"></i>${esc(r.k)}<b>${pct(r.share * 100)}</b></li>`).join('')}</ul>`,
    foot: 'Доли явных слов и эмодзи («ура», «бесит», 😢). Это не диагноз и не оценка чувств.' }),
});
F('emoji', 'laugh', 'Эмодзи', {
  prefer: ['lavender', 'butter', 'acid'], anim: 'pop', when: M => sum(M.people.map(s => M.R.pp[s].emoji)) >= 20,
  body: c => { const tot = new Counter(); c.people.forEach(s => c.R.emojiBy[s].forEach((v, e) => tot.inc(e, v))); const n = tot.total(); return { main: `${kick('эмодзи')}${bigN(n, 'эмодзи')}`, viz: `<div class="emo" data-a="pop">${tot.most(8).map(([e, v], i) => `<span style="--i:${i}">${esc(e)}<b>${fmt(v)}</b></span>`).join('')}</div>` }; },
});
F('questions', 'laugh', 'Вопросы', {
  prefer: ['electric', 'swiss'], anim: 'count', when: M => sum(M.people.map(s => M.R.pp[s].questions)) >= 10,
  body: c => { const v = c.by(s => c.R.pp[s].questions), n = sum(Object.values(v)), tq = c.R.questionMsgs.most(1)[0]; return { main: `${kick('почемучки')}${bigN(n, plural(n, ['вопрос', 'вопроса', 'вопросов']))}${c.two ? hl(leaderLine(c, v, 'Чаще спрашивает')) : ''}`, foot: tq && tq[1] >= 3 && c.M.quotes ? `Самый частый: «${esc(tq[0])}» — ${fmt(tq[1])} ${plural(tq[1], TIMES)}` : '' }; },
});

F('word-of-year', 'words', 'Слово года', {
  prefer: ['swiss', 'acid', 'electric'], anim: 'type', when: M => M.words.total.size >= 5,
  body: c => { const top = c.M.words.total.most(6); return { main: `${kick(`слово ${c.M.yearLbl}`)}${bigT(esc(top[0][0]))}${hl(`${fmt(top[0][1])} ${plural(top[0][1], TIMES)}`)}`, viz: wordStack(top.slice(1), 5), foot: c.M.lemma ? 'Формы слова объединены. Служебные слова не считаются.' : 'Служебные слова, «ну», «вот», «типа» не считаются.' }; },
});
F('top-words', 'words', 'Наш словарь', {
  prefer: ['paper', 'matcha', 'lavender'], anim: 'slide', when: M => M.words.total.size >= 10,
  body: c => ({ main: `${kick('чаще всего мы пишем')}`, viz: `<div class="cloud" data-a="pop">${c.M.words.total.most(14).map(([w, v], i, a) => `<span style="--i:${i};--s:${(0.5 + 0.5 * Math.sqrt(v / a[0][1])).toFixed(2)}">${esc(w)}</span>`).join(' ')}</div>` }),
});
F('characteristic', 'words', 'Характерные слова', {
  prefer: ['ink', 'midnight'], anim: 'slide', when: M => M.two && M.main.every(s => characteristic(M.R, s, M.lemma, 3).length >= 3),
  body: c => ({ main: `${kick('слова, которые выдают автора')}${hl('У каждого — свои словечки')}`, viz: `<div class="cols">${c.main.slice(0, 3).map(s => `<div><p class="ph">${c.pm(s)}${c.nm(s)}</p>${chips(characteristic(c.R, s, c.M.lemma, 5).map(x => esc(x[0])))}</div>`).join('')}</div>`, foot: 'Log-Odds: слово у человека встречается заметно чаще, чем у собеседника, с поправкой на объём текста' }),
});
F('phrases', 'words', 'Фразочки', {
  prefer: ['butter', 'poppink', 'romance'], anim: 'slide', when: M => M.R.phrases.length >= 3,
  body: c => ({ main: `${kick('фразочки')}${hl(`«${esc(c.R.phrases[0][0])}»`, 'serif')}`, viz: wordStack(c.R.phrases.slice(1, 6).map(([p, v]) => [`«${p}»`, v]), 5) }),
});
F('fillers', 'words', 'Слова-паразиты', {
  prefer: ['tangerine', 'acid'], anim: 'slide', when: M => sum(M.people.map(s => M.R.pp[s].fillers)) >= 10,
  body: c => {
    const tot = new Counter(); c.people.forEach(s => c.R.fillerBy[s].forEach((v, k) => tot.inc(k, v)));
    const [w, n] = tot.most(1)[0], L = leaderOf(c.by(s => c.R.pp[s].fillers / Math.max(c.R.pp[s].words, 1)));
    return { main: `${kick('слово-паразит года')}${bigT(`«${esc(w)}»`)}${hl(`${fmt(n)} ${plural(n, TIMES)}`)}`, viz: c.two && L.sid ? legend(c, s => `${f1(c.R.pp[s].fillers / Math.max(c.R.pp[s].words, 1) * 100)} на 100 слов`) : '', foot: 'Список паразитов можно поменять в настройках' };
  },
});
F('couple-language', 'words', 'Язык пары', {
  prefer: ['lavender', 'romance', 'matcha'], anim: 'pop', when: M => M.couple && (M.couple.words.length + M.couple.phrases.length) >= 3,
  body: c => { const C = c.M.couple; return { main: `${kick('язык пары')}${hl('У каждой пары свой язык', 'serif')}`, viz: chips([...C.words.slice(0, 6).map(x => esc(x.w)), ...C.phrases.slice(0, 4).map(x => `«${esc(x.w)}»`)], 'xl'), foot: 'Слова и фразы, которые часто пишете вы оба и которые редки в общем русском языке. Мы не утверждаем, что вы их придумали.' }; },
});
F('grammar', 'words', 'Грамотность', {
  prefer: ['paper', 'swiss'], anim: 'count', when: M => M.two && M.main.every(s => !M.R.grammar[s].lowData),
  body: c => { const G = c.R.grammar, L = leaderOf(c.by(s => G[s].score)); return { main: `${kick('аккуратность письма · эвристика')}${hl(L.sid ? `аккуратнее пишет ${c.pm(L.sid)}${c.nm(L.sid)}` : 'ничья')}`, viz: `<div class="duo">${c.main.slice(0, 4).map(s => `<div>${c.pm(s)}<b data-count="${G[s].score}">${G[s].score}</b><span>${c.nm(s)} · ${f1(G[s].err_per1000)} ошибок на 1000 слов</span></div>`).join('')}</div>`, foot: 'Частые ошибки по словарю и запятые перед союзами. Сленг и строчные буквы — стиль, не ошибки. Это не диктант.' }; },
});

FRAMES.push({ id: 'fingerprint', ch: 'you', title: 'Речевой отпечаток', multi: M => M.main.slice(0, 4), prefer: ['ink', 'midnight', 'ocean', 'ultramarine'], anim: 'slide',
  when: (M, s) => M.R.pp[s].text_msgs >= 30,
  body: (c, s) => {
    const p = c.M.fp[s];
    const rows = [['слов в сообщении', f1(p.avgWords)], ['сообщений подряд', f1(p.burst)], ['пик активности', `${pad(p.peakHour)}:00`],
      p.reply != null ? ['отвечает за', fmtDur(p.reply)] : null, p.emoji[0] ? ['любимый эмодзи', esc(p.emoji[0][0])] : null,
      p.laugh ? ['смеётся так', esc(p.laugh[0].slice(0, 14))] : null, p.greeting ? ['здоровается', `«${esc(p.greeting[0])}»`] : null,
      p.filler ? ['паразит', `«${esc(p.filler[0])}»`] : null].filter(Boolean).slice(0, 6);
    return { main: `${kick('речевой отпечаток')}${bigT(`${c.pm(s)}${c.nm(s)}`)}${p.archetype ? hl(`${esc(p.archetype.name)} <span class="mut">— ${esc(p.archetype.why.toLowerCase())}</span>`) : ''}`,
      viz: `<dl class="fpg" data-a="slide">${rows.map(([k, v], i) => `<div style="--i:${i}"><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>${p.words.length ? chips(p.words.slice(0, 5).map(x => esc(x[0]))) : ''}` };
  } });
F('sync', 'you', 'Синхронность', {
  prefer: ['lavender', 'electric'], anim: 'count', when: M => M.sync && !M.sync.lowData,
  body: c => { const S = c.M.sync; return { main: `${kick('синхронность')}${bigN(S.index, '% похожести манеры письма')}`, viz: hbars([['общие слова (Жаккар)', S.jaccard * 100, null, pct(S.jaccard * 100)], ['частоты слов (косинус)', S.cosine * 100, null, pct(S.cosine * 100)], ['длина сообщений', S.style.length * 100, null, pct(S.style.length * 100)], ['время активности', S.hourSim * 100, null, pct(S.hourSim * 100)]]), foot: 'Сходство словаря и привычек письма. Не психологическая совместимость.' }; },
});
F('venn', 'you', 'Общие слова', {
  prefer: ['swiss', 'paper', 'romance'], anim: 'pop', when: M => M.two && M.sync && !M.sync.lowData && M.sync.shared.length >= 3,
  body: c => {
    const [a, b] = c.main, oa = characteristic(c.R, a, c.M.lemma, 3).map(x => esc(x[0])), ob = characteristic(c.R, b, c.M.lemma, 3).map(x => esc(x[0]));
    const sh = c.M.sync.shared.slice(0, 4).map(esc);
    return { main: `${kick('общие и личные слова')}`, viz: `<div class="venn" data-a="pop"><i class="ca" style="--c:${c.col(a)}"></i><i class="cb" style="--c:${c.col(b)}"></i><div class="va">${oa.join('<br>')}</div><div class="vs">${sh.join('<br>')}</div><div class="vb2">${ob.join('<br>')}</div></div>${legend(c, () => '', [a, b])}` };
  },
});

F('photos', 'media', 'Фото', {
  prefer: ['ink', 'monolight', 'paper'], anim: 'slide', when: M => sum(M.people.map(s => M.R.pp[s].media_photo)) >= 5,
  body: c => { const n = c.sumP(s => c.R.pp[s].media_photo); return { main: `${kick('фотоплёнка')}${bigN(n, plural(n, ['фотография', 'фотографии', 'фотографий']))}`, viz: `<div class="film" data-a="slide">${Array.from({ length: 8 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div>${legend(c, s => fmt(c.R.pp[s].media_photo))}` }; },
});
F('voice', 'media', 'Голосовые', {
  prefer: ['ocean', 'electric', 'midnight'], anim: 'rise', when: M => sum(M.people.map(s => M.R.pp[s].media_voice_message + M.R.pp[s].media_video_message)) >= 5,
  body: c => {
    const n = c.sumP(s => c.R.pp[s].media_voice_message), k = c.sumP(s => c.R.pp[s].media_video_message), dur = c.sumP(s => c.R.pp[s].dur_voice_message + c.R.pp[s].dur_video_message);
    const ks = [...c.R.months.keys()].sort((a, b) => a - b), v = ks.map(x => c.R.months.get(x).voice.total());
    return { main: `${kick('голосовые и кружочки')}${bigT(fmtDur(dur))}${hl(`${fmt(n)} голосовых · ${fmt(k)} кружков`)}`, viz: `<div class="wave">${vbars(v.length > 2 ? v : [3, 5, 8, 5, 9, 4, 7, 3], null, -1, { cls: 'wv' })}</div>`, foot: 'Длительность — из данных экспорта' };
  },
});
F('calls', 'media', 'Звонки', {
  prefer: ['tangerine', 'butter'], anim: 'count', when: M => M.R.calls.count >= 3,
  body: c => ({ main: `${kick('звонки')}${bigN(c.R.calls.count, plural(c.R.calls.count, ['звонок', 'звонка', 'звонков']))}${hl(`${fmtDur(c.R.calls.dur)} разговоров`)}`, foot: c.R.calls.missed ? `Пропущено или сброшено: ${fmt(c.R.calls.missed)}` : '' }),
});
F('stickers', 'media', 'Стикеры', {
  prefer: ['acid', 'poppink'], anim: 'pop', when: M => sum(M.people.map(s => M.R.pp[s].stickers)) >= 10,
  body: c => { const tot = new Counter(); c.people.forEach(s => c.R.stickerBy[s].forEach((v, e) => tot.inc(e, v))); const n = c.sumP(s => c.R.pp[s].stickers); return { main: `${kick('стикеры')}${bigN(n, plural(n, ['стикер', 'стикера', 'стикеров']))}`, viz: `<div class="emo" data-a="pop">${tot.most(5).map(([e, v], i) => `<span style="--i:${i}">${esc(e)}<b>${fmt(v)}</b></span>`).join('')}</div>`, foot: 'По эмодзи, привязанному к стикеру' }; },
});

F('topics', 'story', 'Темы', {
  prefer: ['paper', 'butter', 'matcha'], anim: 'rise', when: M => M.topics.rows.length >= 3 && M.topics.rows[0].n >= 10,
  body: c => { const rows = c.M.topics.rows.slice(0, 8), mx = rows[0].n; return { main: `${kick('о чём мы говорим')}${hl(`чаще всего — ${esc(rows[0].k.toLowerCase())}`)}`, viz: `<div class="spines" data-a="rise">${rows.map((r, i) => `<div style="--i:${i};--h:${(35 + 65 * r.n / mx).toFixed(0)}%"><span>${esc(r.k)}</span><b>${fmt(r.n)}</b></div>`).join('')}</div>`, foot: `${pct(c.M.topics.untagged * 100)} сообщений без явной темы — их никуда не приписываем` }; },
});
F('evolution', 'story', 'По месяцам', {
  prefer: ['ultramarine', 'ink', 'electric'], anim: 'draw', when: M => M.evo.length >= 3,
  body: c => { const e = c.M.evo, t = e.reduce((a, x) => (x.perDay.msgs > a.perDay.msgs ? x : a), e[0]); return { main: `${kick('сообщений в день по месяцам')}${hl(`пик — ${esc(t.label)}: ${f1(t.perDay.msgs)} в день`)}`, viz: `${lineSvg(e.map(x => ({ v: x.perDay.msgs, partial: x.partial })))}<div class="ax">${e.map((x, i) => `<span>${i % Math.ceil(e.length / 12) ? '' : MON[x.k % 12]}</span>`).join('')}</div>`, foot: e.some(x => x.partial) ? 'Неполные месяцы отмечены маленькой точкой: значения нормированы на день.' : 'Значения нормированы на день, чтобы месяцы разной длины можно было сравнить.' }; },
});
F('timeline', 'story', 'История', {
  prefer: ['romance', 'paper', 'lavender'], anim: 'slide', when: M => M.tl.length >= 3,
  body: c => ({ main: `${kick('история')}`, viz: `<ol class="tl" data-a="slide">${c.M.tl.slice(0, 7).map((e, i) => `<li style="--i:${i}"><time>${e.day != null ? fdate(e.day, true) : ''}</time><b>${esc(e.title)}</b>${e.text ? `<span>${esc(e.text)}</span>` : ''}</li>`).join('')}</ol>` }),
});
F('changes', 'story', 'Как всё изменилось', {
  prefer: ['acid', 'swiss', 'electric'], anim: 'slide', when: M => !!M.cmp && !M.yoy,
  body: c => {
    const C = c.M.cmp, lbl = { msgs: 'сообщений в день', words: 'слов в день', love: 'признаний', laugh: 'смеха', cute: 'нежностей', night: 'ночных сообщений', voice: 'голосовых' };
    const rows = C.metrics.filter(m => m.change != null && Math.abs(m.change) >= 0.05).slice(0, 5);
    return { main: `${kick(`${esc(C.A.label)} → ${esc(C.B.label)}`)}${hl('Как всё изменилось')}`,
      viz: `<div class="chg" data-a="slide">${rows.map((m, i) => `<div style="--i:${i}"><b class="${m.change > 0 ? 'up' : 'dn'}">${m.change > 0 ? '↑' : '↓'} ${Math.round(Math.abs(m.change) * 100)}%</b><span>${lbl[m.k]}</span></div>`).join('') || '<p>почти ничего — стабильность</p>'}</div>${C.appeared.length ? `<p class="kick">новые слова</p>${chips(C.appeared.slice(0, 5).map(x => esc(x[0])))}` : ''}`,
      foot: 'В пересчёте на день, чтобы периоды разной длины были сравнимы' };
  },
});
F('memory', 'story', 'В этот день', {
  prefer: ['romance', 'burgundy', 'paper'], anim: 'type', when: M => M.quotes && (M.mem.onThisDay.length || M.mem.love.length),
  body: c => {
    const otd = c.M.mem.onThisDay.length, m = otd ? c.M.mem.onThisDay[0] : c.M.mem.love[0];
    return { main: `${kick(otd ? 'в этот день' : 'из нашей переписки')}<blockquote class="qt" data-fit>${esc(snippet(m.text, 220))}</blockquote>${hl(`${c.pm(m.sid)}${c.nm(m.sid)}, ${fdate(m.day, true)}`, 'small')}`, foot: 'Сообщения можно скрыть во вкладке «Воспоминания»' };
  },
});
FRAMES.push({ id: 'metric', ch: 'story', title: 'Своя метрика', multi: M => M.metrics.map(m => m.def.id), prefer: ['butter', 'acid', 'lavender'], anim: 'count',
  when: (M, id) => { const m = M.metrics.find(x => x.def.id === id); return !!m && m.total > 0 && m.def.frame !== false; },
  body: (c, id) => { const m = c.M.metrics.find(x => x.def.id === id); return { main: `${kick(esc(m.def.name))}${bigN(m.total, m.def.count === 'messages' ? plural(m.total, MSGS) : plural(m.total, TIMES))}${c.two ? hl(leaderLine(c, m.vals, 'Больше всех —')) : ''}`, viz: c.two ? legend(c, s => fmt(m.per[s])) : '', foot: 'Своя метрика' }; } });

F('final', 'final', 'Финал', {
  prefer: ['swiss', 'cherry', 'electric', 'midnight'], anim: 'type',
  body: c => {
    const R = c.R, love = c.sumP(s => R.pp[s].love_msgs), laugh = c.sumP(s => R.pp[s].laugh_msgs);
    const lines = [[R.total, plural(R.total, MSGS)], [R.daysTotal - R.silent.length, `${plural(R.daysTotal - R.silent.length, DAYS)} на связи`], [love, plural(love, ['признание', 'признания', 'признаний'])], [laugh, `${plural(laugh, TIMES)} смеялись`]].filter(x => x[0] > 0);
    return { cls: 'final', main: `${kick(`итоги ${c.M.yearLbl}`)}<div class="fl" data-a="slide">${lines.map(([v, t], i) => `<p style="--i:${i}"><b data-count="${v}">${fmt(v)}</b> ${t}</p>`).join('')}</div>${hl(esc(c.M.final), 'serif')}` };
  },
});

// Текстовый слайд из конструктора.
const TEXT_FRAME = { id: 'text', ch: 'final', title: 'Текст', prefer: ['paper', 'swiss'], anim: 'type',
  body: (c, _, it) => ({ cls: 'textf', main: `${it.kicker ? kick(esc(it.kicker)) : ''}${hl(esc(it.text || 'Ваш текст'), 'serif xl')}` }) };
// Переходный типографический фрейм главы.
const CHAPTER_FRAME = { id: 'chapter', title: 'Глава', anim: 'type', prefer: ['ink', 'electric', 'cherry', 'acid', 'ultramarine', 'midnight'],
  body: (c, key) => { const i = CH_IDX[key], ch = CHAPTERS[i]; return { cls: 'chap', main: `<div class="chn">${pad(i + 1)}</div>${bigT(esc(ch[1]))}${ch[2] ? hl(esc(ch[2]), 'serif small') : ''}` }; } };
const FRAME_BY_ID = Object.fromEntries(FRAMES.map(f => [f.id, f]));

// Полный список доступных кадров (с учётом условий), в порядке сценария.
function availableItems(M, withChapters = true) {
  const out = [];
  for (const [key] of CHAPTERS) {
    if (typeof relOk === 'function' && !relOk(M, key)) continue;
    const items = [];
    for (const f of FRAMES.filter(x => x.ch === key)) {
      if (f.multi) { for (const arg of f.multi(M)) if (!f.when || f.when(M, arg)) items.push({ id: f.id, arg, key: `${f.id}:${arg}` }); }
      else if (!f.when || f.when(M)) items.push({ id: f.id, key: f.id });
    }
    if (!items.length) continue;
    if (withChapters && key !== 'start' && key !== 'final') out.push({ id: 'chapter', arg: key, key: `chapter:${key}` });
    out.push(...items);
  }
  return out;
}
function frameTitle(M, it) {
  if (it.title) return it.title;
  if (it.id === 'chapter') return `Глава: ${CHAPTERS[CH_IDX[it.arg]][1]}`;
  if (it.id === 'text') return 'Текстовый слайд';
  const f = FRAME_BY_ID[it.id];
  if (!f) return it.id;
  if (it.id === 'fingerprint') return `${f.title}: ${M.names[it.arg] || ''}`;
  if (it.id === 'metric') { const m = M.metrics.find(x => x.def.id === it.arg); return `${f.title}: ${m ? m.def.name : ''}`; }
  return f.title;
}
function frameDef(it) { return it.id === 'chapter' ? CHAPTER_FRAME : it.id === 'text' ? TEXT_FRAME : FRAME_BY_ID[it.id]; }
// Проверка: кадр ещё доступен на текущих данных (после смены периода часть кадров может исчезнуть).
function itemValid(M, it) {
  if (it.id === 'chapter') return !!CHAPTERS[CH_IDX[it.arg]];
  if (it.id === 'text') return true;
  const f = FRAME_BY_ID[it.id]; if (!f) return false;
  if (f.multi) return f.multi(M).some(a => String(a) === String(it.arg)) && (!f.when || f.when(M, it.arg));
  return !f.when || f.when(M);
}

// HTML одного кадра. o: {fmt, pal, comp, i, n}
function renderFrame(M, it, o) {
  const def = frameDef(it), c = fctx(M);
  let b;
  try { b = def.body(c, it.arg, it); } catch (e) { b = { main: hl('Не удалось построить кадр'), foot: esc(e.message) }; }
  const p = palette(o.pal), chKey = it.id === 'chapter' ? it.arg : def.ch, chI = CH_IDX[chKey];
  const title = it.title ? esc(it.title) : '';
  const fmtC = FORMATS[o.fmt] || FORMATS['916'];
  return `<section class="fr fmt-${o.fmt} cmp-${o.comp || 'auto'} ${b.cls || ''} f-${def.id}" data-anim="${def.anim}" style="${palStyle(p)};width:${fmtC.w}px;height:${fmtC.h}px">
<header class="fh"><span>${chI != null ? `${pad(chI + 1)} · ${esc(CHAPTERS[chI][1])}` : ''}</span><span class="brand">${esc(M.title)}</span><span>${o.n ? `${pad(o.i + 1)}/${pad(o.n)}` : ''}</span></header>
<div class="fb">${title ? `<p class="ut">${title}</p>` : ''}<div class="lead">${b.main || ''}</div>${b.viz ? `<div class="viz">${b.viz}</div>` : ''}</div>
<footer class="ff">${b.foot ? `<span>${b.foot}</span>` : '<span></span>'}<span class="mk">между нами · ${esc(M.yearLbl)}</span></footer></section>`;
}
