// ═══════════════════════════ Quiz & Metrics views ═══════════════════════════

const Quiz = {
  cfg: { mode: 'mixed', level: 'normal', count: 10, players: 1, names: ['Игрок 1', 'Игрок 2'], sensitive: false, seed: 1 },
  S: null,
  render(v) {
    this.v = v;
    if (!this.S) return this.setup();
    const S = this.S, q = S.questions[S.i];
    if (!q) return this.finish();
    const P = S.players;
    v.innerHTML = `<section class="panel quiz">
<div class="qz-top"><span>Вопрос ${S.i + 1} из ${S.questions.length}</span>${P.map((p, k) => `<span class="qz-p${k === S.turn ? ' cur' : ''}">${esc(p.name)}: <b>${p.score}</b></span>`).join('')}</div>
${P.length > 1 ? `<p class="kicker">отвечает ${esc(P[S.turn].name)}</p>` : ''}
<h2 class="qz-q">${esc(q.q)}</h2>
${q.quote ? `<blockquote class="qz-quote">${esc(q.quote)}</blockquote>` : ''}
<div class="qz-opts">${q.options.map((o, i) => `<button class="qz-o${S.answered != null ? (i === q.answer ? ' ok' : i === S.answered ? ' bad' : '') : ''}" data-o="${i}" ${S.answered != null ? 'disabled' : ''}>${esc(o)}</button>`).join('')}</div>
${S.answered != null ? `<p class="qz-ex">${S.answered === q.answer ? '✓ Верно!' : '✗ Не угадали.'} ${esc(q.explain || '')}</p>
<div class="actions">${q.id != null ? `<button class="btn ghost sm" data-hide="${q.id}" id="qzHide">Скрыть это сообщение</button>` : ''}<button class="btn" id="qzNext">${S.i + 1 < S.questions.length ? 'Дальше →' : 'Итоги'}</button></div>` : ''}
</section>`;
    v.querySelectorAll('[data-o]').forEach(b => { b.onclick = () => { quizAnswer(S, +b.dataset.o); this.render(v); }; });
    const n = v.querySelector('#qzNext'); if (n) { n.onclick = () => { quizNext(S); this.render(v); }; n.focus(); }
    const h = v.querySelector('#qzHide'); if (h) h.onclick = () => { const list = settings.hidden[state.chatKey] = settings.hidden[state.chatKey] || []; list.push(+h.dataset.hide); saveSettings(); h.textContent = 'Скрыто'; h.disabled = true; };
  },
  setup() {
    const c = this.cfg, v = this.v;
    v.innerHTML = `<section class="panel quiz"><h3>Викторина по вашей переписке</h3>
<p>Вопросы строятся из ваших реальных данных: кто что написал, сколько раз, когда. Каждый раз — новый набор.</p>
<div class="form">
  <div class="field"><label>Режим</label><select id="qMode">${Object.entries(QUIZ_MODES).map(([k, n]) => `<option value="${k}"${k === c.mode ? ' selected' : ''}>${n}</option>`).join('')}</select></div>
  <div class="field"><label>Сложность</label><select id="qLevel">${Object.entries(QUIZ_LEVELS).map(([k, n]) => `<option value="${k}"${k === c.level ? ' selected' : ''}>${n}</option>`).join('')}</select></div>
  <div class="field"><label>Вопросов</label><select id="qCount">${[5, 10, 15, 20].map(n => `<option${n === c.count ? ' selected' : ''}>${n}</option>`).join('')}</select></div>
  <div class="field"><label>Для кого</label><select id="qAud">${Object.entries(QUIZ_AUDIENCE).map(([k, n]) => `<option value="${k}"${k === c.audience ? ' selected' : ''}>${n}</option>`).join('')}</select></div>
  <div class="field"><label>Игроков</label><select id="qPlayers">${[1, 2, 3, 4, 5, 6, 7, 8].map(n => `<option value="${n}"${c.players === n ? ' selected' : ''}>${n}${n > 1 ? ' — по очереди' : ''}</option>`).join('')}</select></div>
  <div class="field"><label>Имена игроков</label><input id="qNames" value="${esc(c.names.join(', '))}" maxlength="200"><small>Через запятую. Вопросы задаются по очереди, у каждого свой счёт.</small></div>
  <div class="field wide"><label><input type="checkbox" id="qSens" ${c.sensitive ? 'checked' : ''}> разрешить цитаты с номерами, адресами, ссылками и длинными числами</label>
    <small>По умолчанию такие сообщения в вопросы не попадают. Включайте, только если играете вдвоём и вам обоим это нормально.${state.M.quotes ? '' : ' Сейчас цитаты выключены в настройках обезличивания — вопросов «Кто это написал?» не будет.'}</small></div>
</div>
<div class="actions"><button class="btn" id="qStart">Начать</button></div></section>`;
    v.querySelector('#qStart').onclick = () => {
      Object.assign(c, { mode: v.querySelector('#qMode').value, level: v.querySelector('#qLevel').value, count: +v.querySelector('#qCount').value, players: +v.querySelector('#qPlayers').value,
        audience: v.querySelector('#qAud').value, names: Array.from({ length: 8 }, (_, i) => (v.querySelector('#qNames').value.split(',')[i] || '').trim().slice(0, 20) || `Игрок ${i + 1}`), sensitive: v.querySelector('#qSens').checked, seed: (Date.now() & 0xffffff) || 1 });
      this.start();
    };
  },
  start(sameSeed) {
    const c = this.cfg;
    const qs = generateQuiz2(state.M, { audience: c.audience, mode: c.mode, level: c.level, count: c.count, seed: c.seed, allowSensitive: c.sensitive, quotes: state.M.quotes, hidden: hiddenIds() });
    // имена в вариантах — с учётом обезличивания
    const map = Object.fromEntries(state.M.people.map(s => [state.M.R.names[s], state.M.names[s]]));
    qs.forEach(q => { q.options = q.options.map(o => (map[o] != null ? map[o] : o)); q.explain = q.explain && Object.entries(map).reduce((t, [a, b]) => t.split(a).join(b), q.explain); });
    if (!qs.length) { alert('Недостаточно данных для вопросов в этом режиме. Попробуйте «Всё подряд».'); return; }
    this.S = quizState(qs, c.names.slice(0, c.players));
    this.render(this.v);
  },
  finish() {
    const S = this.S, v = this.v, P = S.players, n = S.questions.length;
    const top = maxOf(P.map(p => p.score), 0), win = P.filter(p => p.score === top);
    const best = P.length > 1 ? (win.length > 1 ? `Ничья: ${win.map(p => esc(p.name)).join(', ')}` : `Победа: ${esc(win[0].name)}`) : '';
    const per = P.length > 1 ? Math.ceil(n / P.length) : n;
    const verdict = s => (s / per >= 0.8 ? 'Вы знаете свою переписку наизусть' : s / per >= 0.5 ? 'Неплохо!' : 'Есть что перечитать');
    v.innerHTML = `<section class="panel quiz qz-end"><p class="kicker">итог викторины</p>
<div class="qz-score">${P.map(p => `<div><b>${p.score}</b><span>из ${P.length > 1 ? per : n} · ${esc(p.name)}</span><em>${verdict(p.score)}</em></div>`).join('')}</div>
${best ? `<h2>${best}</h2>` : ''}
<div class="actions"><button class="btn" id="qAgain">Новая игра</button><button class="btn ghost" id="qCard">Карточка результата (PNG)</button><button class="btn ghost" id="qRepeat">Повторить те же вопросы</button><button class="btn ghost" id="qSetup">Настройки</button></div></section>`;
    v.querySelector('#qAgain').onclick = () => { this.cfg.seed = (Date.now() & 0xffffff) || 1; this.start(); };
    v.querySelector('#qRepeat').onclick = () => this.start(true);
    v.querySelector('#qSetup').onclick = () => { this.S = null; this.setup(); };
    v.querySelector('#qCard').onclick = () => runBusy('Рисую карточку…', async () => {
      const html = renderFrame(state.M, { id: 'quiz-card', arg: { players: P.map(p => [p.name, p.score]), n: P.length > 1 ? per : n, aud: QUIZ_AUDIENCE[this.cfg.audience] } }, { fmt: '11', pal: 'sunny', comp: 'auto' });
      await exportImages([{ html, key: 'quiz', title: 'Викторина' }], [1080, 1080]);
    });
  },
};

