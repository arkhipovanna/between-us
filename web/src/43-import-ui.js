// ═══════════════════════════ Экран импорта v2.1 ═══════════════════════════
// Мессенджеры → файлы → источники → участники → режим и тип отношений → период → построить.
// Всё в памяти вкладки. Ни файлы, ни сообщения, ни имена не сохраняются в браузере.

const GUIDES = [
  ['telegram', 'Telegram', ['Нужен <b>Telegram Desktop</b> на компьютере (с телефона выгрузить нельзя).', 'Откройте чат → <b>⋮</b> → <b>«Экспорт истории чата»</b>. Для всех чатов сразу: Настройки → Продвинутые → <b>«Экспорт данных из Telegram»</b>.', 'Снимите галочки с фото, видео и файлов — они не нужны.', 'Формат — <b>«Машиночитаемый JSON»</b> → «Экспортировать».', 'Перетащите сюда <b>result.json</b>.']],
  ['whatsapp', 'WhatsApp', ['Откройте чат на телефоне.', 'Android: <b>⋮ → Ещё → Экспорт чата</b>. iPhone: нажмите на имя вверху → <b>«Экспорт чата»</b>.', 'Выберите <b>«Без медиафайлов»</b>.', 'Отправьте файл себе (почта, «Сохранить в Файлы», Telegram «Избранное») и скачайте на компьютер.', 'Перетащите сюда <b>.txt</b> или <b>.zip</b> — распаковывать не нужно. Если дата записана неоднозначно (например 03/04), программа спросит формат.']],
  ['vk', 'ВКонтакте', ['Откройте <b>vk.com/data_protection</b> (раздел «Защита данных») → <b>«Запросить архив»</b>.', 'Отметьте только <b>«Сообщения»</b>.', 'Когда архив будет готов (обычно от часа до суток), скачайте его по ссылке из уведомления.', 'Перетащите сюда <b>.zip</b> целиком или кнопкой выберите распакованную папку. Ссылки и скрипты из архива не открываются и не выполняются.']],
  ['instagram', 'Instagram Direct', ['Приложение Instagram → <b>Настройки → Центр аккаунтов → Ваша информация и разрешения → Скачать информацию</b>.', 'Выберите <b>«Часть информации» → «Сообщения»</b>, формат <b>JSON</b>, качество медиа — низкое.', 'Скачайте архив и перетащите сюда <b>.zip</b>.']],
  ['messenger', 'Facebook Messenger', ['Facebook → <b>Настройки → Центр аккаунтов → Скачать информацию</b>.', 'Выберите <b>«Сообщения»</b>, формат <b>JSON</b>.', 'Перетащите сюда <b>.zip</b>.']],
  ['csv', 'Другие: CSV и JSON', ['Подойдёт таблица, где есть хотя бы <b>отправитель</b> и <b>дата</b> (лучше и текст).', 'Пример CSV:<br><code>date;sender;text<br>2024-01-01 10:00;Аня;привет</code>', 'После загрузки откроется окно сопоставления столбцов.']],
];

