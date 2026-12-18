// ═══════════════════════════ Sources: единая модель и адаптеры импорта ═══════════════════════════
// Каждый адаптер превращает экспорт мессенджера в «черновики переписок»: { key, plat, title, type, members, msgs }.
// Сообщение единой модели (UMsg) хранит происхождение и различает «нет данных» (null) и ноль.
//   uid      внутренний номер (уникален во всём сеансе)       src   номер источника (файла)
//   plat     платформа                                       conv  ключ переписки
//   oid      исходный id сообщения или null                  sender ключ личности «платформа:id»
//   w        время «как на часах» (мс, в полях UTC)           u     абсолютное время (мс) или null
//   text     исходный текст                                   svc   служебное сообщение
//   media    тип вложения или null                            dur   длительность (сек) или null — неизвестно
//   fwd      репост: true/false, null — источник не сообщает  reply id сообщения, на которое ответ, или null
//   react    [[ключ личности|null, эмодзи]]                   ment  [ключ личности или имя]
//   act      тип служебного события                           edited, del (удалено), links, sticker

const PLATFORMS = {
  telegram: { name: 'Telegram', short: 'TG', color: '#2AABEE' },
  whatsapp: { name: 'WhatsApp', short: 'WA', color: '#25D366' },
  vk: { name: 'ВКонтакте', short: 'VK', color: '#0077FF' },
  instagram: { name: 'Instagram Direct', short: 'IG', color: '#E1306C' },
  messenger: { name: 'Facebook Messenger', short: 'FB', color: '#0084FF' },
  csv: { name: 'Таблица CSV', short: 'CSV', color: '#777777' },
  json: { name: 'JSON', short: 'JSON', color: '#777777' },
};
// Что источник умеет сообщать: true — есть, false — не поддерживается форматом, 'partial' — частично.
const PLATFORM_CAPS = {
  telegram: { ids: true, reply: true, react: true, dur: true, fwd: true, service: true, edited: true, unix: true },
  whatsapp: { ids: false, reply: false, react: false, dur: false, fwd: false, service: true, edited: true, unix: false },
  vk: { ids: true, reply: 'partial', react: false, dur: false, fwd: true, service: 'partial', edited: true, unix: false },
  instagram: { ids: false, reply: false, react: true, dur: false, fwd: 'partial', service: false, edited: false, unix: true },
  messenger: { ids: false, reply: false, react: true, dur: false, fwd: 'partial', service: false, edited: false, unix: true },
  csv: { ids: 'map', reply: 'map', react: false, dur: false, fwd: 'map', service: 'map', edited: false, unix: 'map' },
  json: { ids: 'map', reply: 'map', react: false, dur: false, fwd: 'map', service: 'map', edited: false, unix: 'map' },
};
const capOf = (plat, k) => (PLATFORM_CAPS[plat] || {})[k];

let UID = 0;
const newUid = () => ++UID;
const idKey = (plat, raw) => `${plat}:${String(raw).trim()}`;
// невидимые управляющие символы (LRM, RLM, BOM, нулевой ширины) — вне текста сообщения
const INVIS_RE = /[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff\u200b]/g;
const cleanName = s => String(s || '').replace(INVIS_RE, '').replace(/\s+/g, ' ').trim();

function umsg(o) {
  return Object.assign({ uid: newUid(), oid: null, u: null, w: null, text: '', svc: false, act: null, media: null, dur: null, fwd: null, reply: null, react: null, ment: null, edited: false, del: false, links: 0, sticker: null, callDur: 0, discard: null }, o);
}
function draft(plat, key, title, type) { return { key, plat, title: title || 'Без названия', type: type || 'unknown', members: new Map(), msgs: [], warnings: [], nativeId: null }; }
function addMember(d, key, name) { if (!key) return; const n = cleanName(name); if (!d.members.has(key) || (n && !d.members.get(key))) d.members.set(key, n || ''); }

