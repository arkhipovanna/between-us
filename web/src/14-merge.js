// ═══════════════════════════ Сеанс: источники, единая история, режимы анализа ═══════════════════════════
// Всё хранится только в памяти вкладки. Закрыли страницу или нажали «Очистить» — данных нет.

class Session {
  constructor() { this.sources = []; this.convs = new Map(); this.people = new People(); this.seq = 0; this.suspects = []; this.confirmedDups = new Set(); }
  // Добавить результат одного файла/архива. Возвращает источник.
  addSource(entry, res) {
    const src = { id: ++this.seq, name: entry.name, size: entry.size, kind: res.kind, plat: null, status: res.errors.length && !res.convs.length ? 'error' : 'ok', warnings: [], errors: res.errors.slice(), convKeys: [], msgs: 0, dupsRemoved: 0, excluded: false, from: null, to: null, added: Date.now() };
    for (const d of res.convs) {
      src.plat = src.plat || d.plat;
      const n0 = d.msgs.length;
      // 1) точные дубли внутри файла (одинаковый id; или одинаковые отправитель+время+текст+вложение у платформ без id в одном и том же сообщении-источнике)
      const seen = new Set(), keep = [];
      for (const m of d.msgs) {
        const k = m.oid != null ? 'i' + m.oid : null;
        if (k && seen.has(k)) continue;
        if (k) seen.add(k);
        m.src = src.id; m.conv = d.key;
        keep.push(m);
      }
      d.msgs = keep;
      src.dupsRemoved += n0 - keep.length;
      d.warnings.forEach(w => src.warnings.includes(w) || src.warnings.push(w));
      this.mergeConv(d, src);
      src.convKeys.push(d.key);
      src.msgs += d.msgs.length;
      for (const m of d.msgs) { const t = m.w != null ? m.w : m.u; if (t == null) continue; if (src.from == null || t < src.from) src.from = t; if (src.to == null || t > src.to) src.to = t; }
    }
    this.sources.push(src);
    this.findSuspects();
    return src;
  }
  // Повторный экспорт того же чата (пересекающиеся периоды): объединяем без повторов.
  // Telegram/VK — по id сообщения (надёжно). WhatsApp и прочие без id — по мультимножеству
  // (отправитель, минута, текст): берём максимум повторов из одного файла, а не сумму — одинаковые
  // сообщения внутри одного файла никогда не удаляются.
  mergeConv(d, src) {
    const ex = this.convs.get(d.key);
    if (!ex) { d.srcIds = [src.id]; this.convs.set(d.key, d); this.people.addConv(d); d.usernames = d.usernames || new Map(); return; }
    ex.srcIds.push(src.id);
    d.members.forEach((v, k) => addMember(ex, k, v));
    this.people.addConv(d);
    if (d.title && (!ex.title || ex.title === 'Без названия')) ex.title = d.title;
    if (d.usernames) d.usernames.forEach((v, k) => (ex.usernames || (ex.usernames = new Map())).set(k, v));
    let added = 0, dup = 0;
    if (d.msgs.some(m => m.oid != null)) {
      const have = new Set(ex.msgs.map(m => m.oid));
      for (const m of d.msgs) { if (m.oid != null && have.has(m.oid)) { dup++; continue; } ex.msgs.push(m); added++; }
    } else {
      const sig = m => `${m.sender}|${m.w != null ? m.w : m.u}|${m.svc ? 's' : ''}${m.media || ''}|${m.text}`;
      const cntEx = new Counter(); ex.msgs.forEach(m => cntEx.inc(sig(m)));
      const cntNew = new Counter();
      for (const m of d.msgs) { const k = sig(m); cntNew.inc(k); if (cntNew.g(k) <= cntEx.g(k)) { dup++; continue; } ex.msgs.push(m); added++; }
    }
    src.dupsRemoved += dup;
    src.warnings.push(`Переписка «${ex.title}» уже была загружена: добавлено ${fmt(added)} новых сообщений, ${fmt(dup)} повторов пропущено.`);
  }
  removeSource(id) {
    const src = this.sources.find(s => s.id === id); if (!src) return;
    this.sources = this.sources.filter(s => s !== src);
    for (const [k, c] of this.convs) {
      c.msgs = c.msgs.filter(m => m.src !== id);
      c.srcIds = c.srcIds.filter(x => x !== id);
      if (!c.msgs.length) this.convs.delete(k);
    }
    this.findSuspects();
  }
  toggleSource(id) { const s = this.sources.find(x => x.id === id); if (s) s.excluded = !s.excluded; }
  activeMsgs(c) { const ex = new Set(this.sources.filter(s => s.excluded).map(s => s.id)); return ex.size ? c.msgs.filter(m => !ex.has(m.src)) : c.msgs; }
  convList() { return [...this.convs.values()].filter(c => this.activeMsgs(c).length); }
  // Пересечения периодов между источниками
  overlaps() {
    const out = [], s = this.sources.filter(x => x.from != null && !x.excluded);
    for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) {
      const a = Math.max(s[i].from, s[j].from), b = Math.min(s[i].to, s[j].to);
      if (b > a) out.push({ a: s[i].id, b: s[j].id, from: a, to: b, sameConv: s[i].convKeys.some(k => s[j].convKeys.includes(k)) });
    }
    return out;
  }
  // Подозрения на дубли между РАЗНЫМИ платформами (например, одна и та же история в TG и WA):
  // тот же человек, тот же текст от 15 символов, разница во времени до 2 минут. Удаляются только с подтверждения.
  findSuspects() {
    const idx = new Map(), out = [];
    for (const c of this.convs.values()) for (const m of c.msgs) {
      if (m.svc || m.fwd || !m.text || m.text.length < 15) continue;
      const k = norm(m.text).replace(/\s+/g, ' ').trim();
      if (!idx.has(k)) idx.set(k, []);
      idx.get(k).push(m);
    }
    for (const list of idx.values()) {
      if (list.length < 2 || list.length > 6) continue;
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        if (a.plat === b.plat) continue;
        const ta = a.w != null ? a.w : a.u, tb = b.w != null ? b.w : b.u;
        if (Math.abs(ta - tb) > 2 * 60000 + 14 * HOUR) continue; // время «на часах» разных платформ может отличаться на пояс
        if (Math.abs(ta - tb) % HOUR > 2 * 60000 && HOUR - Math.abs(ta - tb) % HOUR > 2 * 60000) continue;
        out.push({ id: a.uid + ':' + b.uid, a, b });
      }
    }
    this.suspects = out.slice(0, 500);
  }
  confirmDup(id, yes) { const s = this.suspects.find(x => x.id === id); if (!s) return; if (yes) this.confirmedDups.add(s.b.uid); else this.confirmedDups.delete(s.b.uid); s.decided = yes ? 'removed' : 'kept'; }
  // Сводка по людям: в каких переписках и сколько пишут
  personStats() {
    const st = new Map();
    for (const c of this.convList()) for (const m of this.activeMsgs(c)) {
      const pid = this.people.pidOf(m.sender); if (!pid || m.svc) continue;
      let s = st.get(pid); if (!s) st.set(pid, s = { n: 0, convs: [], plats: new Set(), from: null, to: null });
      s.n++; if (!s.convs.includes(c.key)) s.convs.push(c.key); s.plats.add(c.plat);
      const t = m.w != null ? m.w : m.u; if (s.from == null || t < s.from) s.from = t; if (s.to == null || t > s.to) s.to = t;
    }
    return st;
  }
  // Отчёт о качестве данных
  quality() {
    const q = { msgs: 0, svc: 0, noTime: 0, unixOnly: 0, durUnknown: 0, fwdUnknown: 0, deleted: 0, removedDups: this.sources.reduce((a, s) => a + s.dupsRemoved, 0), suspects: this.suspects.length, confirmed: this.confirmedDups.size, unknownSender: 0 };
    for (const c of this.convList()) for (const m of this.activeMsgs(c)) {
      q.msgs++; if (m.svc) q.svc++; if (m.w == null && m.u == null) q.noTime++; if (m.w == null && m.u != null) q.unixOnly++;
      if (m.media === 'voice_message' && m.dur == null) q.durUnknown++; if (m.fwd == null && !m.svc) q.fwdUnknown++; if (m.del) q.deleted++; if (!m.sender && !m.svc) q.unknownSender++;
    }
    return q;
  }
}

