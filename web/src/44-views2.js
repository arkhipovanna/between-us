// ═══════════════════════════ Вкладки v2.1 ═══════════════════════════
const an2 = (M, s) => esc((M.allNames && M.allNames[s]) || M.names[s] || s);
// имя с аватаркой (в обезличенном виде цвет остаётся, буква — из подписи)
const anA = (M, s) => `<span class="wa">${avatar((M.allNames && M.allNames[s]) || M.names[s] || s, (Imp.S.people.get(s) ? [...Imp.S.people.get(s).ids].sort()[0] : s), 24)}${an2(M, s)}</span>`;
const nd = v => (v === NO_DATA ? `<span class="nd">${NO_DATA}</span>` : typeof v === 'number' ? fmt(v) : esc(v));
const dIso = t => new Date(t).toISOString().slice(0, 10);

Object.assign(VIEWS, {
  history(v) {
    const M = state.M, s = M.soc, h = s.hist, P = s.platforms;
    let html = block('История переписки', rowsTable(['', ''], [
      ['Первое сообщение', `${fdate(h.first.day, true)}, ${hm(h.first.t)} · ${an2(M, h.first.sid)}`], ['Последнее сообщение', `${fdate(h.last.day, true)}, ${hm(h.last.t)}`],
      ['Продолжительность', `${fmt(h.spanDays)} ${plural(h.spanDays, DAYS)}`], ['Дней с сообщениями', `${fmt(h.activeDays)} (${pct(h.activeDays / h.spanDays * 100)})`],
      ['Дней без сообщений в экспорте', fmt(h.silentDays)], ['Самая длинная серия', `${h.streak[0]} ${plural(h.streak[0], DAYS)}${h.streak[1] != null ? ` · ${fdate(h.streak[1], true)} — ${fdate(h.streak[2], true)}` : ''}`],
      ['Самая долгая пауза', h.gap[1] != null ? `${h.gap[0]} ${plural(h.gap[0], DAYS)} · ${fdate(h.gap[1], true)} — ${fdate(h.gap[2], true)}` : '—'],
      ['Возвращений после паузы > 30 дней', fmt(h.resumptions.length)], ['Разговоров (сессий)', fmt(h.sessions)],
      ['Самый активный день', `${fdate(h.topDay[0], true)} · ${fmt(h.topDay[1])}`], ['Самый активный месяц', `${mkLabel(h.topMonth[0])} · ${fmt(h.topMonth[1])}`], ['Самый активный год', `${h.topYear[0]} · ${fmt(h.topYear[1])}`],
      ...(M.knownSince ? [['Дата знакомства (указана вами)', fdate(parseIsoDay(M.knownSince), true)]] : []),
    ]), 'Отсутствие сообщений в экспорте не значит, что вы не общались: могли видеться, звонить или писать в другом месте.');
    html += block('По годам', rowsTable(['Год', 'Сообщений', 'Активных дней', 'Слов', 'Слов в сообщении'], h.perYear.map(y => [y.year, fmt(y.msgs), fmt(y.days), fmt(y.words), f1(y.avgLen)])));
    if (P.list.length) {
      html += block('Мессенджеры', rowsTable(['Мессенджер', 'Сообщений', 'Доля', 'Слов в сообщ.', 'Медиа', 'Голосовые', 'Длина голосовых', 'Реакции', 'Ответы', 'Период'],
        P.list.map(p => [`<i class="pd" style="--c:${PLATFORMS[p.plat].color}"></i>${PLATFORMS[p.plat].name}`, fmt(p.msgs), pct(p.share), f1(p.avgLen), fmt(p.media), fmt(p.voice), nd(p.voiceDurShown), nd(p.reactShown), nd(p.repliesShown), `${dIso(p.first)} — ${dIso(p.last)}`])),
      '«нет данных» — мессенджер не сохраняет это в экспорте. Это не ноль.');
      if (P.timeline.length > 1) html += block('Переходы между мессенджерами', `<div class="ptl">${P.timeline.map(x => `<span title="${mkLabel(x.k)}" style="--c:${PLATFORMS[x.main].color}"><i>${x.k % 12 === 0 ? Math.floor(x.k / 12) : ''}</i></span>`).join('')}</div>
        <p>${P.transitions.length ? P.transitions.map(t => `${mkLabel(t.k)}: ${PLATFORMS[t.from].name} → ${PLATFORMS[t.to].name}`).join(' · ') : 'Переходов не было.'}</p>`, 'Цвет — мессенджер, где в этом месяце было больше всего сообщений.');
    }
    const F = s.friend;
    const rowsP = M.main.map(x => [pname(M, x), fmt((F.nick.get(x) || new Counter()).total()), fmt(F.support.g(x)), fmt(F.plans.propose.g(x)), fmt(F.plans.done.g(x)), fmt(F.advice.g(x)), fmt(F.news.g(x)), fmt(F.stories.g(x)), fmt(F.voice.g(x))]);
    html += block('Дружба и общение', rowsTable(['', 'Обращения (бро, подруга…)', 'Поддержка', 'Предлагал(а) встретиться', '«Было круто» после', 'Советы', 'Новости', 'Длинные истории', 'Голосовые'], rowsP),
      'По словарю фраз. Предложение встретиться и состоявшаяся встреча считаются отдельно. Это подсказки, а не точный учёт.');
    if (F.yearNick.some(y => y.top.length)) html += block('Обращения по годам', rowsTable(['Год', 'Чаще всего'], F.yearNick.map(y => [y.y, y.top.map(([w, n]) => `${esc(w)} (${n})`).join(', ') || '—'])) +
      (F.appeared.length || F.vanished.length ? `<p>Новые: ${F.appeared.map(x => esc(x[0])).join(', ') || '—'} · Пропали: ${F.vanished.map(x => esc(x[0])).join(', ') || '—'}</p>` : ''));
    const mem = F.memo.filter(m => M.quotes && !SENSITIVE_RE.test(m.text)).slice(-6);
    if (mem.length) html += block('«А помнишь…»', mem.map(m => msgCard(M, m)).join(''));
    const otd = s.otd.filter(m => M.quotes && !SENSITIVE_RE.test(m.text)).slice(-4);
    if (otd.length) html += block('В этот день в прошлые годы', otd.map(m => msgCard(M, m)).join(''));
    v.innerHTML = `<div class="views-grid">${html}</div>`;
    v.onclick = onHideClick;
  },

  squad(v) {
    const M = state.M, g = M.soc.group, I = M.soc.inter;
    const mode = this._calMode || 'leader';
    let html = block(`Все участники: ${g.people}`, rowsTable(['Участник', 'Сообщений', 'Доля', 'Слов', 'Активных дней', 'Начал(а) разговоров', 'Медиа', 'Голосовые', 'Ночью', 'Вопросов', 'Смех', 'Ответил(а)', 'Ответили', 'Реакций получил(а)', ''],
      g.list.map(p => [anA(M, p.sid), fmt(p.msgs), pct(p.share), fmt(p.words), fmt(p.activeDays), fmt(p.starts), fmt(p.media), fmt(p.voice), fmt(p.night), fmt(p.q), fmt(p.laugh), I.has.reply ? fmt(p.repliesGave) : NO_DATA, I.has.reply ? fmt(p.repliesGot) : NO_DATA, I.has.react ? fmt(p.reactGot) : NO_DATA,
        Imp.S.people.me() && p.sid !== Imp.S.people.me().pid && convsWith(Imp.S, p.sid).length ? `<button class="lnk" data-open="${p.sid}">личный Wrapped →</button>` : ''])),
      'Расчёты — по всем участникам, без ограничения. В кадрах-диаграммах показаны самые активные.');
    if (I.edges.length) {
      html += block('Галактика друзей', `<div class="gxw" id="gxw"><div class="gx-tools"><button class="btn sm ghost" data-gx="in">+</button><button class="btn sm ghost" data-gx="out">−</button><button class="btn sm ghost" data-gx="reset">сброс</button>
        <label>связи <select data-gx="kind"><option value="all">все</option>${I.has.reply ? '<option value="reply">ответы</option>' : ''}${I.has.ment ? '<option value="ment">упоминания</option>' : ''}${I.has.react ? '<option value="react">реакции</option>' : ''}</select></label>
        <label>минимум <input type="number" min="1" value="1" data-gx="min" style="width:5em"></label></div><div id="gxHost"></div></div>`,
        'Перетаскивайте, чтобы двигать, колёсико или кнопки — масштаб. Линии — только явные ответы, упоминания и реакции. Это карта общения, а не оценка дружбы.');
      const ids = g.list.slice(0, 15).map(p => p.sid);
      const cell = (a, b) => ['reply', 'ment', 'react'].map(k => I.mx[k].get(a + '>' + b) || 0);
      html += block('Кто кому отвечает', `<div class="tbl mx"><table><thead><tr><th>кто ↓ / кому →</th>${ids.map(s => `<th>${an2(M, s)}</th>`).join('')}</tr></thead><tbody>${ids.map(a => `<tr><td class="l">${an2(M, a)}</td>${ids.map(b => { if (a === b) return '<td class="x"></td>'; const c = cell(a, b), t = sum(c); return `<td style="--o:${Math.min(1, t / Math.max(1, maxOf(I.edges.map(e => e.w), 1))).toFixed(2)}" title="ответы ${c[0]}, упоминания ${c[1]}, реакции ${c[2]}">${t || ''}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`,
        `${I.has.reply ? '' : 'Ответы в этом источнике не размечены. '}${I.has.react ? '' : 'Реакции в этом источнике недоступны. '}Следующее сообщение не считается ответом предыдущему автору.`);
    }
    const R = M.R, months = [...R.months.keys()].sort((a, b) => a - b);
    const lead = mk => { const c = R.months.get(mk).cnt; return c.most(1)[0]; };
    html += block('Календарь компании', `<div class="actions"><label>Показывать <select id="calMode"><option value="leader"${mode === 'leader' ? ' selected' : ''}>кто писал больше</option><option value="count"${mode === 'count' ? ' selected' : ''}>сколько участников писало</option><option value="volume"${mode === 'volume' ? ' selected' : ''}>объём сообщений</option></select></label></div>
      ${rowsTable(['Месяц', mode === 'leader' ? 'Лидер месяца' : mode === 'count' ? 'Писали' : 'Сообщений', ''], months.slice(-24).map(mk => { const c = R.months.get(mk).cnt; const tot = c.total(); const top = c.most(); const tie = top.length > 1 && top[0][1] === top[1][1];
        return [mkLabel(mk), mode === 'leader' ? (tie ? `поровну: ${top.filter(x => x[1] === top[0][1]).map(x => an2(M, x[0])).join(', ')}` : `${an2(M, lead(mk)[0])} · ${fmt(lead(mk)[1])}`) : mode === 'count' ? fmt(c.size) : fmt(tot), ''];
      }))}`, 'Месяцы по активным участникам (в кадрах — до 6 самых активных и «Остальные»).');
    v.innerHTML = `<div class="views-grid">${html}</div>`;
    if (I.edges.length) this._galaxy(v);
    const cm = v.querySelector('#calMode'); if (cm) cm.onchange = () => { this._calMode = cm.value; VIEWS.squad(v); };
    v.onclick = e => { const b = e.target.closest('[data-open]'); if (b) openWrappedFor(b.dataset.open); };
  },
  _galaxy(v) {
    const M = state.M, I = M.soc.inter, host = v.querySelector('#gxHost'), tools = v.querySelector('.gx-tools');
    let vb = [0, 0, 400, 420], kind = 'all', min = 1, drag = null;
    const draw = () => {
      const edges = I.edges.map(e => Object.assign({}, e, { w: kind === 'all' ? e.w : e[kind] })).filter(e => e.w >= min);
      const c = fctx(M), saved = M.soc.inter;
      M.soc.inter = Object.assign({}, I, { edges });
      host.innerHTML = `<div class="fr gxbox" style="${palStyle(palette('cosmos'))}">${galaxySvg(c, 24, { cls: 'live' })}</div>`;
      M.soc.inter = saved;
      host.querySelector('svg').setAttribute('viewBox', vb.join(' '));
    };
    const zoom = k => { const [x, y, w, h] = vb, cx = x + w / 2, cy = y + h / 2; vb = [cx - w * k / 2, cy - h * k / 2, w * k, h * k]; draw(); };
    tools.onclick = e => { const a = e.target.dataset.gx; if (a === 'in') zoom(0.8); else if (a === 'out') zoom(1.25); else if (a === 'reset') { vb = [0, 0, 400, 420]; draw(); } };
    tools.onchange = e => { const a = e.target.dataset.gx; if (a === 'kind') kind = e.target.value; if (a === 'min') min = Math.max(1, +e.target.value || 1); draw(); };
    host.onwheel = e => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.1 : 0.9); };
    host.onpointerdown = e => { drag = [e.clientX, e.clientY, vb[0], vb[1]]; host.setPointerCapture(e.pointerId); };
    host.onpointermove = e => { if (!drag) return; const r = host.getBoundingClientRect(), k = vb[2] / r.width; vb[0] = drag[2] - (e.clientX - drag[0]) * k; vb[1] = drag[3] - (e.clientY - drag[1]) * k; host.querySelector('svg').setAttribute('viewBox', vb.join(' ')); };
    host.onpointerup = () => { drag = null; };
    draw();
  },

  universe(v) {
    const M = state.M, u = M.soc.uni;
    let html = block('Ваша социальная вселенная', rowsTable(['', ''], [['Людей', fmt(u.people)], ['Переписок', `${fmt(u.convN)} (личных ${u.convTypes.personal}, групповых ${u.convTypes.group})`], ['Сообщений', fmt(u.total)], ['Ваших сообщений', fmt(u.myMsgs)],
      ['Мессенджеры', u.plats.most().map(([p, n]) => `${PLATFORMS[p].name}: ${fmt(n)}`).join(' · ')]]), 'Переписки не склеиваются в «общий чат»: каждая считается отдельно.');
    html += block('Люди', rowsTable(['Человек', 'Личные: вы', 'Личные: вам', 'Ваша доля', 'В группах', 'Переписок', 'Мессенджеры', 'Активных дней', 'С', 'По', ''],
      u.list.slice(0, 300).map(p => [anA(M, p.pid), fmt(p.mine), fmt(p.theirs), p.myShare == null ? '—' : pct(p.myShare), fmt(p.groupMsgs), fmt(p.convN), [...p.plats].map(x => PLATFORMS[x].short).join(', '), fmt(p.activeDays), dIso(p.first), dIso(p.last),
        convsWith(Imp.S, p.pid).length ? `<button class="lnk" data-open="${p.pid}">открыть Wrapped →</button>` : ''])),
      'Это количество сообщений, а не оценка близости. «Лучшего друга» программа не выбирает.');
    html += block('Круг общения по годам', rowsTable(['Год', 'Людей (≥5 сообщений)', 'Новых', 'Больше всего сообщений с'], u.circle.map(c => [c.y, fmt(c.people), fmt(c.newPeople), c.top ? an2(M, c.top) : '—'])));
    const groups = state.parsed.convs.filter(c => c.type === 'group');
    if (groups.length) html += block('Групповые чаты', rowsTable(['Чат', 'Мессенджер', 'Участников', ''], groups.map(c => [esc(M.cfg.anon === 'none' ? c.title : 'группа'), PLATFORMS[c.plat].name, fmt(c.members.size), `<button class="lnk" data-group="${esc(c.key)}">открыть Squad Wrapped →</button>`])));
    v.innerHTML = `<div class="views-grid">${html}</div>`;
    v.onclick = e => { const b = e.target.closest('[data-open]'); if (b) openWrappedFor(b.dataset.open); const g = e.target.closest('[data-group]'); if (g) openScope('group', g.dataset.group, 'squad'); };
  },

  noms(v) {
    const M = state.M, hidden = settings.hiddenNoms || [];
    const all = NOMS.map(([id, title, formula]) => { const n = M.noms.find(x => x.id === id); return [id, title, formula, n]; });
    v.innerHTML = `<div class="views-grid">${block(`Номинации: ${M.noms.length}`, rowsTable(['Номинация', 'Победитель', 'Значение', 'Формула', 'Показывать'],
      all.map(([id, title, formula, n]) => [esc(title), n ? n.who.map(s => an2(M, s)).join(' и ') + (n.tie ? ' <small>(поровну)</small>' : '') : hidden.includes(id) ? '<span class="nd">скрыта</span>' : '<span class="nd">не выдана</span>', n ? esc(n.value) : '', esc(formula), `<input type="checkbox" data-nom="${id}"${hidden.includes(id) ? '' : ' checked'}>`])),
      'Не выдаётся, если у всех поровну, нет данных (например, реакции в WhatsApp) или у всех ноль. При равенстве награда делится. Скрытые номинации не попадают в кадры и экспорт.')}</div>`;
    v.onchange = e => { const id = e.target.dataset.nom; if (!id) return; const h = new Set(settings.hiddenNoms || []); e.target.checked ? h.delete(id) : h.add(id); settings.hiddenNoms = [...h]; saveSettings();
      state.noms = nominations(state.parsed, state.R, state.social, settings.hiddenNoms); rebuildModel(); state.deck.items = reconcileDeck(state.M, state.deck) || presetItems(state.M, 'full'); VIEWS.noms(v); };
  },

  data(v) {
    const S = Imp.S, q = S.quality(), M = state.M;
    const caps = (M.soc.plats || []).map(p => [PLATFORMS[p].name, ...['ids', 'reply', 'react', 'dur', 'fwd', 'service', 'unix'].map(k => { const c = capOf(p, k); return c === true ? 'есть' : c === 'partial' ? 'частично' : c === 'map' ? 'если есть столбец' : '<span class="nd">не поддерживается источником</span>'; })]);
    v.innerHTML = `<div class="views-grid">${block('Источники в этом отчёте', rowsTable(['Файл', 'Мессенджер', 'Сообщений', 'Повторов убрано', 'Статус'], S.sources.map(s => [esc(s.name), s.plat ? PLATFORMS[s.plat].name : '—', fmt(s.msgs), fmt(s.dupsRemoved), s.excluded ? 'исключён' : s.status === 'ok' ? 'учтён' : 'ошибка'])))}
${block('Что сообщает каждый источник', rowsTable(['Мессенджер', 'id сообщений', 'Ответы', 'Реакции', 'Длительность голосовых', 'Репосты', 'Служебные', 'Абсолютное время'], caps), '«Не поддерживается источником» — этих данных нет в экспорте, они показываются как «нет данных», а не как ноль.')}
${block('Качество данных', rowsTable(['', ''], [['Сообщений во всех источниках', fmt(q.msgs)], ['Служебных', fmt(q.svc)], ['Точных повторов убрано', fmt(q.removedDups)], ['Возможных повторов между мессенджерами', fmt(q.suspects)], ['Удалено по вашему подтверждению', fmt(q.confirmed)], ['Голосовых с неизвестной длительностью', fmt(q.durUnknown)], ['Удалённых сообщений', fmt(q.deleted)], ['В этом отчёте сообщений', fmt(state.parsed.msgs.length)]]))}</div>`;
  },
});

// Открыть отдельный Wrapped для человека или группы (без повторной загрузки файлов)
function openScope(kind, target, rel) {
  Object.assign(Imp.scope, { kind, target, rel: rel || Imp.scope.rel });
  Imp.refresh();
  $('#period').value = 'all';
  state.tab = 'overview';
  build();
}
function openWrappedFor(pid) { openScope('unified', pid, Imp.scope.rel === 'squad' ? 'friendship' : Imp.scope.rel); }