const MetricsView = {
  edit: null,
  render(v) {
    this.v = v;
    const M = state.M, defs = settings.metrics;
    const res = M.metrics;
    const card = (m, i) => `<div class="mcard"><div class="mh"><b>${esc(m.def.name)}</b><span class="note">${METRIC_KINDS[m.def.kind]}: ${esc(m.def.terms)} · ${METRIC_NORMS[m.def.norm]}${m.def.count === 'messages' ? ' · сообщения' : ' · упоминания'}</span></div>
<p class="mt">${fmt(m.total)}</p>${barList(M.people.map(s => [esc(M.names[s]), m.vals[s], m.def.norm === 'abs' ? fmt(m.vals[s]) : m.def.norm === 'perMsg' ? pct(m.vals[s]) : f2(m.vals[s]), s]), s => pcol(M, s))}
<p class="note">${m.leader.tie ? 'Поровну' : m.leader.sid ? `Больше всех — ${esc(M.names[m.leader.sid])}` : 'Нет совпадений'}${m.first ? ` · впервые ${fdate(Math.floor(m.first.t / DAY), true)}` : ''}</p>
<div class="actions"><button class="btn ghost sm" data-ed="${i}">Изменить</button><button class="btn ghost sm" data-del="${i}">Удалить</button><label class="inl"><input type="checkbox" data-fr="${i}" ${m.def.frame !== false ? 'checked' : ''}> кадр в презентации</label></div></div>`;
    const e = this.edit != null ? defs[this.edit] : null;
    v.innerHTML = `<div class="vgrid"><section class="panel blk"><h3>Свои метрики</h3>
${res.length ? `<div class="mgrid">${res.map((m) => card(m, defs.findIndex(d => d.id === m.def.id))).join('')}</div>` : '<p>Пока нет своих метрик. Например: сколько раз вы писали «пицца» или «спокойной ночи», кто чаще шлёт 🙈.</p>'}
<div class="actions">${METRIC_EXAMPLES.filter(x => !defs.some(d => d.id === x.id)).map(x => `<button class="btn ghost sm" data-ex="${x.id}">+ ${esc(x.name)}</button>`).join('')}</div></section>
<section class="panel blk"><h3>${e ? 'Изменить метрику' : 'Новая метрика'}</h3><div class="form">
  <div class="field"><label>Название</label><input id="mName" maxlength="60" value="${esc(e ? e.name : '')}" placeholder="Например: «Пицца»"></div>
  <div class="field"><label>Что искать</label><select id="mKind">${Object.entries(METRIC_KINDS).map(([k, n]) => `<option value="${k}"${e && e.kind === k ? ' selected' : ''}>${n}</option>`).join('')}</select></div>
  <div class="field wide"><label>Слова, фразы или эмодзи через запятую</label><textarea id="mTerms" maxlength="1000" placeholder="пицца, суши">${esc(e ? e.terms : '')}</textarea><small>«Слова» находят любые окончания: «пицца» → пиццу, пиццей. Регулярное выражение — для опытных.</small></div>
  <div class="field"><label>Считать</label><select id="mCount"><option value="occurrences">все упоминания</option><option value="messages"${e && e.count === 'messages' ? ' selected' : ''}>сообщения с упоминанием</option></select></div>
  <div class="field"><label>Показывать</label><select id="mNorm">${Object.entries(METRIC_NORMS).map(([k, n]) => `<option value="${k}"${e && e.norm === k ? ' selected' : ''}>${n}</option>`).join('')}</select></div>
</div><p class="status" id="mErr"></p>
<div class="actions"><button class="btn" id="mSave">${e ? 'Сохранить' : 'Добавить'}</button>${e ? '<button class="btn ghost" id="mCancel">Отмена</button>' : ''}</div></section>
<section class="panel blk"><h3>Импорт и экспорт</h3><p>Метрики сохраняются в этом браузере. Их можно выгрузить файлом и загрузить на другом компьютере — в файле только определения, без переписки.</p>
<div class="actions"><button class="btn ghost" id="mExp" ${defs.length ? '' : 'disabled'}>Скачать метрики (.json)</button><button class="btn ghost" id="mImp">Загрузить метрики</button><input type="file" id="mFile" accept=".json,application/json" hidden></div></section></div>`;
    const apply = () => { saveSettings(); rebuildModel(); this.edit = null; showTab('metrics', true); };
    v.querySelectorAll('[data-ex]').forEach(b => { b.onclick = () => { defs.push({ ...METRIC_EXAMPLES.find(x => x.id === b.dataset.ex) }); apply(); }; });
    v.querySelectorAll('[data-del]').forEach(b => { b.onclick = () => { defs.splice(+b.dataset.del, 1); apply(); }; });
    v.querySelectorAll('[data-ed]').forEach(b => { b.onclick = () => { this.edit = +b.dataset.ed; this.render(v); v.querySelector('#mName').focus(); }; });
    v.querySelectorAll('[data-fr]').forEach(b => { b.onchange = () => { defs[+b.dataset.fr].frame = b.checked; saveSettings(); rebuildModel(); refreshDeckMetrics(); }; });
    const c = v.querySelector('#mCancel'); if (c) c.onclick = () => { this.edit = null; this.render(v); };
    v.querySelector('#mSave').onclick = () => {
      const d = validateMetricDef({ id: e ? e.id : undefined, name: v.querySelector('#mName').value.trim() || 'Моя метрика', kind: v.querySelector('#mKind').value, terms: v.querySelector('#mTerms').value, count: v.querySelector('#mCount').value, norm: v.querySelector('#mNorm').value, frame: e ? e.frame : true });
      if (!d) { try { metricMatcher({ kind: v.querySelector('#mKind').value, terms: v.querySelector('#mTerms').value }); } catch (err) { v.querySelector('#mErr').textContent = err.message; } return; }
      if (e) defs[this.edit] = d; else defs.push(d);
      apply(); refreshDeckMetrics();
    };
    v.querySelector('#mExp').onclick = () => download(new Blob([JSON.stringify({ betweenUsMetrics: 1, metrics: defs }, null, 2)], { type: 'application/json' }), 'between-us-metrics.json');
    v.querySelector('#mImp').onclick = () => v.querySelector('#mFile').click();
    v.querySelector('#mFile').onchange = async ev => {
      try {
        const j = JSON.parse(await ev.target.files[0].text());
        const list = (Array.isArray(j) ? j : j.metrics || []).map(validateMetricDef).filter(Boolean);
        if (!list.length) throw new Error('В файле нет подходящих метрик.');
        for (const d of list) { const k = defs.findIndex(x => x.id === d.id); if (k >= 0) defs[k] = d; else defs.push(d); }
        apply(); refreshDeckMetrics();
      } catch (err) { alert('Не получилось загрузить: ' + err.message); }
    };
  },
};
// Новые метрики появляются в конструкторе перед финалом.
function refreshDeckMetrics() {
  const M = state.M, deck = state.deck;
  deck.items = deck.items.filter(it => itemValid(M, it));
  const have = new Set(deck.items.map(it => it.key));
  const add = availableItems(M, false).filter(it => it.id === 'metric' && !have.has(it.key)).map(it => ({ ...it, uid: it.key + ':' + Math.random().toString(36).slice(2, 7) }));
  const fi = deck.items.findIndex(it => it.id === 'final');
  deck.items.splice(fi < 0 ? deck.items.length : fi, 0, ...add);
  saveSettings();
}
