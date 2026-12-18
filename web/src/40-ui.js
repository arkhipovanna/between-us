// ═══════════════════════════ Settings & App shell ═══════════════════════════
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const state = { parsed: null, social: null, noms: [], R: null, M: null, deck: null, tab: 'overview', demo: false, overflow: null };

// ── настройки: хранятся отдельно от переписки (localStorage), только параметры и раскладки ──
const SETTINGS_KEY = 'between-us:v2';
const DEFAULT_SETTINGS = { mode: 'multicolor', fmt: '916', comp: 'auto', duration: 6, motion: true, anon: 'none', quotes: true, lemma: true,
  customPalette: null, metrics: [], decks: {}, hidden: {}, tz: 'export', dayStart: 5, rel: null, hiddenNoms: [] };
let settings = loadSettings();
function loadSettings() {
  try { const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}'); return Object.assign({}, DEFAULT_SETTINGS, s); } catch (e) { return { ...DEFAULT_SETTINGS }; }
}
function saveSettings() {
  if (state.deck && state.chatKey && !state.demo) settings.decks[state.chatKey] = { fmt: state.deck.fmt, mode: state.deck.mode, comp: state.deck.comp, items: state.deck.items };
  if (state.deck) { settings.fmt = state.deck.fmt; settings.mode = state.deck.mode; settings.comp = state.deck.comp; }
  settings.motion = !document.body.classList.contains('nomotion');
  settings.customPalette = CUSTOM_PALETTE;
  // ограничим число сохранённых раскладок
  const keys = Object.keys(settings.decks); if (keys.length > 10) delete settings.decks[keys[0]];
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* приватный режим — просто не сохраняем */ }
}
if (settings.customPalette) CUSTOM_PALETTE = Object.assign({}, CUSTOM_PALETTE, settings.customPalette);
// ключ настроек: хеш режима и списка переписок (см. Imp.onScope)
const chatKeyOf = chat => 'c' + hashStr(String((chat.messages || []).length) + '|' + ((chat.messages || [])[0] || {}).date + '|' + (chat.id || ''));
const hiddenIds = () => (state.chatKey && settings.hidden[state.chatKey]) || [];

function setStatus(text, err) { const el = $('#status'); el.textContent = text; el.classList.toggle('err', !!err); }
// Долгая обработка идёт частями; кнопка «Отменить» прерывает её на ближайшем шаге (проверка в busy)
function busy(text, p) {
  const b = $('#busy');
  if (text == null) { b.hidden = true; state.cancel = false; return; }
  if (state.cancel && p != null) { state.cancel = false; throw new Error('Обработка отменена.'); }
  b.querySelector('.bc').hidden = p == null;
  b.hidden = false; b.querySelector('.bt').textContent = text;
  const bar = b.querySelector('.bp'); bar.hidden = p == null; if (p != null) bar.firstElementChild.style.width = Math.round(p * 100) + '%';
}
const nextFrame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 30)));
async function runBusy(text, fn) {
  busy(text); await nextFrame();
  try { return await fn(); } catch (e) { console.error(e); alert(e.message || String(e)); } finally { busy(); }
}

// ── загрузка: см. 43-import-ui.js (несколько файлов и мессенджеров) ──
const splitList = v => v.split(/[,\n]/).map(x => x.trim()).filter(Boolean);

function readOptions() {
  return {
    period: $('#period').value, from: $('#dFrom').value, to: $('#dTo').value, me: $('#me').value || null,
    title: $('#title').value.trim(), final: $('#final').value.trim(), ignore: splitList($('#ignore').value),
    fillers: splitList($('#fillers').value), keepStopwords: $('#keepStop').checked, dayStart: +$('#dayStart').value,
    tz: $('#tz').value, exportFrom: $('#exFrom').value, exportTo: $('#exTo').value,
    dailyMetric: $('#metric').value, gapMinutes: Math.max(1, +$('#gap').value || 60), top: 12, maxPeople: 6,
  };
}

