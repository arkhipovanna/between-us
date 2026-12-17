// ═══════════════════════════ Settings & App shell ═══════════════════════════
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const state = { data: null, chats: [], chat: null, parsed: null, R: null, M: null, deck: null, tab: 'overview', demo: false, overflow: null };

// ── настройки: хранятся отдельно от переписки (localStorage), только параметры и раскладки ──
const SETTINGS_KEY = 'between-us:v2';
const DEFAULT_SETTINGS = { mode: 'multicolor', fmt: '916', comp: 'auto', duration: 6, motion: true, anon: 'none', quotes: true, lemma: true,
  customPalette: null, metrics: [], decks: {}, hidden: {}, tz: 'export', dayStart: 5 };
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
const chatKeyOf = chat => 'c' + hashStr(String((chat.messages || []).length) + '|' + ((chat.messages || [])[0] || {}).date + '|' + (chat.id || ''));
const hiddenIds = () => (state.chatKey && settings.hidden[state.chatKey]) || [];

function setStatus(text, err) { const el = $('#status'); el.textContent = text; el.classList.toggle('err', !!err); }
function busy(text, p) {
  const b = $('#busy');
  if (text == null) { b.hidden = true; return; }
  b.hidden = false; b.querySelector('.bt').textContent = text;
  const bar = b.querySelector('.bp'); bar.hidden = p == null; if (p != null) bar.firstElementChild.style.width = Math.round(p * 100) + '%';
}
const nextFrame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 30)));
async function runBusy(text, fn) {
  busy(text); await nextFrame();
  try { return await fn(); } catch (e) { console.error(e); alert(e.message || String(e)); } finally { busy(); }
}