// ── Режимы анализа ──
// single: одна переписка; unified: все личные переписки с одним человеком на всех платформах;
// group: групповой чат; universe: все выбранные переписки — без склейки в «общий чат».
const SCOPES = { single: 'Один чат', unified: 'Объединённая история с человеком', group: 'Групповой чат', universe: 'Вся социальная вселенная' };
const RELS = { love: 'Любовь', friendship: 'Дружба', family: 'Семья', squad: 'Компания', work: 'Работа', universal: 'Универсальный' };

function convOthers(S, c) {
  const me = S.people.me();
  const set = new Set();
  c.members.forEach((_, k) => { const pid = S.people.pidOf(k); if (pid && (!me || pid !== me.pid)) set.add(pid); });
  return [...set];
}
// Какие переписки — личные с человеком pid (на всех платформах)
function convsWith(S, pid) {
  return S.convList().filter(c => c.type !== 'group' && convOthers(S, c).length === 1 && convOthers(S, c)[0] === pid);
}

// Сообщения для analyze(): поля как у parseMessages. Время: если выбран пояс и известно абсолютное время — пересчитываем;
// иначе берём время «как на часах» из экспорта. Если есть только абсолютное время (Instagram) — пояс компьютера.
async function scopeMessages(S, scope, opt = {}, onProgress) {
  const dayStart = opt.dayStart || 0;
  const conv = tzConverter(opt.tz && opt.tz !== 'export' ? opt.tz : null);
  const local = tzConverter(localTZ());
  const convs = scope.convKeys.map(k => S.convs.get(k)).filter(Boolean);
  const msgs = [], names = {}, platOf = {};
  const uidOfOid = new Map();
  // устойчивый id сообщения (не меняется между загрузками) — для скрытых сообщений и сохранённых настроек
  const sidOf = (c, m) => m.oid != null ? hashStr(c.key + '#' + m.oid) : hashStr(c.key + '|' + m.sender + '|' + (m.w != null ? m.w : m.u) + '|' + m.text.slice(0, 60));
  for (const c of convs) for (const m of S.activeMsgs(c)) if (m.oid != null) uidOfOid.set(c.key + '#' + m.oid, sidOf(c, m));
  let seq = 0, offN = 0;
  let i = 0;
  const total = convs.reduce((a, c) => a + c.msgs.length, 0) || 1;
  for (const c of convs) {
    // личная переписка только с исключёнными людьми — убираем целиком, вместе с вашими сообщениями им
    if (c.type !== 'group') { const o = convOthers(S, c); if (o.length && o.every(pid => S.people.isOff(pid))) { const n = S.activeMsgs(c).length; offN += n; i += n; continue; } }
    for (const m of S.activeMsgs(c)) {
      if (++i % 5000 === 0 && onProgress) { onProgress(i / total); await tick(); }
      if (S.confirmedDups.has(m.uid)) continue;
      let t = null;
      if (m.u != null && conv) t = conv(Math.floor(m.u / 1000));
      if (t == null) t = m.w;
      if (t == null && m.u != null) t = local ? local(Math.floor(m.u / 1000)) : m.u;
      if (t == null) continue;
      const pid = S.people.pidOf(m.sender) || (m.svc ? '__svc' : 'unknown');
      if (S.people.isOff(pid)) { offN++; continue; }
      const p = S.people.get(pid);
      if (p) names[pid] = p.name;
      const text = m.text || '';
      const rawToks = m.svc ? [] : tokens(text.replace(URL_RE, ' '));
      msgs.push({
        id: sidOf(c, m), seq: seq++, uid: m.uid, t, day: Math.floor((t - dayStart * HOUR) / DAY), sid: pid, cv: c.key, plat: c.plat, text, rawToks, toks: rawToks.map(squeeze),
        service: !!m.svc, action: m.act === 'system' ? null : m.act, callDur: m.callDur || 0, discard: m.discard || null,
        fwd: !!m.fwd, media: m.media === 'unknown' ? 'file' : m.media, duration: m.dur || 0, durKnown: m.dur != null || !m.media,
        links: m.links || 0, sticker: m.sticker, edited: !!m.edited, del: !!m.del,
        reply: m.reply != null ? (uidOfOid.get(c.key + '#' + m.reply) || null) : null, react: m.react, ment: m.ment, sender: m.sender,
      });
      platOf[c.plat] = 1;
    }
  }
  msgs.sort((a, b) => a.t - b.t || a.seq - b.seq);
  const title = scope.title || (convs.length === 1 ? convs[0].title : '');
  return { msgs, names, group: scope.kind === 'group' || (scope.kind === 'single' && convs[0] && convs[0].type === 'group'), chatName: title, plats: Object.keys(platOf), convs, offMsgs: offN };
}

// Годы, по которым есть сообщения в наборе переписок (для выбора периода)
function scopeYears(S, keys) {
  const c = new Counter();
  for (const k of keys) { const cv = S.convs.get(k); if (!cv) continue; for (const m of S.activeMsgs(cv)) { if (m.svc) continue; const t = m.w != null ? m.w : m.u; if (t != null) c.inc(new Date(t).getUTCFullYear()); } }
  return [...c.keys()].sort((a, b) => b - a).map(y => [y, c.g(y)]);
}