async function build() {
  const keys = Imp.convKeys();
  if (!keys.length) return;
  const sc = Imp.scope;
  if (!sc.rel) { setStatus('Выберите тип отношений на шаге 4 — от него зависит набор кадров.', true); $('#scRel').focus(); return; }
  sc.known = $('#scKnown').value || '';
  const opt = readOptions();
  const P = Imp.S.people;
  if (opt.me && (!P.me() || P.me().pid !== opt.me)) P.setMe(opt.me);
  const names = {};
  // подписи в итогах — имена из шага 3 «Участники» (первое слово, строчными, как в дизайне кадров)
  for (const p of P.list()) { const n = (p.name || '').trim().split(/\s+/)[0]; if (n) names[p.pid] = n.toLowerCase(); }
  settings.tz = opt.tz; settings.dayStart = opt.dayStart; settings.rel = sc.rel; saveSettings();
  try {
    busy('Собираю сообщения…', 0); await nextFrame();
    const title = sc.kind === 'universe' ? 'вся вселенная' : sc.kind === 'unified' ? (P.get(sc.target) || {}).name : '';
    state.parsed = await scopeMessages(Imp.S, { kind: sc.kind, convKeys: keys, title }, opt, p => busy('Собираю сообщения…', p * 0.3));
    if (!state.parsed.msgs.some(m => !m.service && !(P.get(m.sid) || {}).me)) { busy(); setStatus(state.parsed.offMsgs ? 'Все собеседники исключены на шаге 3 — отметьте хотя бы одного человека.' : 'В выбранных переписках нет сообщений.', true); return; }
    opt.hidden = hiddenIds();
    state.opt = opt;
    state.R = await analyze(state.parsed.msgs, { ...state.parsed.names, ...names }, opt, p => busy('Считаю статистику…', 0.3 + p * 0.5));
    state.R.chatName = state.parsed.chatName || '';
    busy('Социальная аналитика…', 0.85); await nextFrame();
    state.social = buildSocial(Imp.S, state.parsed, state.R, { scope: sc.kind, rel: sc.rel, knownSince: sc.known || null });
    state.yoy = yoyCompare(state.parsed, state.R, opt);
    state.noms = sc.kind === 'universe' ? [] : nominations(state.parsed, state.R, state.social, settings.hiddenNoms || []);
    state.allNames = Object.assign({}, state.parsed.names, names);
    busy('Собираю кадры…', 0.95); await nextFrame();
    await fontsReady();
    rebuildModel();
    const saved = !state.demo && settings.decks[state.chatKey];
    const preset = PRESET_BY_REL[sc.kind === 'universe' ? 'universe' : sc.kind === 'group' ? 'squad' : sc.rel] || 'full';
    state.deck = { fmt: (saved && saved.fmt) || settings.fmt, mode: (saved && saved.mode) || MODE_BY_REL[sc.rel] || settings.mode, comp: (saved && saved.comp) || settings.comp, items: reconcileDeck(state.M, saved) || presetItems(state.M, preset) };
    $('#landing').hidden = true; $('#shell').hidden = false;
    renderShellHead();
    showTab(TABS.some(t => t[0] === state.tab) && state.tab ? state.tab : 'overview', true);
    window.scrollTo(0, 0);
    setStatus('Готово.');
  } catch (e) { console.error(e); setStatus(e.message, true); alert(e.message); }
  busy();
}
// Пресет и стиль по умолчанию для типа отношений (пользователь может сменить в конструкторе)
const PRESET_BY_REL = { love: 'full', friendship: 'friendship', family: 'family', squad: 'squad', universe: 'universe', work: 'full', universal: 'full' };
const MODE_BY_REL = { love: 'multicolor', friendship: 'friendship', family: 'family', squad: 'squad', work: 'editorial', universal: 'multicolor' };
async function fontsReady() {
  if (!document.fonts) return;
  const sample = 'абвгдежзАБВabcXYZ0123456789';
  await Promise.all(['800 100px Unbounded', '700 100px "Inter Tight"', '500 100px "Inter Tight"', 'italic 600 100px "Playfair Display"', '500 100px "JetBrains Mono"']
    .map(f => document.fonts.load(f, sample).catch(() => null)));
  await document.fonts.ready;
}
const FINAL_BY_REL = { love: 'спасибо, что ты есть', friendship: 'спасибо, что ты рядом', family: 'люблю вас', squad: 'лучшая компания', work: 'отличная работа', universal: 'спасибо за этот год' };
function rebuildModel() {
  state.M = buildModel(state.R, { lemma: settings.lemma, anon: settings.anon, quotes: settings.quotes, title: state.opt.title, final: state.opt.final || FINAL_BY_REL[Imp.scope.rel] || '', metrics: settings.metrics, hidden: hiddenIds() });
  extendModel(state.M, { rel: Imp.scope.rel, scope: Imp.scope.kind, social: state.social, noms: state.noms, allNames: state.allNames, knownSince: Imp.scope.known || null, yoy: state.yoy });
  state.views = {};
}
// Пересчёт после смены словарей, времени или скрытых сообщений (без повторной загрузки файла).
async function reanalyze() { await build(); }