// ── загрузка ──
async function loadFile(file) {
  if (!file) return;
  busy('Читаю файл…', 0); await nextFrame();
  try {
    const text = await file.text();
    let data;
    try { data = JSON.parse(text); } catch (e) {
      throw new Error(/\.html?$/i.test(file.name)
        ? 'Это HTML-экспорт. Нужен формат «Машиночитаемый JSON» — сделайте экспорт ещё раз и выберите его внизу окна экспорта.'
        : 'Это не JSON-файл. Нужен result.json из папки экспорта Telegram.');
    }
    acceptData(data, false);
    setStatus(`Файл прочитан: ${file.name}. Проверьте настройки и нажмите «Построить итоги».`);
  } catch (e) { setStatus(e.message, true); }
  busy();
}
function acceptData(data, demo) {
  const chats = listChats(data);
  if (!chats.length) throw new Error('В файле нет сообщений. Это точно result.json из экспорта Telegram?');
  state.data = data; state.chats = chats; state.demo = demo;
  $('#chat').innerHTML = chats.map((c, i) => `<option value="${i}">${esc(c.name || 'Без названия')} — ${fmt(c.messages.length)} сообщ.</option>`).join('');
  $('#chatField').hidden = chats.length < 2;
  $('#demoNote').hidden = !demo;
  onChat();
  $('#setup').hidden = false;
  $('#setup').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
async function onChat() {
  const chat = state.chats[+$('#chat').value || 0];
  state.chat = chat; state.chatKey = chatKeyOf(chat);
  const years = yearsOf(chat);
  $('#period').innerHTML = years.map(([y, n]) => `<option value="${y}">${y} год — ${fmt(n)} сообщ.</option>`).join('') + '<option value="all">вся история</option><option value="custom">свои даты…</option>';
  if (years.length > 1 && years[0][1] < 300) $('#period').value = String(years[1][0]); // текущий год только начался
  $('#customDates').hidden = true;
  const cnt = new Counter();
  for (const m of chat.messages) if (m.type === 'message' && !m.forwarded_from) cnt.inc(String(m.from_id || m.from || 'unknown'));
  const names = {}; for (const m of chat.messages) if (m.from) names[String(m.from_id || m.from)] = m.from;
  const people = cnt.most(8).map(x => x[0]);
  $('#me').innerHTML = '<option value="">—</option>' + people.map(s => `<option value="${esc(s)}">${esc(names[s] || s)}</option>`).join('');
  $('#names').innerHTML = people.map(s => `<div class="nm"><span class="sw"></span><input data-sid="${esc(s)}" value="${esc((names[s] || s).split(' ')[0].toLowerCase())}" aria-label="Имя для ${esc(names[s] || s)}"></div>`).join('');
  $('#groupNote').hidden = !(isGroupChat(chat) || people.length > 2);
  paintNames();
  state.parsed = null;
}
function paintNames() {
  const me = $('#me').value, rows = $$('#names .nm');
  const order = rows.map(r => r.querySelector('input').dataset.sid);
  const sorted = me ? [me, ...order.filter(s => s !== me)] : order;
  rows.forEach(r => { const i = sorted.indexOf(r.querySelector('input').dataset.sid); r.querySelector('.sw').style.setProperty('--c', `var(--c${Math.min(i, 5)})`); });
}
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
  if (!state.chat) return;
  const opt = readOptions();
  const names = {};
  $$('#names input').forEach(i => { if (i.value.trim()) names[i.dataset.sid] = i.value.trim(); });
  settings.tz = opt.tz; settings.dayStart = opt.dayStart; saveSettings();
  try {
    busy('Разбираю сообщения…', 0); await nextFrame();
    const key = opt.tz + '|' + opt.dayStart;
    if (!state.parsed || state.parsed.key !== key || state.parsed.chat !== state.chat) {
      state.parsed = await parseMessages(state.chat, opt, p => busy('Разбираю сообщения…', p * 0.3));
      state.parsed.key = key; state.parsed.chat = state.chat;
    }
    Object.assign(state.parsed.names, names);
    opt.hidden = hiddenIds();
    state.opt = opt;
    state.R = await analyze(state.parsed.msgs, { ...state.parsed.names, ...names }, opt, p => busy('Считаю статистику…', 0.3 + p * 0.6));
    state.R.chatName = state.parsed.chatName || '';
    busy('Собираю кадры…', 0.95); await nextFrame();
    await fontsReady();
    rebuildModel();
    const saved = !state.demo && settings.decks[state.chatKey];
    state.deck = { fmt: (saved && saved.fmt) || settings.fmt, mode: (saved && saved.mode) || settings.mode, comp: (saved && saved.comp) || settings.comp, items: reconcileDeck(state.M, saved) || presetItems(state.M, 'full') };
    $('#landing').hidden = true; $('#shell').hidden = false;
    renderShellHead();
    showTab(state.tab === 'overview' || !state.tab ? 'overview' : state.tab, true);
    window.scrollTo(0, 0);
    setStatus('Готово.');
  } catch (e) { console.error(e); setStatus(e.message, true); alert(e.message); }
  busy();
}
async function fontsReady() {
  if (!document.fonts) return;
  const sample = 'абвгдежзАБВabcXYZ0123456789';
  await Promise.all(['800 100px Unbounded', '700 100px "Inter Tight"', '500 100px "Inter Tight"', 'italic 600 100px "Playfair Display"', '500 100px "JetBrains Mono"']
    .map(f => document.fonts.load(f, sample).catch(() => null)));
  await document.fonts.ready;
}
function rebuildModel() {
  state.M = buildModel(state.R, { lemma: settings.lemma, anon: settings.anon, quotes: settings.quotes, title: state.opt.title, final: state.opt.final, metrics: settings.metrics, hidden: hiddenIds() });
  state.views = {};
}
// Пересчёт после смены словарей, времени или скрытых сообщений (без повторной загрузки файла).
async function reanalyze() { await build(); }

