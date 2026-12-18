// ═══════════════════════════ Реестр участников ═══════════════════════════
// Один человек может быть «Аней» в Telegram, «Anna» в WhatsApp и «Анной Ивановой» во ВКонтакте.
// Каждая учётная запись (ключ «платформа:id») сначала — отдельный человек. Объединяет только пользователь:
// программа лишь предлагает кандидатов и объясняет почему. Внешние сервисы не используются.

const PERSON_CATS = { friend: 'Друг', close: 'Близкий человек', partner: 'Партнёр', family: 'Семья', colleague: 'Коллега', classmate: 'Одноклассник/однокурсник', other: 'Другое' };
const KIN = { mother: 'мама', father: 'папа', sister: 'сестра', brother: 'брат', grandma: 'бабушка', grandpa: 'дедушка', daughter: 'дочь', son: 'сын', aunt: 'тётя', uncle: 'дядя', cousin: 'двоюродный(ая)', spouse: 'супруг(а)', other: 'родственник' };

// транслитерация для сравнения «Anna» и «Анна»
const TRANSLIT = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya' };
const nameKey = s => norm(cleanName(s)).replace(/[^\p{L}\d ]/gu, '').split(' ').filter(Boolean).map(w => [...w].map(c => TRANSLIT[c] != null ? TRANSLIT[c] : c).join('').replace(/kh/g, 'h').replace(/y/g, 'i').replace(/w/g, 'v').replace(/(.)\1+/g, '$1')).join(' ');

class People {
  constructor() { this.persons = new Map(); this.idTo = new Map(); this.seq = 0; this.undoStack = []; this.dismissed = new Set(); }
  snapshot() { return JSON.stringify([[...this.persons.values()].map(p => ({ ...p, ids: [...p.ids], names: [...p.names], plats: [...p.plats] })), this.seq]); }
  restore(s) {
    const [list, seq] = JSON.parse(s); this.persons = new Map(); this.idTo = new Map(); this.seq = seq;
    for (const p of list) { p.ids = new Set(p.ids); p.names = new Set(p.names); p.plats = new Set(p.plats); this.persons.set(p.pid, p); p.ids.forEach(k => this.idTo.set(k, p.pid)); }
  }
  push(label) { this.undoStack.push([label, this.snapshot()]); if (this.undoStack.length > 50) this.undoStack.shift(); }
  undo() { const x = this.undoStack.pop(); if (x) this.restore(x[1]); return x ? x[0] : null; }
  // зарегистрировать учётные записи из переписки
  addConv(conv) {
    for (const [key, name] of conv.members) {
      if (this.idTo.has(key)) { const p = this.persons.get(this.idTo.get(key)); p.names.has(name) || (name && p.names.add(name)); p.plats.add(conv.plat); continue; }
      const pid = 'p' + (++this.seq);
      const p = { pid, name: name || key.split(':').slice(1).join(':'), ids: new Set([key]), names: new Set(name ? [name] : []), plats: new Set([conv.plat]), me: key === 'vk:@self', cat: null, kin: null };
      this.persons.set(pid, p); this.idTo.set(key, pid);
    }
  }
  pidOf(key) { return key ? this.idTo.get(key) || null : null; }
  get(pid) { return this.persons.get(pid); }
  list() { return [...this.persons.values()]; }
  me() { return this.list().find(p => p.me) || null; }
  setMe(pid) { this.push('выбор «это я»'); for (const p of this.persons.values()) { p.me = p.pid === pid; if (p.me) p.off = false; } }
  rename(pid, name) { const p = this.get(pid); if (p && name.trim()) { this.push('переименование'); p.name = name.trim().slice(0, 60); } }
  // «Не учитывать человека»: его сообщения не попадут в анализ (себя исключить нельзя)
  setOff(pids, off) { const l = (Array.isArray(pids) ? pids : [pids]).map(x => this.get(x)).filter(p => p && !p.me && !!p.off !== !!off); if (!l.length) return; this.push(off ? 'исключение людей' : 'возврат людей'); l.forEach(p => { p.off = !!off; }); }
  isOff(pid) { const p = this.get(pid); return !!(p && p.off && !p.me); }
  setCat(pid, cat, kin) { const p = this.get(pid); if (p) { this.push('категория'); p.cat = cat || null; p.kin = cat === 'family' ? (kin || null) : null; } }
  // объединить b в a
  merge(a, b) {
    if (a === b) return;
    const A = this.get(a), B = this.get(b); if (!A || !B) return;
    this.push(`объединение «${A.name}» и «${B.name}»`);
    B.ids.forEach(k => { A.ids.add(k); this.idTo.set(k, a); });
    B.names.forEach(n => A.names.add(n)); B.plats.forEach(x => A.plats.add(x));
    A.off = !!(A.off && B.off); A.me = A.me || B.me; A.cat = A.cat || B.cat; A.kin = A.kin || B.kin;
    this.persons.delete(b);
  }
  // отделить учётную запись в нового человека
  split(pid, key) {
    const A = this.get(pid); if (!A || A.ids.size < 2 || !A.ids.has(key)) return null;
    this.push(`разделение «${A.name}»`);
    A.ids.delete(key);
    const npid = 'p' + (++this.seq);
    const plat = key.split(':')[0];
    this.persons.set(npid, { pid: npid, name: key.split(':').slice(1).join(':'), ids: new Set([key]), names: new Set(), plats: new Set([plat]), me: false, cat: null, kin: null });
    this.idTo.set(key, npid);
    return npid;
  }
  // Кандидаты на объединение: совпадение имени (с учётом транслитерации) на РАЗНЫХ платформах,
  // общий первый токен имени. Это только подсказки — никогда не применяются сами.
  suggestions(stats) {
    const out = [], list = this.list();
    const keyed = list.map(p => ({ p, keys: [...p.names, p.name].map(nameKey).filter(Boolean) }));
    for (let i = 0; i < keyed.length; i++) for (let j = i + 1; j < keyed.length; j++) {
      const A = keyed[i], B = keyed[j];
      if ([...A.p.plats].some(x => B.p.plats.has(x)) && A.p.plats.size === 1 && B.p.plats.size === 1 && !(A.p.me && B.p.me)) continue; // в одной платформе разные id — разные люди
      const selfA = A.p.me || A.p.ids.has('vk:@self'), selfB = B.p.me || B.p.ids.has('vk:@self');
      if (selfA && selfB) { out.push({ a: A.p.pid, b: B.p.pid, why: 'это вы: владелец экспорта на обеих платформах', score: 3 }); continue; }
      let why = null, score = 0;
      if (A.keys.some(k => B.keys.includes(k))) { why = 'одинаковое имя на разных платформах'; score = 2; }
      else {
        const fa = new Set(A.keys.map(k => k.split(' ')[0])), fb = B.keys.map(k => k.split(' ')[0]);
        if (fb.some(x => x.length > 2 && fa.has(x))) { why = 'совпадает первое слово имени'; score = 1; }
      }
      if (!why) continue;
      const pair = [A.p.pid, B.p.pid].sort().join('|');
      if (this.dismissed.has(pair)) continue;
      if (stats) { const sa = stats.get(A.p.pid), sb = stats.get(B.p.pid); if (sa && sb && sa.convs.some(c => sb.convs.includes(c))) continue; } // оба пишут в одной переписке → разные люди
      out.push({ a: A.p.pid, b: B.p.pid, why, score });
    }
    return out.sort((x, y) => y.score - x.score).slice(0, 60);
  }
  dismiss(a, b) { this.dismissed.add([a, b].sort().join('|')); }
}