// ── Telegram (JSON-экспорт чата или всего аккаунта) ──
function importTelegram(data) {
  const chats = Array.isArray(data.messages) ? [data] : ((data.chats && data.chats.list) || []);
  const out = [];
  for (const chat of chats) {
    if (!Array.isArray(chat.messages) || !chat.messages.length) continue;
    const group = /group|supergroup|channel/.test(chat.type || '');
    const d = draft('telegram', 'tg:' + (chat.id != null ? chat.id : hashStr(String(chat.name) + chat.messages.length)), chat.name || (chat.type === 'saved_messages' ? 'Избранное' : 'Без названия'), group ? 'group' : 'personal');
    d.nativeId = chat.id;
    const users = new Map(); // username → ключ личности (для упоминаний @)
    for (const m of chat.messages) {
      const service = m.type !== 'message';
      const raw = m.from_id || m.actor_id || m.from || m.actor;
      const sender = raw != null ? idKey('telegram', raw) : null;
      const name = service ? m.actor : m.from;
      if (sender) addMember(d, sender, name);
      let w = parseDT(m.date);
      const u = m.date_unixtime != null ? +m.date_unixtime * 1000 : null;
      if (w == null && u == null) continue;
      const ents = Array.isArray(m.text_entities) ? m.text_entities : (Array.isArray(m.text) ? m.text.filter(x => typeof x === 'object') : []);
      const ment = [];
      for (const e of ents) {
        if (e.type === 'mention' && e.text) ment.push('@' + String(e.text).replace(/^@/, '').toLowerCase());
        if (e.type === 'mention_name' && e.user_id != null) ment.push(idKey('telegram', 'user' + e.user_id));
      }
      const react = [];
      for (const r of m.reactions || []) {
        const emo = r.emoji || (r.type === 'custom_emoji' ? '★' : '?');
        const recent = Array.isArray(r.recent) ? r.recent : [];
        recent.forEach(x => react.push([x.from_id ? idKey('telegram', x.from_id) : null, emo]));
        for (let k = recent.length; k < (r.count || 0); k++) react.push([null, emo]);
      }
      d.msgs.push(umsg({
        plat: 'telegram', oid: m.id != null ? +m.id : null, sender, w, u, text: flatText(m.text), svc: service, act: m.action || null,
        media: msgMedia(m), dur: m.duration_seconds != null ? +m.duration_seconds : (msgMedia(m) ? null : 0), fwd: !!(m.forwarded_from || m.forwarded_from_id || m.saved_from),
        reply: m.reply_to_message_id != null ? +m.reply_to_message_id : null, react: react.length ? react : null, ment: ment.length ? ment : null,
        edited: !!m.edited, links: countLinks(m), sticker: m.sticker_emoji || null, callDur: m.duration_seconds || 0, discard: m.discard_reason || null,
      }));
      if (m.from && m.from_id && /^@/.test(m.from) === false) users.set(String(m.from).toLowerCase(), sender);
    }
    d.usernames = users;
    if (d.msgs.length) out.push(d);
  }
  return out;
}