// Карточки режимов анализа: иконка (inline SVG, без внешних ресурсов), что берём, что получим
const SVG_I = d => `<svg viewBox="0 0 32 32" width="32" height="32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const SVG_S = d => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  eye: SVG_S('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  eyeOff: SVG_S('<path d="M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-2.6 3.5M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.6 9.6 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18"/>'),
  re: SVG_S('<path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 4v5h-5"/>'),
  trash: SVG_S('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
};
const SCOPE_CARDS = {
  single: { color: '#2745EF', what: 'Одна переписка из одного мессенджера — как в версии 2.0.',
    gives: ['кто пишет больше', 'время и ритм', 'слова и темы'],
    icon: SVG_I('<path d="M5 8a3 3 0 0 1 3-3h16a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H13l-6 5v-5H8a3 3 0 0 1-3-3z"/><path d="M11 12h10M11 16h6"/>') },
  unified: { color: '#E0245E', what: 'Все ваши переписки с одним человеком из разных мессенджеров — единой историей.',
    gives: ['история по годам', 'переходы между мессенджерами', 'дружба и близость'],
    icon: SVG_I('<circle cx="11" cy="12" r="5"/><circle cx="21" cy="12" r="5"/><path d="M4 27c1-4 4-6 7-6s6 2 7 6M14 27c1-4 4-6 7-6s6 2 7 6"/>') },
  group: { color: '#1F9D55', what: 'Один групповой чат, все участники без ограничения.',
    gives: ['лидеры и роли', 'кто кому отвечает', 'номинации компании'],
    icon: SVG_I('<circle cx="16" cy="10" r="4"/><circle cx="7" cy="14" r="3"/><circle cx="25" cy="14" r="3"/><path d="M9 27c0-4 3-7 7-7s7 3 7 7M2 25c0-3 2-5 5-5M30 25c0-3-2-5-5-5"/>') },
  universe: { color: '#7B3FE4', what: 'Все загруженные переписки сразу: каждая считается отдельно, сводка — по людям.',
    gives: ['ваш круг общения', 'галактика связей', 'мессенджеры и люди'],
    icon: SVG_I('<circle cx="16" cy="16" r="3.5"/><ellipse cx="16" cy="16" rx="13" ry="5.5"/><ellipse cx="16" cy="16" rx="13" ry="5.5" transform="rotate(60 16 16)"/><ellipse cx="16" cy="16" rx="13" ry="5.5" transform="rotate(-60 16 16)"/>') },
};
// Аватарка: кружок с первой буквой и постоянным цветом человека (по его id, без внешних сервисов)
const AVA_COLORS = ['#2745EF', '#F04B2B', '#1F9D55', '#B0124A', '#E08A00', '#7B3FE4', '#0E8C9A', '#E0245E', '#5E7F1E', '#C2410C', '#3B5BDB', '#9C36B5'];
function avatar(name, key, size = 28) {
  const n = String(name || '?').trim(), ch = (n.match(/\p{L}|\d/u) || ['?'])[0].toUpperCase();
  const c = AVA_COLORS[hashStr(String(key || n)) % AVA_COLORS.length];
  return `<span class="ava" style="--a:${c};--s:${size}px" aria-hidden="true">${esc(ch)}</span>`;
}
const personAva = (pid, size) => { const p = Imp.S.people.get(pid); return avatar(p ? p.name : pid, p ? [...p.ids].sort()[0] : pid, size); };

const Imp = {
  S: new Session(),
  pending: [],
  render() {
    $('#guides').innerHTML = `<p class="kicker" style="margin-top:22px">как выгрузить переписку</p>${GUIDES.map(([k, n, steps]) => `<details class="more"><summary><i class="pd" style="--c:${PLATFORMS[k].color}"></i>${n}</summary><ol class="steps">${steps.map(x => `<li>${x}</li>`).join('')}</ol></details>`).join('')}
      <p class="note">Другие мессенджеры (Viber, Signal, Discord, iMessage) пока не поддерживаются напрямую: их экспорт можно привести к CSV и загрузить как «Другие».</p>`;
  },
  // ── файлы ──
  async addFiles(list) {
    if (!list || !list.length) return;
    try {
      busy('Читаю файлы…', 0); await nextFrame();
      const entries = await filesFromInput([...list]);
      for (let i = 0; i < entries.length; i++) {
        busy(`Разбираю ${entries[i].name}…`, i / entries.length); await nextFrame();
        await this.importEntry(entries[i]);
      }
    } catch (e) { console.error(e); setStatus(e.message, true); }
    busy();
    this.refresh();
  },
  async importEntry(entry, opt = {}) {
    let res;
    try { res = await detectAndImport(entry.files, opt); } catch (e) { res = { convs: [], errors: [e.message], warnings: [], kind: null }; }
    if (res.pending && !res.convs.length) { this.mapping(entry, res.pending); return; }
    const src = this.S.addSource(entry, res);
    src.entry = entry; src.opt = opt;
    const wa = res.convs.find(d => d.dateAmbiguous);
    if (wa) src.askDate = wa.dateOrder;
    setStatus(src.status === 'ok' ? '' : `Не удалось: ${entry.name}. ${src.errors[0] || ''}`, src.status !== 'ok');
    return src;
  },
  async reimport(id, opt) {
    const src = this.S.sources.find(s => s.id === id); if (!src) return;
    const entry = src.entry, o = Object.assign({}, src.opt, opt);
    this.S.removeSource(id);
    await runBusy('Перечитываю…', () => this.importEntry(entry, o));
    this.refresh();
  },
  // ── сопоставление столбцов CSV/JSON ──
  mapping(entry, P) {
    const host = $('#mapping'), map = guessMapping(P.table.head);
    const opts = sel => `<option value="-1">—</option>${P.table.head.map((h, i) => `<option value="${i}"${sel === i ? ' selected' : ''}>${esc(h)}</option>`).join('')}`;
    host.hidden = false;
    host.innerHTML = `<p class="kicker">сопоставление столбцов · ${esc(entry.name)}</p><h3>Какой столбец что означает?</h3>