function renderShellHead() {
  const M = state.M, R = M.R;
  renderTabs();
  $('#shRel').innerHTML = Object.entries(RELS).map(([k, n]) => `<option value="${k}"${k === M.rel ? ' selected' : ''}>${n}</option>`).join('');
  $('#shTitle').innerHTML = `${esc(M.title)} <span>итоги ${esc(M.yearLbl)}</span>`;
  $('#shMeta').textContent = `${fmt(R.total)} ${plural(R.total, MSGS)} · ${fdate(R.start, true)} — ${fdate(R.end, true)}${state.demo ? ' · ДЕМО: вымышленные данные' : ''}`;
}
const ALL_TABS = [['overview', 'Обзор'], ['analytics', 'Аналитика'], ['history', 'История'], ['squad', 'Компания'], ['universe', 'Вселенная'], ['noms', 'Номинации'], ['calendar', 'Календарь'], ['lingo', 'Лингвистика'], ['topics', 'Темы и эмоции'],
  ['memories', 'Воспоминания'], ['compare', 'Год к году'], ['quiz', 'Викторина'], ['metrics', 'Метрики'], ['data', 'Данные'], ['present', 'Презентация'], ['builder', 'Конструктор'], ['settings', 'Настройки']];
let TABS = ALL_TABS;
const TAB_WHEN = { history: M => M.soc && M.soc.hist, squad: M => M.soc && M.soc.group.people >= 3 && M.scope !== 'universe', universe: M => M.soc && M.soc.uni, noms: M => M.noms && M.noms.length, data: M => !!M.soc };
// На виду — главное; остальное в «Ещё», чтобы не разбегались глаза
const MAIN_TABS = new Set(['overview', 'history', 'squad', 'universe', 'compare', 'noms', 'present']);
function renderTabs() {
  TABS = ALL_TABS.filter(([k]) => !TAB_WHEN[k] || TAB_WHEN[k](state.M));
  const main = TABS.filter(([k]) => MAIN_TABS.has(k)), more = TABS.filter(([k]) => !MAIN_TABS.has(k));
  $('#tabs').innerHTML = main.map(([k, n]) => `<button role="tab" data-tab="${k}" aria-selected="false">${n}</button>`).join('')
    + (more.length ? `<div class="more-tabs"><button class="mt-btn" aria-haspopup="true" aria-expanded="false"><span>Ещё</span> ▾</button><div class="mt-menu" role="menu" hidden>${more.map(([k, n]) => `<button role="tab" data-tab="${k}" aria-selected="false">${n}</button>`).join('')}</div></div>` : '');
}
function showTab(t, force) {
  state.tab = t;
  $$('#tabs button[data-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === t)));
  const inMore = $(`#tabs .mt-menu button[data-tab="${t}"]`), mb = $('#tabs .mt-btn');
  if (mb) { mb.classList.toggle('on', !!inMore); mb.querySelector('span').textContent = inMore ? inMore.textContent : 'Ещё'; mb.setAttribute('aria-expanded', 'false'); $('#tabs .mt-menu').hidden = true; }
  $$('.view').forEach(v => { v.hidden = v.id !== 'v-' + t; });
  const v = $('#v-' + t);
  if (force || !state.views[t]) { VIEWS[t](v); state.views[t] = true; }
}
function refreshViews(except) { state.views = {}; showTab(state.tab, true); }

function openPresentation(start = 0, autoplay = false) {
  const deck = state.deck;
  const slides = deckSlides(state.M, deck);
  if (!slides.length) { alert('В презентации нет видимых кадров — включите их в конструкторе.'); return; }
  Player.open(state.M, slides, start, { duration: settings.duration, autoplay, formats: true, fmt: deck.fmt, onFormat: f => { deck.fmt = f; saveSettings(); return deckSlides(state.M, deck); } });
}

function clearAll() {
  if (!confirm('Удалить загруженную переписку из памяти страницы и все сохранённые настройки этого браузера?')) return;
  try { localStorage.removeItem(SETTINGS_KEY); } catch (e) { /* ничего */ }
  Imp.S = new Session(); state.parsed = state.R = state.M = state.social = null;
  location.reload();
}

function init() {
  if (!settings.motion) document.body.classList.add('nomotion');
  const drop = $('#drop'), input = $('#file'), folder = $('#folder');
  Imp.render();
  drop.addEventListener('click', () => input.click());
  drop.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
  input.addEventListener('click', e => e.stopPropagation());
  input.addEventListener('change', () => { Imp.addFiles([...input.files]); input.value = ''; });
  folder.addEventListener('change', () => { Imp.addFiles([...folder.files]); folder.value = ''; });
  $('#pickFolder').addEventListener('click', () => folder.click());
  $('#busy .bc').addEventListener('click', () => { state.cancel = true; $('#busy .bt').textContent = 'Отменяю…'; });
  ['dragenter', 'dragover'].forEach(ev => document.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(ev => document.addEventListener(ev, e => { e.preventDefault(); if (ev === 'drop' || e.target === document.documentElement) drop.classList.remove('over'); }));
  document.addEventListener('drop', e => { const f = e.dataTransfer && e.dataTransfer.files; if (f && f.length && $('#shell').hidden) Imp.addFiles([...f]); });
  $('#demo').addEventListener('click', () => runBusy('Готовлю демо…', async () => { await Imp.demo('pair'); $('#period').value = 'all'; $('#title').value = ''; setStatus('Демо: вымышленная переписка Ани и Миши.'); await build(); }));
  $('#demoUni').addEventListener('click', () => runBusy('Готовлю демо…', async () => { await Imp.demo('universe'); $('#period').value = 'all'; setStatus(''); $('#sources').scrollIntoView({ behavior: 'smooth' }); }));
  $('#period').addEventListener('change', () => { $('#customDates').hidden = $('#period').value !== 'custom'; });
  $('#build').addEventListener('click', build);
  $('#tz').innerHTML = `<option value="export">как в экспорте (время компьютера, где делали экспорт)</option>` + tzList().map(z => `<option value="${z}">${z}</option>`).join('');
  $('#tz').value = settings.tz; if (!$('#tz').value) $('#tz').value = 'export';
  $('#dayStart').value = String(settings.dayStart);
  $('#tabs').addEventListener('click', e => {
    const mb = e.target.closest('.mt-btn');
    if (mb) { const m = $('#tabs .mt-menu'); m.hidden = !m.hidden; mb.setAttribute('aria-expanded', String(!m.hidden)); return; }
    const b = e.target.closest('button[data-tab]'); if (b) showTab(b.dataset.tab);
  });
  document.addEventListener('click', e => { if (!e.target.closest('.more-tabs')) { const m = $('#tabs .mt-menu'); if (m && !m.hidden) { m.hidden = true; $('#tabs .mt-btn').setAttribute('aria-expanded', 'false'); } } });
  $('#shBack').addEventListener('click', () => { $('#shell').hidden = true; $('#landing').hidden = false; window.scrollTo(0, 0); });
  $('#shPlay').addEventListener('click', () => openPresentation(0, false));
  // смена типа отношений без повторной загрузки и пересчёта: другой набор глав, пресет и стиль
  $('#shRel').addEventListener('change', e => {
    Imp.scope.rel = e.target.value; settings.rel = e.target.value;
    rebuildModel();
    state.deck = Object.assign(state.deck, { mode: MODE_BY_REL[Imp.scope.rel] || state.deck.mode, items: presetItems(state.M, PRESET_BY_REL[Imp.scope.kind === 'universe' ? 'universe' : Imp.scope.kind === 'group' ? 'squad' : Imp.scope.rel] || 'full') });
    saveSettings(); renderShellHead(); showTab(state.tab, true);
  });
  $$('.clearAll').forEach(b => b.addEventListener('click', clearAll));
}
function tzList() {
  const local = localTZ();
  const base = ['Europe/Kaliningrad', 'Europe/Moscow', 'Europe/Samara', 'Asia/Yekaterinburg', 'Asia/Omsk', 'Asia/Novosibirsk', 'Asia/Krasnoyarsk', 'Asia/Irkutsk', 'Asia/Yakutsk', 'Asia/Vladivostok', 'Asia/Magadan', 'Asia/Kamchatka',
    'Europe/Minsk', 'Europe/Kyiv', 'Asia/Almaty', 'Asia/Tashkent', 'Asia/Tbilisi', 'Asia/Yerevan', 'Europe/Berlin', 'Europe/London', 'Europe/Belgrade', 'Europe/Istanbul', 'Asia/Dubai', 'Asia/Bangkok', 'America/New_York', 'America/Los_Angeles'];
  return [...new Set([local, ...base])].filter(z => z && z !== 'export');
}