// ── WhatsApp (TXT из «Экспорт чата», Android и iOS, любые локали) ──
const WA_HEAD_RE = /^\u200e?\[?(\d{1,4})[./-](\d{1,2})[./-](\d{2,4}),?\s+(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?\s*([AaPp]\.?\s?[Mm]\.?|[ДдПп]\.?\s?[Пп]\.?)?\]?\s*(?:[-–—]\s*)?(.*)$/;
const WA_MEDIA = [
  [/^<?(media omitted|без медиафайлов|медиафайл отсутствует|медиа отсутствуют|файл не включ[её]н)>?$/i, 'unknown'],
  [/(image|изображение|фото).*(omitted|отсутству)/i, 'photo'], [/(video|видео).*(omitted|отсутству)/i, 'video_file'],
  [/(audio|аудио).*(omitted|отсутству)/i, 'voice_message'], [/(sticker|стикер).*(omitted|отсутству)/i, 'sticker'],
  [/(gif).*(omitted|отсутству)/i, 'animation'], [/(document|документ).*(omitted|отсутству)/i, 'file'],
  [/^PTT-\d+-WA\d+\.\w+/i, 'voice_message'], [/^IMG-\d+-WA\d+\.\w+/i, 'photo'], [/^VID-\d+-WA\d+\.\w+/i, 'video_file'],
  [/^STK-\d+-WA\d+\.\w+/i, 'sticker'], [/^AUD-\d+-WA\d+\.\w+/i, 'audio_file'], [/\((file attached|файл прикреплён|файл прикреплен)\)$/i, 'file'],
];
const WA_DELETED_RE = /^(this message was deleted|you deleted this message|данное сообщение удалено|это сообщение удалено|вы удалили (данное|это) сообщение|сообщение удалено)\.?$/i;
const WA_EDITED_RE = /\s*<(this message was edited|сообщение изменено|изменено)>\s*$/i;
const WA_SYSTEM_RE = /(end-to-end encrypted|сквозным шифрованием|created group|создал\(?а?\)? группу|создали группу|added|добавил|left$|вышел|вышла|покинул|removed|удалил\(?а?\) |changed (the )?(subject|group|this group)|изменил\(?а?\) (тему|описание|значок|настройки)|joined using|присоединил|security code|код безопасности|missed (voice|video) call|пропущенный|changed their phone number|сменил\(?а?\) номер|disappearing messages|исчезающие сообщения|now an admin|теперь администратор)/i;

function waParse(text, opt = {}) {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const heads = [];
  for (let i = 0; i < lines.length; i++) {
    const m = WA_HEAD_RE.exec(lines[i]);
    if (m && +m[4] < 24 && +m[5] < 60) heads.push([i, m]);
  }
  if (heads.length < 1) return null;
  // порядок даты: ищем однозначные признаки
  let dmy = 0, mdy = 0, ymd = 0;
  for (const [, m] of heads) {
    if (m[1].length === 4) ymd++; else if (+m[1] > 12) dmy++; else if (+m[2] > 12) mdy++;
  }
  const sep = (/^\u200e?\[?\d{1,4}([./-])/.exec(lines[heads[0][0]]) || [])[1];
  const ampm = heads.some(([, m]) => m[7]);
  let order = opt.dateOrder;
  let ambiguous = false;
  if (!order) {
    if (ymd) order = 'ymd'; else if (dmy && !mdy) order = 'dmy'; else if (mdy && !dmy) order = 'mdy';
    else { ambiguous = !(dmy && mdy); order = sep === '/' && ampm ? 'mdy' : 'dmy'; }
  }
  const msgs = [];
  let cur = null;
  const flush = () => { if (cur) msgs.push(cur); cur = null; };
  let hi = 0;
  for (let i = 0; i < lines.length; i++) {
    if (hi < heads.length && heads[hi][0] === i) {
      flush();
      const m = heads[hi][1]; hi++;
      let a = +m[1], b = +m[2], c = +m[3];
      let y, mo, d;
      if (order === 'ymd') [y, mo, d] = [a, b, c]; else if (order === 'mdy') [mo, d, y] = [a, b, c]; else [d, mo, y] = [a, b, c];
      if (y < 100) y += 2000;
      let h = +m[4]; const ap = (m[7] || '').toLowerCase().replace(/[.\s]/g, '');
      if (ap === 'pm' || ap === 'пп') { if (h < 12) h += 12; } else if ((ap === 'am' || ap === 'дп') && h === 12) h = 0;
      const w = Date.UTC(y, mo - 1, d, h, +m[5], +(m[6] || 0));
      cur = { w: isNaN(w) ? null : w, body: m[8] || '', bad: isNaN(w) || mo > 12 || d > 31 };
    } else if (cur) cur.body += '\n' + lines[i];
  }
  flush();
  return { msgs, order, ambiguous, counts: { dmy, mdy, ymd } };
}

function importWhatsApp(text, fileName, opt = {}) {
  const P = waParse(text, opt);
  if (!P || !P.msgs.length) throw new Error('Не похоже на экспорт WhatsApp: не нашлось строк вида «дата, время - имя: текст».');
  const rows = [];
  const senders = new Counter();
  for (const x of P.msgs) {
    const body = x.body.replace(/^\u200e/, '');
    const k = body.indexOf(': ');
    let name = null, msg = body;
    if (k > 0 && k <= 80 && !/\n/.test(body.slice(0, k))) { name = cleanName(body.slice(0, k)); msg = body.slice(k + 2); }
    rows.push({ x, name, msg });
    if (name) senders.inc(name);
  }
  const title0 = cleanName(String(fileName || '').replace(/\.(txt|zip)$/i, '').replace(/^(_chat|WhatsApp Chat( with| -)?|Чат WhatsApp с|Чат WhatsApp -)\s*/i, '')) || 'WhatsApp';
  const people = senders.most().map(([n]) => n);
  const d = draft('whatsapp', 'wa:' + people.slice().sort().join('|').slice(0, 300), title0, 'unknown');
  let system = 0, bad = 0;
  for (const { x, name, msg } of rows) {
    if (x.bad || x.w == null) { bad++; continue; }
    let text = msg.replace(/^\u200e/, '');
    const isSys = !name || (senders.g(name) === 1 && WA_SYSTEM_RE.test(name));
    if (isSys) {
      system++;
      const st = cleanName(name ? name + ': ' + text : text);
      d.msgs.push(umsg({ plat: 'whatsapp', sender: null, w: x.w, text: st, svc: true, act: /created group|создал/i.test(st) ? 'create_group' : /added|добавил/i.test(st) ? 'invite_members' : /left|вышел|вышла|покинул/i.test(st) ? 'leave' : /removed|удалил/i.test(st) ? 'remove_members' : 'system' }));
      continue;
    }
    const sender = idKey('whatsapp', name);
    addMember(d, sender, name);
    let edited = false;
    if (WA_EDITED_RE.test(text)) { edited = true; text = text.replace(WA_EDITED_RE, ''); }
    const t = text.trim();
    if (WA_DELETED_RE.test(t)) { d.msgs.push(umsg({ plat: 'whatsapp', sender, w: x.w, text: '', del: true, fwd: null })); continue; }
    let media = null;
    for (const [rx, kind] of WA_MEDIA) if (rx.test(t)) { media = kind; break; }
    // вложение не «пересланное»: WhatsApp не помечает репосты в экспорте — fwd = null (нет данных)
    d.msgs.push(umsg({ plat: 'whatsapp', sender, w: x.w, text: media ? '' : text.replace(INVIS_RE, ''), media, dur: media ? null : 0, fwd: null, edited, links: count(text, URL_RE), ment: (text.match(/@[\p{L}\d+ _.-]{2,30}/gu) || []).map(s => s.trim().toLowerCase()) }));
  }
  const real = [...d.members.values()];
  d.key = 'wa:' + real.slice().sort().join('|').slice(0, 300);
  d.type = real.length > 2 || d.msgs.some(m => m.act === 'create_group') ? 'group' : 'personal';
  if (P.ambiguous) d.warnings.push('Формат даты неоднозначен: проверьте, верно ли выбрано ДД.ММ или ММ/ДД.');
  if (bad) d.warnings.push(`${bad} строк с невозможной датой пропущено — возможно, неверный порядок даты.`);
  d.dateOrder = P.order; d.dateAmbiguous = P.ambiguous;
  d.warnings.push('WhatsApp не сохраняет в экспорте ответы, реакции, длительность голосовых и пометку репостов.');
  return [d];
}

// ── ВКонтакте (официальный архив: messages/<id>/messages*.html, UTF-8 или Windows-1251) ──
// HTML разбирается регулярными выражениями как текст: скрипты не исполняются, ссылки не открываются.
const VK_MON = { янв: 0, фев: 1, мар: 2, апр: 3, мая: 4, май: 4, июн: 5, июл: 6, авг: 7, сен: 8, окт: 9, ноя: 10, дек: 11, jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
function htmlText(s) {
  return String(s).replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&amp;/g, '&');
}
function vkDate(s) {
  const m = /(\d{1,2})\s+([а-яёa-z]{3})[а-яёa-z]*\.?\s+(\d{4})\s+(?:в|at)\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm)?/i.exec(s);
  if (!m) return null;
  const mo = VK_MON[m[2].toLowerCase()];
  if (mo == null) return null;
  let h = +m[4]; if (m[7]) { const pm = m[7].toLowerCase() === 'pm'; if (pm && h < 12) h += 12; if (!pm && h === 12) h = 0; }
  return Date.UTC(+m[3], mo, +m[1], h, +m[5], +(m[6] || 0));
}
const VK_ATT = [[/фотограф|photo/i, 'photo'], [/видеозап|video/i, 'video_file'], [/голосов|аудиосообщ|voice/i, 'voice_message'], [/аудиозап|audio/i, 'audio_file'],
  [/стикер|sticker/i, 'sticker'], [/документ|document|file/i, 'file'], [/граффити|graffiti/i, 'photo'], [/подарок|gift/i, 'gift'], [/запись на стене|wall/i, 'wall'], [/карта|map|geo/i, 'location'], [/опрос|poll/i, 'poll']];

function importVKPages(pages, index) {
  // pages: [{path, html}] одной папки-диалога; index: Map peer → имя из index-messages.html
  const byPeer = new Map();
  for (const p of pages) {
    const m = /(?:^|\/)messages\/(-?\d+)\/messages\d*\.html$/i.exec(p.path);
    const peer = m ? m[1] : (/(-?\d+)\/[^/]*$/.exec(p.path) || [])[1] || p.path;
    if (!byPeer.has(peer)) byPeer.set(peer, []);
    byPeer.get(peer).push(p);
  }
  const out = [];
  for (const [peer, list] of byPeer) {
    const group = +peer >= 2000000000;
    const d = draft('vk', 'vk:' + peer, (index && index.get(peer)) || '', group ? 'group' : 'personal');
    d.nativeId = peer;
    const seen = new Set();
    let titleGuess = '';
    for (const p of list) {
      const html = p.html;
      if (!titleGuess) { const t = /<div class="ui_crumb"[^>]*>([^<]{1,120})<\/div>\s*(?:<\/div>|$)/i.exec(html) || /<title>([^<]{1,120})<\/title>/i.exec(html); if (t) titleGuess = cleanName(htmlText(t[1])); }
      const blocks = html.split(/<div class="message"/i).slice(1);
      for (const b0 of blocks) {
        const b = b0.split(/<div class="message"|<\/body>/i)[0];
        const id = (/data-id="(\d+)"/.exec(b) || [])[1];
        if (id && seen.has(id)) continue;
        if (id) seen.add(id);
        const head = (/<div class="message__header">([\s\S]*?)<\/div>/i.exec(b) || [])[1] || '';
        const link = /<a[^>]*href="[^"]*?vk\.com\/(id\d+|club\d+|public\d+|[\w.]+)"[^>]*>([\s\S]*?)<\/a>/i.exec(head);
        const headText = htmlText(head);
        const w = vkDate(headText);
        if (w == null) continue;
        let sender, name;
        if (link) { sender = idKey('vk', link[1].replace(/^id/, '')); name = cleanName(htmlText(link[2])); }
        else { const nm = cleanName(headText.split(',')[0]); if (/^(вы|you)$/i.test(nm)) { sender = 'vk:@self'; name = 'Вы'; } else { sender = idKey('vk', nm); name = nm; } }
        addMember(d, sender, name);
        const afterHead = b.slice(b.indexOf('</div>', b.indexOf('message__header')) + 6);
        const kl = afterHead.search(/<div class="kludges">/i);
        const bodyHtml = kl >= 0 ? afterHead.slice(0, kl) : afterHead;
        const klHtml = kl >= 0 ? afterHead.slice(kl) : '';
        const text = htmlText(bodyHtml).replace(/\n{3,}/g, '\n\n').trim();
        const atts = [...klHtml.matchAll(/<div class="attachment__description">([\s\S]*?)<\/div>/gi)].map(x => htmlText(x[1]).trim());
        let media = null, fwd = false, svc = false, act = null;
        for (const a of atts) {
          if (/прикрепл[её]нн?(ое|ых) сообщени|пересланн|forwarded|attached message/i.test(a)) { fwd = true; continue; }
          for (const [rx, k] of VK_ATT) if (rx.test(a)) { if (k === 'wall') fwd = true; else media = media || k; break; }
        }
        const klText = htmlText(klHtml.replace(/<div class="attachment[\s\S]*?<\/div>/gi, '')).trim();
        if (!text && !atts.length && klText) { svc = true; act = /пригласил|invited|добавил/i.test(klText) ? 'invite_members' : /покинул|вышел|вышла|left/i.test(klText) ? 'leave' : /исключил|kicked|removed/i.test(klText) ? 'remove_members' : 'system'; }
        d.msgs.push(umsg({ plat: 'vk', oid: id ? +id : null, sender, w, text: svc ? klText : text, svc, act, media, dur: media ? null : 0, fwd, edited: /\(ред\.\)|\(edited\)/i.test(headText), links: count(text, URL_RE) }));
      }
    }
    if (!d.title || d.title === 'Без названия') d.title = titleGuess || `Диалог ${peer}`;
    if (d.members.size > 2) d.type = 'group';
    d.warnings.push('ВКонтакте: длительность голосовых и реакции в архиве недоступны; ответы на сообщения не размечены.');
    if (d.msgs.length) out.push(d);
  }
  return out;
}
function vkIndex(html) {
  const m = new Map();
  for (const x of html.matchAll(/<a[^>]*href="(-?\d+)\/messages\d*\.html"[^>]*>([\s\S]*?)<\/a>/gi)) m.set(x[1], cleanName(htmlText(x[2])));
  return m;
}

// ── Instagram Direct и Facebook Messenger (JSON из «Скачать вашу информацию») ──
// Строки в этих экспортах закодированы «байты UTF-8 как Latin-1» — исправляем.
function fixMojibake(s) {
  if (typeof s !== 'string' || !/[\u00c2-\u00f4][\u0080-\u00bf]/.test(s)) return s;
  try { const b = Uint8Array.from([...s].map(c => c.charCodeAt(0) & 0xff)); return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { return s; }
}
function importMeta(data, path, platHint) {
  const plat = platHint || (/instagram/i.test(path) ? 'instagram' : /facebook|messenger/i.test(path) ? 'messenger' : (data.thread_type || data.joinable_mode ? 'messenger' : 'instagram'));
  const thread = data.thread_path || (/(inbox|message_requests|archived_threads|filtered_threads|e2ee_cutover)\/[^/]+/.exec(path) || [])[0] || path;
  const parts = (data.participants || []).map(p => cleanName(fixMojibake(p.name || p)));
  const title = cleanName(fixMojibake(data.title || '')) || parts.join(', ');
  const d = draft(plat, plat.slice(0, 2) + ':' + thread, title, parts.length > 2 ? 'group' : 'personal');
  parts.forEach(n => addMember(d, idKey(plat, n), n));
  for (const m of data.messages || []) {
    const name = cleanName(fixMojibake(m.sender_name || ''));
    const sender = name ? idKey(plat, name) : null;
    if (sender) addMember(d, sender, name);
    const u = m.timestamp_ms != null ? +m.timestamp_ms : (m.timestamp != null ? +m.timestamp * 1000 : null);
    if (u == null) continue;
    let media = null;
    if (m.photos) media = 'photo'; else if (m.videos) media = 'video_file'; else if (m.audio_files) media = 'voice_message'; else if (m.gifs) media = 'animation'; else if (m.sticker) media = 'sticker'; else if (m.files) media = 'file';
    const text = fixMojibake(m.content || '');
    const sys = m.type && m.type !== 'Generic' && m.type !== 'Share' && !text;
    const react = (m.reactions || []).map(r => [r.actor ? idKey(plat, cleanName(fixMojibake(r.actor))) : null, fixMojibake(r.reaction || '?')]);
    d.msgs.push(umsg({ plat, sender, u, text: m.is_unsent ? '' : text, del: !!m.is_unsent, svc: !!sys, act: sys ? String(m.type).toLowerCase() : null, media, dur: media === 'voice_message' ? null : (media ? null : 0), fwd: m.share ? true : (PLATFORM_CAPS[plat].fwd ? false : null), react: react.length ? react : null, links: m.share && m.share.link ? 1 : count(text, URL_RE), callDur: m.call_duration || 0 }));
  }
  d.warnings.push(`${PLATFORMS[plat].name}: в выгрузке нет id сообщений и ответов; длительность голосовых недоступна.`);
  return d.msgs.length ? [d] : [];
}

// ── Универсальный CSV и JSON с сопоставлением полей ──
const MAP_FIELDS = { sender: 'Отправитель', recipient: 'Получатель', date: 'Дата (или дата и время)', time: 'Время', text: 'Текст', id: 'ID сообщения', type: 'Тип сообщения', attachment: 'Вложение', forwarded: 'Репост', reply: 'Ответ на ID', conversation: 'ID диалога' };
const MAP_GUESS = {
  sender: /^(sender|from|author|user|name|отправитель|автор|от кого|имя)$/i, recipient: /^(recipient|to|получатель|кому)$/i,
  date: /^(date|datetime|timestamp|time_?stamp|created(_at)?|sent(_at)?|дата|дата и время)$/i, time: /^(time|время)$/i,
  text: /^(text|message|content|body|текст|сообщение)$/i, id: /^(id|message_?id|msg_?id|номер)$/i, type: /^(type|kind|тип)$/i,
  attachment: /^(attachment|media|file|вложение|медиа)$/i, forwarded: /^(forwarded|is_forwarded|fwd|repost|репост|переслано)$/i,
  reply: /^(reply|reply_to|reply_to_id|in_reply_to|ответ)$/i, conversation: /^(chat|chat_?id|conversation|conversation_?id|dialog|dialog_?id|thread|диалог|чат)$/i,
};
function csvParse(text) {
  const t = text.replace(/^\uFEFF/, '');
  const first = t.slice(0, t.indexOf('\n') > 0 ? t.indexOf('\n') : t.length);
  const delim = [';', ',', '\t'].map(c => [c, first.split(c).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; continue; }
    if (c === '"') q = true; else if (c === delim) { row.push(f); f = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; } else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  const head = (rows.shift() || []).map(h => h.trim());
  return { head, rows: rows.filter(r => r.some(x => x !== '')) };
}
function flattenObj(o, pre = '', out = {}) {
  for (const [k, v] of Object.entries(o || {})) {
    const key = pre ? pre + '.' + k : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) flattenObj(v, key, out); else out[key] = Array.isArray(v) ? (v.length && typeof v[0] !== 'object' ? v.join(' ') : v.length ? '[' + v.length + ']' : '') : v;
  }
  return out;
}
function jsonTable(data) {
  let arr = Array.isArray(data) ? data : null;
  if (!arr && data && typeof data === 'object') for (const v of Object.values(data)) if (Array.isArray(v) && v.length && typeof v[0] === 'object') { arr = v; break; }
  if (!arr) throw new Error('В JSON не нашлось списка сообщений.');
  const rows = arr.slice(0, 2000000).map(x => flattenObj(x));
  const head = [...new Set(rows.slice(0, 200).flatMap(r => Object.keys(r)))];
  return { head, rows: rows.map(r => head.map(h => r[h] == null ? '' : String(r[h]))) };
}
function guessMapping(head) {
  const map = {};
  for (const [f, rx] of Object.entries(MAP_GUESS)) { const i = head.findIndex(h => rx.test(h.replace(/^.*\./, ''))); if (i >= 0 && !Object.values(map).includes(i)) map[f] = i; }
  return map;
}
// Дата: ISO, Unix (сек/мс), ДД.ММ.ГГГГ, ММ/ДД/ГГГГ (order), ГГГГ-ММ-ДД ЧЧ:ММ.
function parseAnyDate(s, timeS, order = 'dmy') {
  s = String(s || '').trim(); if (!s) return null;
  if (/^\d{9,13}$/.test(s)) { const n = +s; return { u: s.length > 11 ? n : n * 1000 }; }
  let m = /^(\d{4})-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d)(?::(\d\d))?(?:\.\d+)?(Z|[+-]\d\d:?\d\d)?)?/.exec(s);
  if (m) {
    const w = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
    if (m[7]) { const off = m[7] === 'Z' ? 0 : (m[7][0] === '-' ? -1 : 1) * (+m[7].slice(1, 3) * 60 + +m[7].slice(-2)); return { u: w - off * 60000 }; }
    return { w: timeS ? w + hmToMs(timeS) : w };
  }
  m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})(?:[ ,T]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AaPp][Mm])?)?/.exec(s);
  if (m) {
    let [a, b, y] = [+m[1], +m[2], +m[3]]; if (y < 100) y += 2000;
    const [d, mo] = order === 'mdy' ? [b, a] : [a, b];
    let h = +(m[4] || 0); if (m[7]) { const pm = /p/i.test(m[7]); if (pm && h < 12) h += 12; if (!pm && h === 12) h = 0; }
    const w = Date.UTC(y, mo - 1, d, h, +(m[5] || 0), +(m[6] || 0));
    return isNaN(w) ? null : { w: timeS && !m[4] ? w + hmToMs(timeS) : w };
  }
  return null;
}
function hmToMs(t) { const m = /(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(String(t)); return m ? ((+m[1] * 60 + +m[2]) * 60 + +(m[3] || 0)) * 1000 : 0; }
const truthy = v => /^(1|true|yes|да|y|t)$/i.test(String(v).trim());

function importTable(table, map, plat, fileName, opt = {}) {
  const col = (r, f) => (map[f] != null && map[f] >= 0 ? r[map[f]] : undefined);
  if (map.sender == null || map.date == null) throw new Error('Укажите хотя бы столбцы «Отправитель» и «Дата».');
  const convs = new Map();
  let bad = 0;
  for (const r of table.rows) {
    const dt = parseAnyDate(col(r, 'date'), col(r, 'time'), opt.dateOrder);
    if (!dt) { bad++; continue; }
    const ck = String(col(r, 'conversation') || fileName || 'import');
    let d = convs.get(ck);
    if (!d) { d = draft(plat, plat + ':' + ck, ck, 'unknown'); convs.set(ck, d); }
    const name = cleanName(col(r, 'sender'));
    const sender = name ? idKey(plat, name) : null;
    if (sender) addMember(d, sender, name);
    const rcp = cleanName(col(r, 'recipient') || ''); if (rcp) addMember(d, idKey(plat, rcp), rcp);
    const type = String(col(r, 'type') || '').toLowerCase();
    const att = String(col(r, 'attachment') || '').trim();
    const svc = /^(service|system|служеб)/.test(type);
    let media = null;
    if (att || /photo|image|фото|video|видео|voice|audio|голос|sticker|стикер|file|файл/.test(type)) {
      const s = (type + ' ' + att).toLowerCase();
      media = /voice|голос|ptt/.test(s) ? 'voice_message' : /photo|image|фото|jpg|png/.test(s) ? 'photo' : /video|видео|mp4/.test(s) ? 'video_file' : /sticker|стикер/.test(s) ? 'sticker' : 'file';
    }
    const id = col(r, 'id'), rp = col(r, 'reply'), fw = col(r, 'forwarded');
    const text = String(col(r, 'text') || '');
    d.msgs.push(umsg({ plat, oid: id !== undefined && id !== '' ? String(id) : null, sender, w: dt.w != null ? dt.w : null, u: dt.u != null ? dt.u : null, text: svc ? text : text, svc, act: svc ? 'system' : null, media, dur: media ? null : 0, fwd: map.forwarded != null ? truthy(fw) : null, reply: rp ? String(rp) : null, links: count(text, URL_RE) }));
  }
  for (const d of convs.values()) { d.type = d.members.size > 2 ? 'group' : 'personal'; if (bad) d.warnings.push(`${bad} строк без распознанной даты пропущено.`); }
  return [...convs.values()].filter(d => d.msgs.length);
}

// ── Автоопределение формата ──
// files: [{path, size, read(): Promise<Uint8Array>}] — содержимое архива, папки или одиночный файл.
async function detectAndImport(files, opt = {}) {
  const res = { convs: [], kind: null, warnings: [], errors: [], pending: null };
  const byName = p => files.filter(f => p.test(f.path));
  const readText = async (f, hint) => decodeText(await f.read(), hint);
  // Telegram JSON
  for (const f of byName(/(^|\/)result\.json$|\.json$/i)) {
    if (/message_\d+\.json$/i.test(f.path)) continue;
    let data;
    try { data = JSON.parse(await readText(f)); } catch (e) { if (files.length === 1) res.errors.push(`${f.path}: это не JSON или файл повреждён.`); continue; }
    if (data && (Array.isArray(data.messages) && data.messages.some(m => m && (m.date_unixtime != null || m.type === 'message' || m.type === 'service')) || (data.chats && Array.isArray(data.chats.list)))) {
      res.kind = 'telegram'; res.convs.push(...importTelegram(data));
    } else if (data && Array.isArray(data.messages) && data.messages.some(m => m && m.sender_name != null)) {
      res.kind = res.kind || 'meta'; res.convs.push(...importMeta(data, f.path, opt.metaPlatform));
    } else if (files.length === 1) {
      res.kind = 'json'; res.pending = { type: 'table', plat: 'json', table: jsonTable(data), file: f.path };
    }
  }
  // Instagram / Messenger: message_1.json, message_2.json… внутри папок переписок
  const metaFiles = byName(/message_\d+\.json$/i);
  if (metaFiles.length) {
    res.kind = res.kind || 'meta';
    const groups = new Map();
    for (const f of metaFiles) {
      try {
        const data = JSON.parse(await readText(f));
        const [d] = importMeta(data, f.path, opt.metaPlatform);
        if (!d) continue;
        if (groups.has(d.key)) { const g = groups.get(d.key); g.msgs.push(...d.msgs); d.members.forEach((v, k) => addMember(g, k, v)); } else groups.set(d.key, d);
      } catch (e) { res.errors.push(`${f.path}: ${e.message}`); }
    }
    res.convs.push(...groups.values());
  }
  // WhatsApp TXT
  for (const f of byName(/\.txt$/i)) {
    const text = await readText(f);
    const P = waParse(text.slice(0, 20000), {});
    if (!P || P.msgs.length < 2) continue;
    res.kind = res.kind || 'whatsapp';
    const zipName = files.zipName || '';
    const name = /^_?chat\.txt$/i.test(f.path.split('/').pop()) && zipName ? zipName : f.path.split('/').pop();
    try { res.convs.push(...importWhatsApp(text, name, { dateOrder: opt.dateOrder })); } catch (e) { res.errors.push(`${f.path}: ${e.message}`); }
  }
  // ВКонтакте HTML
  const vkPages = byName(/(^|\/)messages\/-?\d+\/messages\d*\.html$/i);
  const loneHtml = byName(/\.html?$/i);
  if (vkPages.length || loneHtml.length) {
    const idx = byName(/index-messages\.html$/i)[0];
    const index = idx ? vkIndex(await readText(idx)) : null;
    const pages = [];
    for (const f of vkPages.length ? vkPages : loneHtml) {
      const html = await readText(f);
      if (/class="message__header"/.test(html)) pages.push({ path: f.path, html });
      else if (!vkPages.length && /class="message (default|service)|tgme|Exported Data/i.test(html)) res.errors.push(`${f.path}: это HTML-экспорт Telegram. Нужен формат «Машиночитаемый JSON».`);
    }
    if (pages.length) { res.kind = res.kind || 'vk'; res.convs.push(...importVKPages(pages, index)); }
  }
  // CSV
  const csvs = byName(/\.csv$/i);
  if (csvs.length && !res.convs.length) {
    const f = csvs[0];
    res.kind = 'csv'; res.pending = { type: 'table', plat: 'csv', table: csvParse(await readText(f)), file: f.path };
  }
  if (!res.convs.length && !res.pending && !res.errors.length) res.errors.push('Не удалось определить формат. Поддерживаются: Telegram (JSON), WhatsApp (TXT или ZIP), ВКонтакте (архив или HTML), Instagram и Messenger (JSON), CSV и JSON.');
  return res;
}

// Файл, папка или архив → список виртуальных файлов
async function filesFromInput(fileList) {
  const out = [];
  for (const f of fileList) {
    const path = f.webkitRelativePath || f.name;
    if (/\.zip$/i.test(f.name)) {
      const z = await openZip(f);
      const useful = z.entries.filter(e => /\.(json|txt|html?|csv)$/i.test(e.name) && !/(^|\/)(__MACOSX|\.)/.test(e.name));
      const arr = useful.map(e => ({ path: e.name, size: e.usize, read: () => z.read(e) }));
      arr.zipName = f.name.replace(/\.zip$/i, '');
      out.push({ name: f.name, size: f.size, files: arr });
    } else {
      out.push({ name: path, size: f.size, files: [{ path, size: f.size, read: async () => new Uint8Array(await f.arrayBuffer()) }] });
    }
  }
  return out;
}