<div class="form">${Object.entries(MAP_FIELDS).map(([f, n]) => `<div class="field"><label>${n}${f === 'sender' || f === 'date' ? ' *' : ''}</label><select data-f="${f}">${opts(map[f])}</select></div>`).join('')}
<div class="field"><label>Порядок даты в «01/02/2024»</label><select data-f="order"><option value="dmy">день/месяц</option><option value="mdy">месяц/день</option></select></div></div>
<div class="tbl"><table><thead><tr>${P.table.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${P.table.rows.slice(0, 4).map(r => `<tr>${r.map(c => `<td>${esc(snippet(String(c), 40))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
<div class="actions"><button class="btn" data-a="ok">Загрузить</button><button class="btn ghost" data-a="cancel">Отмена</button></div>`;
    host.onclick = e => {
      const a = e.target.dataset.a; if (!a) return;
      if (a === 'cancel') { host.hidden = true; host.innerHTML = ''; return; }
      const m = {}; host.querySelectorAll('[data-f]').forEach(s => { if (s.dataset.f !== 'order' && +s.value >= 0) m[s.dataset.f] = +s.value; });
      try {
        const convs = importTable(P.table, m, P.plat, entry.name, { dateOrder: host.querySelector('[data-f="order"]').value });
        const src = this.S.addSource(entry, { convs, errors: convs.length ? [] : ['Ни одной строки с датой не распознано.'], warnings: [], kind: P.plat });
        src.entry = entry; host.hidden = true; host.innerHTML = ''; this.refresh();
      } catch (err) { alert(err.message); }
    };
    host.scrollIntoView({ behavior: 'smooth', block: 'start' });
  },
  // ── источники ──
  renderSources() {
    const S = this.S, host = $('#sources');
    host.hidden = !S.sources.length;
    if (!S.sources.length) return;
    const ov = S.overlaps(), q = S.quality(), sus = S.suspects.filter(x => !x.decided).slice(0, 20);
    const dt = t => (t == null ? '—' : new Date(t).toISOString().slice(0, 10));
    host.innerHTML = `<p class="kicker">шаг 2 · источники</p><h3>Загружено ${S.sources.length} ${plural(S.sources.length, ['источник', 'источника', 'источников'])}</h3>
<div class="tbl"><table><thead><tr><th>Мессенджер</th><th>Файл</th><th>Чатов</th><th>Сообщений</th><th>Людей</th><th>Период</th><th></th></tr></thead><tbody>
${S.sources.map(s => { const ppl = new Set(); s.convKeys.forEach(k => { const c = S.convs.get(k); if (c) c.members.forEach((_, m) => ppl.add(m)); });
  return `<tr class="${s.excluded ? 'off' : ''}"><td>${s.plat ? `<i class="pd" style="--c:${PLATFORMS[s.plat].color}"></i>${PLATFORMS[s.plat].name}` : '—'}</td><td class="fn"><span>${esc(s.name)}</span>${s.size ? `<small>${f1(s.size / 1048576)} МБ</small>` : ''} <em class="st ${s.status !== 'ok' ? 'bad' : s.excluded ? 'off' : 'ok'}">${s.status === 'ok' ? (s.excluded ? 'исключён' : 'готов') : 'ошибка'}</em></td><td>${s.convKeys.length}</td><td>${fmt(s.msgs)}</td><td>${ppl.size}</td><td class="per">${dt(s.from)} — ${dt(s.to)}${s.dupsRemoved ? `<small>повторов убрано: ${fmt(s.dupsRemoved)}</small>` : ''}</td>
<td class="acts"><button class="ib del" data-s="del" data-id="${s.id}" title="Убрать этот файл" aria-label="Убрать ${esc(s.name)}">${ICON.trash}</button></td></tr>
${s.errors.length || s.warnings.length || s.askDate ? `<tr class="sub${s.excluded ? ' off' : ''}"><td colspan="7">${s.errors.map(e => `<div class="err">${esc(e)}</div>`).join('')}${s.warnings.map(w => `<div class="note">${esc(w)}</div>`).join('')}
${s.askDate ? `<div class="ask">Дата записана неоднозначно. Сейчас: <b>${s.askDate === 'mdy' ? 'месяц/день' : 'день/месяц'}</b>. <button class="btn sm ghost" data-s="order" data-id="${s.id}" data-v="${s.askDate === 'mdy' ? 'dmy' : 'mdy'}">Это ${s.askDate === 'mdy' ? 'день/месяц' : 'месяц/день'}</button></div>` : ''}</td></tr>` : ''}`; }).join('')}
</tbody></table></div>
${ov.length ? `<p class="note">Пересечение периодов: ${ov.map(o => `${esc(S.sources.find(x => x.id === o.a).name)} и ${esc(S.sources.find(x => x.id === o.b).name)} (${dt(o.from)} — ${dt(o.to)})${o.sameConv ? ' — одна переписка, повторы убраны по id/времени' : ''}`).join('; ')}.</p>` : ''}
<details class="more"><summary>Качество данных</summary><ul class="ql">
<li>Сообщений всего: ${fmt(q.msgs)} (служебных ${fmt(q.svc)})</li><li>Точных повторов убрано: ${fmt(q.removedDups)}</li>
<li>Возможных повторов между мессенджерами: ${fmt(q.suspects)}, удалено по вашему решению: ${fmt(q.confirmed)}</li>
<li>Время только абсолютное (Instagram/Messenger, пересчитывается в пояс компьютера): ${fmt(q.unixOnly)}</li>
<li>Голосовых с неизвестной длительностью: ${fmt(q.durUnknown)}</li><li>Сообщений, где источник не сообщает о репостах: ${fmt(q.fwdUnknown)}</li><li>Удалённых сообщений: ${fmt(q.deleted)}</li></ul></details>
${sus.length ? `<details class="more" open><summary>Возможные повторы между мессенджерами (${S.suspects.filter(x => !x.decided).length})</summary><p class="note">Одинаковый текст от одного автора почти в одно время в разных мессенджерах. Удаляются только если вы подтвердите.</p>
${sus.map(x => `<div class="sus"><span>${PLATFORMS[x.a.plat].short} / ${PLATFORMS[x.b.plat].short}</span><q>${esc(snippet(x.a.text, 90))}</q><button class="btn sm ghost" data-s="dupyes" data-id="${x.id}">Это повтор</button><button class="btn sm ghost" data-s="dupno" data-id="${x.id}">Разные</button></div>`).join('')}</details>` : ''}
<div class="actions"><button class="btn ghost sm" id="addMore">+ Добавить ещё файлы</button></div>`;
    host.onclick = e => {
      const b = e.target.closest('[data-s]'); if (!b) { if (e.target.id === 'addMore') $('#file').click(); if (e.target.classList.contains('clearAll')) clearAll(); return; }
      const id = b.dataset.id, a = b.dataset.s;
      if (a === 'toggle') S.toggleSource(+id); else if (a === 'del') S.removeSource(+id);
      else if (a === 're') return this.reimport(+id, {});
      else if (a === 'order') return this.reimport(+id, { dateOrder: b.dataset.v });
      else if (a === 'dupyes' || a === 'dupno') S.confirmDup(id, a === 'dupyes');
      this.refresh();
    };
  },
  // ── участники ──
  renderPeople() {
    const S = this.S, P = S.people, host = $('#peoplePanel');
    host.hidden = !S.sources.some(s => s.status === 'ok');
    if (host.hidden) return;
    const st = S.personStats();
    const list = P.list().filter(p => st.has(p.pid)).sort((a, b) => (b.me - a.me) || st.get(b.pid).n - st.get(a.pid).n);
    const sug = P.suggestions(st).filter(x => st.has(x.a) && st.has(x.b)).slice(0, 12);
    const nm = pid => esc((P.get(pid) || {}).name || pid);
    const me = P.me();
    host.innerHTML = `<p class="kicker">шаг 3 · участники</p><h3>Кто есть кто</h3>
<div class="form"><div class="field"><label for="impMe">Это я</label><select id="impMe"><option value="">— выберите себя —</option>${list.map(p => `<option value="${p.pid}"${p.me ? ' selected' : ''}>${esc(p.name)} · ${[...p.plats].map(x => PLATFORMS[x].short).join(', ')}</option>`).join('')}</select><small>Тогда вы будете первым в итогах и откроются режимы «с человеком» и «вселенная».</small></div></div>
${sug.length ? `<div class="sug"><b>Возможно, это один человек</b> <small>— объединяем только по вашему подтверждению</small>${sug.map(x => `<div><span class="pair">${personAva(x.a)}${nm(x.a)} <b>⇄</b> ${personAva(x.b)}${nm(x.b)}</span><em>${esc(x.why)}</em><button class="btn sm" data-p="merge" data-a="${x.a}" data-b="${x.b}">Объединить</button><button class="btn sm ghost" data-p="dismiss" data-a="${x.a}" data-b="${x.b}">Это разные люди</button></div>`).join('')}</div>` : ''}
${(() => { const others = list.filter(p => !p.me), offN = others.filter(p => p.off).length; return `<div class="pfilter"><span>👥 В анализе <b>${others.length - offN + (me ? 1 : 0)}</b> из ${list.length}${offN ? ` · исключено: ${offN}` : ''}<small>Снимите галочку слева — и человек не попадёт в анализ</small></span><button class="btn ghost sm" data-p="onAll"${offN ? '' : ' disabled'}>Учитывать всех</button><button class="btn ghost sm" data-p="offAll"${offN < others.length ? '' : ' disabled'}>Снять всех</button></div>`; })()}
<div class="tbl"><table class="ppl"><thead><tr><th class="chk"><input type="checkbox" data-p="chkAll" aria-label="Учитывать всех"${list.every(p => p.me || !p.off) ? ' checked' : ''}></th><th>Имя <small class="thn">— так и подпишем в итогах</small></th><th>Где переписывались</th><th>Сообщений</th><th></th></tr></thead><tbody>
${list.slice(0, this.showAll ? 300 : 12).map(p => { const s = st.get(p.pid), open = this.openPid === p.pid; return `<tr class="${open ? 'open' : ''}${p.off ? ' off' : ''}"><td class="chk"><input type="checkbox" data-p="on" data-id="${p.pid}" aria-label="Учитывать ${esc(p.name)}"${p.off ? '' : ' checked'}${p.me ? ' disabled title="Это вы — вас нельзя исключить"' : ''}></td><td class="who">${personAva(p.pid, 34)}<input data-p="name" data-id="${p.pid}" value="${esc(p.name)}" maxlength="60" aria-label="Имя">${p.me ? '<span class="me-tag">это вы</span>' : p.off ? '<span class="off-tag">не учитываем</span>' : p.cat ? `<span class="cat-tag">${esc(p.cat === 'family' && p.kin ? KIN[p.kin] : PERSON_CATS[p.cat])}</span>` : ''}</td>
<td>${[...p.ids].map(k => `<span class="idk" style="--pc:${PLATFORMS[k.split(':')[0]].color}" title="${esc(k)}"><i class="pd" style="--c:${PLATFORMS[k.split(':')[0]].color}"></i>${PLATFORMS[k.split(':')[0]].name}</span>`).join(' ')}</td>
<td>${fmt(s.n)}</td>
<td class="acts"><button class="ib edit" data-p="open" data-id="${p.pid}" aria-expanded="${open}">${open ? 'Готово' : 'Изменить'}</button></td></tr>
${open ? `<tr class="sub"><td colspan="5"><div class="pedit">
${p.me ? '' : `<label>Кто это<select data-p="cat" data-id="${p.pid}"><option value="">не указано</option>${Object.entries(PERSON_CATS).map(([k, n]) => `<option value="${k}"${p.cat === k ? ' selected' : ''}>${n}</option>`).join('')}</select></label>${p.cat === 'family' ? `<label>Родство<select data-p="kin" data-id="${p.pid}"><option value="">не указано</option>${Object.entries(KIN).map(([k, n]) => `<option value="${k}"${p.kin === k ? ' selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}`}
<label>Это тот же человек, что и…<select data-p="into" data-id="${p.pid}"><option value="">—</option>${list.filter(o => o !== p).slice(0, 200).map(o => `<option value="${o.pid}">${esc(o.name)} (${[...o.plats].map(x => PLATFORMS[x].short).join(',')})</option>`).join('')}</select></label>
${p.ids.size > 1 ? `<div class="splits"><span>Склеено из:</span>${[...p.ids].map(k => `<button class="chip-x" data-p="split" data-id="${p.pid}" data-k="${esc(k)}" title="Отделить">${PLATFORMS[k.split(':')[0]].short}: ${esc(p.names.size ? k.split(':').slice(1).join(':').replace(/^user/, 'id') : k)} ✕</button>`).join('')}</div>` : ''}
</div></td></tr>` : ''}`; }).join('')}
</tbody></table></div>
<div class="actions">${list.length > 12 ? `<button class="btn ghost sm" data-p="all">${this.showAll ? 'Свернуть' : `Показать всех (${list.length})`}</button>` : ''}${P.undoStack.length ? `<button class="btn ghost sm" data-p="undo">↶ Отменить: ${esc(P.undoStack[P.undoStack.length - 1][0])}</button>` : ''}</div>
<p class="note">Снимите галочку, чтобы не учитывать человека: его сообщения не попадут ни в один подсчёт. Одинаковое имя — ещё не один человек: объединяем только по вашему подтверждению. После перезагрузки страницы список нужно собрать заново.</p>`;
    { const ca = host.querySelector('[data-p=chkAll]'); if (ca) ca.indeterminate = list.some(p => p.off) && list.some(p => !p.me && !p.off); }
    host.onchange = e => {
      const t = e.target, a = t.dataset.p, id = t.dataset.id;
      if (t.id === 'impMe') { P.setMe(t.value || null); }
      else if (a === 'on') P.setOff(id, !t.checked);
      else if (a === 'chkAll') P.setOff(P.list().map(p => p.pid), !t.checked);
      else if (a === 'name') P.rename(id, t.value);
      else if (a === 'cat') P.setCat(id, t.value, null);
      else if (a === 'kin') P.setCat(id, 'family', t.value);
      else if (a === 'into' && t.value) { P.merge(t.value, id); this.openPid = null; }
      else return;
      this.refresh();
    };
    host.onclick = e => {
      const b = e.target.closest('button[data-p]'); if (!b) return;
      const a = b.dataset.p;
      if (a === 'merge') P.merge(b.dataset.a, b.dataset.b);
      else if (a === 'dismiss') P.dismiss(b.dataset.a, b.dataset.b);
      else if (a === 'split') P.split(b.dataset.id, b.dataset.k);
      else if (a === 'undo') P.undo();
      else if (a === 'onAll') P.setOff(P.list().map(p => p.pid), false);
      else if (a === 'offAll') P.setOff(P.list().map(p => p.pid), true);
      else if (a === 'open') this.openPid = this.openPid === b.dataset.id ? null : b.dataset.id;
      else if (a === 'all') this.showAll = !this.showAll;
      this.refresh();
    };
  },
  // ── режим и тип отношений ──
  scope: { kind: 'single', target: null, rel: null, known: '' },
  targets(kind) {
    const S = this.S, P = S.people, me = P.me();
    const convs = S.convList(), cnt = c => S.activeMsgs(c).length;
    const label = c => `${PLATFORMS[c.plat].short} · ${esc(c.title)} — ${fmt(cnt(c))} сообщ.`;
    if (kind === 'single') return convs.sort((a, b) => cnt(b) - cnt(a)).map(c => [c.key, label(c)]);
    if (kind === 'group') return convs.filter(c => c.type === 'group' || c.members.size > 2).sort((a, b) => cnt(b) - cnt(a)).map(c => [c.key, label(c)]);
    if (kind === 'unified') {
      if (!me) return [];
      const st = S.personStats();
      return P.list().filter(p => p !== me && !p.off && convsWith(S, p.pid).length).sort((a, b) => (st.get(b.pid) || { n: 0 }).n - (st.get(a.pid) || { n: 0 }).n)
        .map(p => { const cs = convsWith(S, p.pid); return [p.pid, `${esc(p.name)} — ${cs.map(c => PLATFORMS[c.plat].short).join(' + ')}, ${fmt(sum(cs.map(cnt)))} сообщ.`]; });
    }
    return [['all', `Все переписки: ${convs.length}`]];
  },
  renderScope() {
    const S = this.S, host = $('#scopePanel'), sc = this.scope;
    host.hidden = !S.convList().length;
    if (host.hidden) { $('#setup').hidden = true; return; }
    const me = S.people.me();
    const kinds = Object.entries(SCOPES).map(([k, n]) => { const dis = (k === 'unified' || k === 'universe') && !me; const c = SCOPE_CARDS[k];
      return `<label class="scard${dis ? ' dis' : ''}" style="--sc:${c.color}"><input type="radio" name="scope" value="${k}"${sc.kind === k ? ' checked' : ''}${dis ? ' disabled' : ''}>
<span class="si">${c.icon}</span><b>${n}</b><span class="sd">${c.what}</span><span class="sg">${c.gives.map(g => `<i>${g}</i>`).join('')}</span>${dis ? '<span class="sl">сначала отметьте себя на шаге 3</span>' : ''}</label>`; }).join('');
    const tg = this.targets(sc.kind);
    if (!tg.some(t => t[0] === sc.target)) sc.target = tg.length ? tg[0][0] : null;
    host.innerHTML = `<p class="kicker">шаг 4 · что анализируем</p><h3>Режим и тип отношений</h3>
<div class="scards" role="radiogroup" aria-label="Режим анализа">${kinds}</div>${!me ? '<p class="note">Чтобы открыть «Объединённую историю» и «Вселенную», отметьте себя на шаге 3.</p>' : ''}
<div class="form">
<div class="field wide"><label for="scTarget">${sc.kind === 'unified' ? 'С кем' : sc.kind === 'universe' ? 'Охват' : 'Переписка'}</label><select id="scTarget">${tg.map(([k, l]) => `<option value="${esc(k)}"${k === sc.target ? ' selected' : ''}>${l}</option>`).join('') || '<option>нет подходящих переписок</option>'}</select>
${sc.kind === 'universe' ? '<small>Переписки не склеиваются в «общий чат»: каждая считается отдельно, сводка — по людям.</small>' : ''}</div>
<div class="field"><label for="scRel">Тип отношений</label><select id="scRel"><option value="">— выберите —</option>${Object.entries(RELS).map(([k, n]) => `<option value="${k}"${sc.rel === k ? ' selected' : ''}>${n}</option>`).join('')}</select><small>От него зависят кадры. Можно сменить потом.</small></div>
</div>`;
    host.onchange = e => {
      const t = e.target;
      if (t.name === 'scope') { sc.kind = t.value; sc.target = null; }
      else if (t.id === 'scTarget') sc.target = t.value;
      else if (t.id === 'scRel') sc.rel = t.value || null;
      if (t.id !== 'scRel') { this.renderScope(); }
      this.onScope();
    };
    $('#setup').hidden = !sc.target;
    this.onScope();
  },
  convKeys() {
    const S = this.S, sc = this.scope;
    if (!sc.target) return [];
    if (sc.kind === 'unified') return convsWith(S, sc.target).map(c => c.key);
    if (sc.kind === 'universe') return S.convList().map(c => c.key);
    return [sc.target];
  },
  // заполнить период и подписи, как раньше для одного чата
  onScope() {
    const keys = this.convKeys(); if (!keys.length) return;
    const S = this.S, P = S.people;
    const years = scopeYears(S, keys);
    const prev = $('#period').value;
    $('#period').innerHTML = years.map(([y, n]) => `<option value="${y}">${y} год — ${fmt(n)} сообщ.</option>`).join('') + '<option value="all">вся история</option><option value="custom">свои даты…</option>';
    if (prev && [...$('#period').options].some(o => o.value === prev)) $('#period').value = prev;
    else if (this.scope.kind !== 'single' || years.length > 3) $('#period').value = 'all';
    else if (years.length > 1 && years[0][1] < 300) $('#period').value = String(years[1][0]);
    $('#customDates').hidden = $('#period').value !== 'custom';
    const cnt = new Counter();
    for (const k of keys) for (const m of S.activeMsgs(S.convs.get(k))) if (!m.svc && !m.fwd) { const pid = P.pidOf(m.sender); if (pid) cnt.inc(pid); }
    const me = P.me();
    let people = cnt.most(8).map(x => x[0]);
    // «Кто вы» задаётся один раз — на шаге 3 («Это я»); здесь только переносим выбор
    if (me && cnt.get(me.pid) && !people.includes(me.pid)) people = [me.pid, ...people.slice(0, 7)];
    $('#me').innerHTML = '<option value="">—</option>' + people.map(s => `<option value="${s}"${me && me.pid === s ? ' selected' : ''}>${esc(P.get(s).name)}</option>`).join('');
    $('#groupNote').hidden = cnt.size <= 6;
    state.chatKey = 's' + hashStr(this.scope.kind + '|' + keys.slice().sort().join('|'));
    state.parsed = null;
  },
  refresh() {
    this.renderSources(); this.renderPeople(); this.renderScope();
    const ok = this.S.sources.filter(x => x.status === 'ok' && !x.excluded), nb = $('#nextBar');
    nb.hidden = !ok.length;
    if (ok.length) { const n = ok.reduce((a, x) => a + x.msgs, 0); $('#nextInfo').innerHTML = `<b>✓ Готово</b> ${ok.length} ${plural(ok.length, ['файл', 'файла', 'файлов'])} · ${fmt(n)} ${plural(n, MSGS)}`; }
    $('#goNext').onclick = () => { const t = $('#peoplePanel').hidden ? $('#sources') : $('#peoplePanel'); t.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    $('#setup').hidden = !this.scope.target || !this.S.convList().length;
  },
  // Демо: пара (как в 2.0) или «вселенная»
  async demo(kind) {
    this.S = new Session(); this.pending = [];
    for (const e of makeDemoUniverse()) { const res = await detectAndImport(e.files); const src = this.S.addSource(e, res); src.entry = e; }
    const P = this.S.people, by = n => P.list().find(p => p.name === n);
    P.setMe(by('Аня').pid);
    state.demo = true;
    if (kind === 'pair') Object.assign(this.scope, { kind: 'single', target: convsWith(this.S, by('Миша').pid)[0].key, rel: 'love' });
    else {
      P.merge(by('Аня').pid, by('Anya').pid); P.merge(by('Аня').pid, by('Вы').pid); P.merge(by('Лиза').pid, by('Liza Petrova').pid);
      Object.assign(this.scope, { kind: 'unified', target: by('Лиза').pid, rel: 'friendship' });
    }
    P.undoStack = [];
    this.refresh();
    $('#demoNote').hidden = false;
  },
};
