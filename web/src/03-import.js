// ═══════════════════════════ Import & Normalization ═══════════════════════════
// Читает JSON-экспорт Telegram Desktop (один чат или весь аккаунт) и приводит сообщения к единому виду.

function flatText(t) {
  if (t == null) return '';
  if (typeof t === 'string') return t;
  return t.map(x => (typeof x === 'string' ? x : String(x.text || ''))).join('');
}
function countLinks(m) {
  let ents = m.text_entities;
  if (ents == null && Array.isArray(m.text)) ents = m.text.filter(x => typeof x === 'object');
  return (ents || []).filter(e => e && (e.type === 'link' || e.type === 'text_link')).length;
}
function parseDT(s) {
  const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)/.exec(s || '');
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : null;
}

function listChats(data) {
  if (!data || typeof data !== 'object') return [];
  if (Array.isArray(data.messages)) return data.messages.length ? [data] : [];
  const list = (data.chats && data.chats.list) || [];
  return list.filter(c => Array.isArray(c.messages) && c.messages.length)
    .sort((a, b) => (b.type === 'personal_chat') - (a.type === 'personal_chat') || b.messages.length - a.messages.length);
}
const isGroupChat = chat => !!chat && /group|supergroup|channel/.test(chat.type || '');

// Часовой пояс. 'export' — время как записано в экспорте (часовой пояс компьютера, на котором делали экспорт).
// Иначе — IANA-имя (например, Europe/Moscow): время пересчитывается из date_unixtime.
function tzConverter(tz) {
  if (!tz || tz === 'export') return null;
  let f;
  try { f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }); }
  catch (e) { return null; }
  const cache = new Map();
  return unixSec => {
    const hk = Math.floor(unixSec / 900); // смещения кратны 15 минутам
    let off = cache.get(hk);
    if (off == null) {
      const base = hk * 900 * 1000, p = {};
      for (const x of f.formatToParts(new Date(base))) p[x.type] = x.value;
      off = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - base;
      cache.set(hk, off);
    }
    return unixSec * 1000 + off;
  };
}
const localTZ = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'export'; } catch (e) { return 'export'; } };

function msgMedia(m) {
  if (m.photo) return 'photo';
  if (m.media_type) return m.media_type;
  if (m.file) return 'file';
  if (m.location_information) return 'location';
  if (m.poll) return 'poll';
  if (m.contact_information) return 'contact';
  return null;
}

// Нормализация одного сообщения. rawToks — слова до сжатия растянутых букв (нужно для смеха),
// toks — после («люблююю» → «люблю»).
function normMessage(m, conv, dayStart) {
  let t = null;
  if (conv && m.date_unixtime != null) t = conv(+m.date_unixtime);
  if (t == null) t = parseDT(m.date);
  if (t == null) return null;
  const service = m.type !== 'message';
  const sid = String(m.from_id || m.actor_id || m.from || m.actor || 'unknown');
  const text = flatText(m.text);
  const rawToks = tokens(text.replace(URL_RE, ' '));
  return {
    id: +m.id || 0, t, day: Math.floor((t - dayStart * HOUR) / DAY), sid, name: service ? m.actor : m.from, text, rawToks,
    toks: rawToks.map(squeeze), service, action: m.action || null, callDur: m.duration_seconds || 0, discard: m.discard_reason || null,
    fwd: !!(m.forwarded_from || m.forwarded_from_id || m.saved_from), media: msgMedia(m),
    duration: m.duration_seconds || 0, links: countLinks(m), sticker: m.sticker_emoji || null,
    edited: !!m.edited, reply: m.reply_to_message_id != null ? +m.reply_to_message_id : null,
  };
}

// Асинхронный разбор частями: интерфейс не зависает и показывает прогресс.
async function parseMessages(chat, opt = {}, onProgress) {
  const dayStart = opt.dayStart || 0, conv = tzConverter(opt.tz);
  const src = chat.messages || [], msgs = [], names = {};
  const CH = 5000;
  for (let i = 0; i < src.length; i += CH) {
    for (let j = i; j < Math.min(src.length, i + CH); j++) {
      const n = normMessage(src[j], conv, dayStart);
      if (!n) continue;
      if (n.name) names[n.sid] = n.name;
      delete n.name;
      msgs.push(n);
    }
    if (onProgress) { onProgress(Math.min(1, (i + CH) / src.length)); await tick(); }
  }
  msgs.sort((a, b) => a.t - b.t || a.id - b.id);
  return { msgs, names, group: isGroupChat(chat), chatName: chat.name || '' };
}
const tick = () => new Promise(r => (typeof setTimeout === 'function' ? setTimeout(r, 0) : r()));

// Список лет с сообщениями (для выбора периода).
function yearsOf(chat) {
  const c = new Counter();
  for (const m of chat.messages || []) if (m.type === 'message' && m.date) c.inc(+m.date.slice(0, 4));
  return [...c.keys()].sort((a, b) => b - a).map(y => [y, c.g(y)]);
}