function renderShellHead() {
  const M = state.M, R = M.R;
  $('#shTitle').innerHTML = `${esc(M.title)} <span>итоги ${esc(M.yearLbl)}</span>`;
  $('#shMeta').textContent = `${fmt(R.total)} ${plural(R.total, MSGS)} · ${fdate(R.start, true)} — ${fdate(R.end, true)}${state.demo ? ' · ДЕМО: вымышленные данные' : ''}`;
}
const TABS = [['overview', 'Обзор'], ['analytics', 'Аналитика'], ['calendar', 'Календарь'], ['lingo', 'Лингвистика'], ['topics', 'Темы и эмоции'],
  ['memories', 'Воспоминания'], ['compare', 'Сравнение годов'], ['quiz', 'Викторина'], ['metrics', 'Метрики'], ['present', 'Презентация'], ['builder', 'Конструктор'], ['settings', 'Настройки']];
function showTab(t, force) {
  state.tab = t;
  $$('#tabs button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === t)));
  $$('.view').forEach(v => { v.hidden = v.id !== 'v-' + t; });
  const v = $('#v-' + t);
  if (force || !state.views[t]) { VIEWS[t](v); state.views[t] = true; }
  const btn = $(`#tabs button[data-tab="${t}"]`); if (btn) btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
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
  location.reload();
}

function init() {
  if (!settings.motion) document.body.classList.add('nomotion');
  const drop = $('#drop'), input = $('#file');
  drop.addEventListener('click', () => input.click());
  drop.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
  input.addEventListener('change', () => loadFile(input.files[0]));
  ['dragenter', 'dragover'].forEach(ev => document.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(ev => document.addEventListener(ev, e => { e.preventDefault(); if (ev === 'drop' || e.target === document.documentElement) drop.classList.remove('over'); }));
  document.addEventListener('drop', e => { const f = e.dataTransfer && e.dataTransfer.files[0]; if (f && $('#shell').hidden) loadFile(f); });
  $('#demo').addEventListener('click', () => { acceptData({ name: 'demo', ...makeDemoChat() }, true); $('#period').value = 'all'; $('#title').value = ''; setStatus('Загружены демо-данные: вымышленная переписка Ани и Миши.'); build(); });
  $('#chat').addEventListener('change', onChat);
  $('#me').addEventListener('change', paintNames);
  $('#period').addEventListener('change', () => { $('#customDates').hidden = $('#period').value !== 'custom'; });
  $('#build').addEventListener('click', build);
  $('#tz').innerHTML = `<option value="export">как в экспорте (время компьютера, где делали экспорт)</option>` + tzList().map(z => `<option value="${z}">${z}</option>`).join('');
  $('#tz').value = settings.tz; if (!$('#tz').value) $('#tz').value = 'export';
  $('#dayStart').value = String(settings.dayStart);
  $('#tabs').innerHTML = TABS.map(([k, n]) => `<button role="tab" data-tab="${k}" aria-selected="false">${n}</button>`).join('');
  $('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) showTab(b.dataset.tab); });
  $('#shBack').addEventListener('click', () => { $('#shell').hidden = true; $('#landing').hidden = false; window.scrollTo(0, 0); });
  $('#shPlay').addEventListener('click', () => openPresentation(0, false));
  $$('.clearAll').forEach(b => b.addEventListener('click', clearAll));
}
function tzList() {
  const local = localTZ();
  const base = ['Europe/Kaliningrad', 'Europe/Moscow', 'Europe/Samara', 'Asia/Yekaterinburg', 'Asia/Omsk', 'Asia/Novosibirsk', 'Asia/Krasnoyarsk', 'Asia/Irkutsk', 'Asia/Yakutsk', 'Asia/Vladivostok', 'Asia/Magadan', 'Asia/Kamchatka',
    'Europe/Minsk', 'Europe/Kyiv', 'Asia/Almaty', 'Asia/Tashkent', 'Asia/Tbilisi', 'Asia/Yerevan', 'Europe/Berlin', 'Europe/London', 'Europe/Belgrade', 'Europe/Istanbul', 'Asia/Dubai', 'Asia/Bangkok', 'America/New_York', 'America/Los_Angeles'];
  return [...new Set([local, ...base])].filter(z => z && z !== 'export');
}
