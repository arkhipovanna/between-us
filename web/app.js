// Между нами — итоги года по переписке в Telegram.
// Всё считается в браузере: файл экспорта никуда не отправляется.
'use strict';

// ───────────────────────────── словари ─────────────────────────────
const MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const MON = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const MON_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const WEEKDAYS = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
const WEEKDAYS_FULL = ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье'];

const STOPWORDS = new Set(`
я ты он она оно мы вы они меня тебя его ее нас вас их мне тебе ему ей нам вам им мной тобой ею нами вами ими
мой моя мое мои моего моей моему моим моих моими твой твоя твое твои твоего твоей твоему твоим твоих твоими
свой своя свое свои своего своей своему своим своих наш наша наше наши нашего нашей нашему нашим наших
ваш ваша ваше ваши вашего вашей вашим ваших
этот эта это эти этого этой этому этим этих этом тот та то те того той тому тем тех том
такой такая такое такие таким так тут там здесь где когда как что чтобы чем кто кого кому ком чего чему
зачем почему потому поэтому который которая которое которые которого которой которых куда откуда сюда туда
и а но или да нет не ни же ли бы уже еще все всего всех всем весь вся всю всё всегда очень тоже также только
даже вот ну в во на с со к ко по о об обо от до из за для без у при про под над перед через между после около
был была было были быть буду будет будем будешь будете будут есть сейчас потом тогда теперь
можно надо нужно нужен нужна хочу хочешь хочет хотела хотел могу может можешь могла мог
сам сама сами само себя себе собой какой какая какие какое каким какую каждый если раз два
ага угу ок окей ой ой-ой ну-ну да-да ли либо нибудь то-то вроде более менее много мало чуть
где-то кто-то что-то как-то какой-то какая-то какие-то когда-то чем-то чего-то
сегодня завтра вчера еще ещё уж ведь разве лишь хоть пусть пока сразу снова опять тоже
the a an and or but i you he she it we they me my your yours to of in on at for with is are was were be been
this that these those not no yes ok so just do does did don't im i'm it's its have has had will would can
`.split(/\s+/).filter(Boolean));

const FILLERS = [
  'ну', 'типа', 'типо', 'короче', 'кароче', 'короч', 'как бы', 'какбы', 'вообще', 'ваще', 'в общем', 'вообщем',
  'блин', 'просто', 'вот', 'значит', 'собственно', 'это самое', 'так сказать', 'реально', 'прям', 'прямо',
  'кстати', 'походу', 'чисто', 'в принципе', 'впринципе', 'капец', 'жесть', 'ладно', 'лан', 'норм', 'мб',
  'на самом деле', 'по сути', 'буквально', 'слушай', 'понимаешь', 'как его', 'короче говоря', 'по факту',
  'в целом', 'кароч', 'получается', 'так-то', 'такое', 'конкретно', 'щас',
];

const L = '[а-яёa-z]';  // буква (слова уже в нижнем регистре)
const CUTE_WORDS = {
  'котик': `кот(ик|ичек|ичка|ен(ок|очек)|я|ёнок|ька|ейка)${L}*|кошеч${L}*|кис(а|онька|уля|ка|ик|онок)${L}*|киса|кисуль${L}*`,
  'зайка': `зай(ка|чик|чонок|ч|ка|ушка|ец|ченок|ки)${L}*|зая|заюш${L}*|заинь${L}*`,
  'солнышко': `солны${L}+|солнц${L}*`,
  'малыш': `малыш${L}*|малышк${L}*`,
  'любимый': `любим(ый|ая|ое|ка|ки|ую|ого|ой|ому|ым|чик|ушка|еньк)${L}*|любимк${L}*`,
  'родной': `родн(ой|ая|ую|ого|ульк|енький|енькая|уля|уль)${L}*`,
  'милый': `мил(ый|ая|ашка|аш|ую|ого|енький|енькая|ота|ахи|ах|оты)${L}*|милашк${L}*`,
  'пупсик': `пупс${L}*|пусик${L}*|пусь${L}*|пуся`,
  'рыбка': `рыбк${L}*|рыбонь${L}*`,
  'сладкий': `сладк(ий|ая|ое|ую|ого)${L}*|сладень${L}*|сладус${L}*`,
  'лапочка': `лап(очк|ул|уль|усик|онька|ушк)${L}*|лапа`,
  'красотка': `красотк${L}*|красавиц${L}*|красавчик${L}*|красоточк${L}*`,
  'принцесса': `принцесс${L}*|принцесск${L}*|королев(а|ишна)${L}*`,
  'медвежонок': `медвеж${L}*|мишк${L}*|мишутк${L}*`,
  'булочка': `булоч${L}*|пирожоч${L}*|пирожок${L}*|печеньк${L}*|пончик${L}*|плюшк${L}*|бусин${L}*|бусинк${L}*`,
  'сокровище': `сокровищ${L}*|счастье|счастьице|чудо|чудик|чудес${L}*`,
  'детка': `детк${L}*|baby|babe|бейб${L}*|бэйби`,
  'мур': `мур+|мурр${L}*|мяу${L}*`,
  'honey': `honey|sweetie|cutie|darling|sweetheart|love`,
};
const CUTE_RE = Object.entries(CUTE_WORDS).map(([k, v]) => [k, new RegExp(`^(?:${v})$`, 'u')]);

const LOVE_RE = /(?<![а-яёa-z])(люблю|обожаю тебя|влюблен[а-яёa-z]*|влюблена|love you|love u|ily|ilu|лав ю|лавлю)(?![а-яёa-z])/giu;
const LOVE_WORD_RE = /(?<![а-яё])люблю(?![а-яё])/giu;
const HEARTS = new Set([...'❤💕💖💗💓💞💘💝💙💜🧡💛💚🤍🖤🤎♥💌💟😍🥰😘😻💋']);
const LAUGH_EMOJI = new Set([...'😂🤣😹😆😅']);
const LAUGH_TOKEN_RE = new RegExp('^(?:(?=[ах]*ах)(?=[ах]*ха)[ах]{4,}|(?:х[еэ]){2,}х?|(?:х[иы]){2,}х?|(?:ha|ah){2,}h?|' +
  `(?:he){2,}|лол|lol|lmao|ору|ржу|ржака|ржунимагу|хд|xd|кек|пхах${L}*|пхпх${L}*|бгг${L}*|гыгы${L}*)$`, 'u');
const URL_RE = /https?:\/\/\S+|www\.\S+/giu;
const WORD_RE = /[a-zа-яё]+(?:[-'][a-zа-яё]+)*/giu;
const SMILE_BRACKET_RE = /(?<![(:;=8xх])\)+|[:;=]-?\)+|\(:/gu;
const SAD_BRACKET_RE = /(?<![):;=8])\({2,}|[:;=]-?\(+/gu;
const EMOJI_RE = /\p{Regional_Indicator}{2}|\p{Extended_Pictographic}[\u{FE0F}\u{1F3FB}-\u{1F3FF}]?(?:\u200D\p{Extended_Pictographic}\u{FE0F}?)*/gu;
const NOT_EMOJI = new Set(['©', '®', '™', '‼', '⁉', 'ℹ', '↔', '↕', '〰', '〽']);

const RITUALS = {
  'доброе утро': `доброе утро|добрым утром|доброго утра|доброутро|утречк${L}*|good morning`,
  'спокойной ночи': `спокойной ночи|споки|споке|сладких снов|спокинок${L}*|добрых снов|good night|gn`,
  'скучаю': `скучаю|скучал|скучала|соскучил${L}*|скучаешь|miss you`,
  'спасибо': `спасибо|спасиб${L}*|спс|благодар${L}*|пасиб${L}*|thanks?|thx`,
  'прости': `прости|простите|извини${L}*|извени${L}*|сорри|сори|sorry|виноват${L}*`,
  'целую': `целую|цьом${L}*|чмок${L}*|поцелу${L}*|целовать|kiss${L}*|чмоки`,
  'обнимаю': `обнимаю|обнимашк${L}*|обнима${L}*|обнять|обниму|hug${L}*`,
};
const RITUALS_RE = Object.entries(RITUALS).map(([k, v]) => [k, new RegExp(`(?<![а-яёa-z])(?:${v})(?![а-яёa-z])`, 'giu')]);

const ERROR_WORDS = new Set(`
извени извените извеняюсь вообщем вобщем вобще незнаю неочень чтоли тоесть всмысле вкурсе какбы типо зделать зделал
зделала зделаю сдесь ложу ложить ложи ихний ихние ихнего ихней координально будующий будующее агенство
расчитывать пожалуста пожалуйсто пожайлуста щастье щастлив щастлива чуствую чуство чувствывать чуствовать
здраствуй здраствуйте учавствовать впринципе вобщемто вощем ваабще вапще чесно чесное
жизненый оплочу ихнюю обезательно обязятельно обязательна врятли вродебы тожы тожэ превет привед
седня севодня скока сколко скоко щитаю счетаю шоб што штоб ниразу
`.split(/\s+/).filter(Boolean));
const SLANG_WORDS = new Set(`
щас ща щя чо че чет чето ваще воще тока токо канеш канешн кароче кароч норм спс пж пжлст плиз мб оч хз пасиб пасиба
прив збс лан ладн нзч нз оке окей ок кек лол рил чел пон спок споки инфа сорян сори пасибки
`.split(/\s+/).filter(Boolean));
const NO_SOFT_SIGN_RE = /^[а-я]{2,}(еш|иш)$/u;
const NO_SOFT_SIGN_OK = new Set(['малыш', 'финиш', 'фетиш', 'кеш', 'леш', 'шиш', 'кишмиш', 'миш', 'гриш', 'тиш', 'ниш', 'кулиш']);
const NO_HYPHEN_RE = /(?<![а-яё])(кто|что|как|где|когда|какой|какая|какие|какое|какую|чей|почему|зачем|куда|откуда|сколько|чего|кого) (то|нибудь|либо)(?![а-яё])/gu;
const COMMA_CONJ_RE = /(?<=[а-яёa-z0-9)])(,?) (чтобы|потому что|который|которая|которое|которые|которого|которой|которых|если|но|когда|хотя|поэтому)(?![а-яё])/gu;
const WE = new Set(['мы', 'нас', 'нам', 'нами', 'наш', 'наша', 'наше', 'наши', 'нашим', 'наших', 'нашей', 'нашего']);
const I = new Set(['я', 'меня', 'мне', 'мной', 'мой', 'моя', 'мое', 'мои']);

// ───────────────────────────── утилиты ─────────────────────────────
class Counter extends Map {
  inc(k, n = 1) { this.set(k, (this.get(k) || 0) + n); }
  g(k) { return this.get(k) || 0; }
  most(n) { const a = [...this.entries()].sort((x, y) => y[1] - x[1]); return n == null ? a : a.slice(0, n); }
  total() { let s = 0; for (const v of this.values()) s += v; return s; }
}
const zeros = () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : 0) });
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const count = (s, re) => { re.lastIndex = 0; const m = s.match(re); return m ? m.length : 0; };
const DAY = 86400000;

function plural(n, f) {
  n = Math.abs(Math.trunc(n));
  if (n % 10 === 1 && n % 100 !== 11) return f[0];
  if (n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14)) return f[1];
  return f[2];
}
const DAYS = ['день', 'дня', 'дней'], MSGS = ['сообщение', 'сообщения', 'сообщений'];
function fmt(n) {
  if (!Number.isInteger(n)) {
    if (n >= 100) return Math.round(n).toLocaleString('ru-RU').replace(/\s/g, '\u202f');
    return n.toFixed(1).replace('.', ',');
  }
  return n.toLocaleString('ru-RU').replace(/\s/g, '\u202f');
}
const f1 = v => v.toFixed(1).replace('.', ','), f2 = v => v.toFixed(2).replace('.', ','), pct = v => `${Math.round(v)}%`;
function fmtDur(sec) {
  sec = Math.round(sec);
  if (sec < 60) return `${sec} сек`;
  let m = Math.floor(sec / 60); const s = sec % 60;
  if (m < 60) return `${m} мин` + (s && m < 10 ? ` ${s} сек` : '');
  let h = Math.floor(m / 60); m %= 60;
  if (h < 48) return `${h} ч` + (m ? ` ${m} мин` : '');
  const d = Math.floor(h / 24); h %= 24;
  return `${d} ${plural(d, DAYS)}` + (h ? ` ${h} ч` : '');
}
// дни храним как число дней от 1970-01-01, время — как миллисекунды «по часам экспорта» (в UTC-полях)
const dD = d => new Date(d * DAY);
const dYear = d => dD(d).getUTCFullYear(), dMonth = d => dD(d).getUTCMonth(), dDate = d => dD(d).getUTCDate();
const dWeekday = d => (dD(d).getUTCDay() + 6) % 7;
const dayOf = (y, m, dd) => Math.floor(Date.UTC(y, m, dd) / DAY);
const fdate = (d, year) => `${dDate(d)} ${MON_GEN[dMonth(d)]}` + (year ? ` ${dYear(d)}` : '');
const pad = n => String(n).padStart(2, '0');
const hm = t => { const x = new Date(t); return `${pad(x.getUTCHours())}:${pad(x.getUTCMinutes())}`; };
const dm = t => { const x = new Date(t); return `${pad(x.getUTCDate())}.${pad(x.getUTCMonth() + 1)}`; };
const isoDay = d => dD(d).toISOString().slice(0, 10);
const norm = s => s.toLowerCase().replace(/ё/g, 'е');
const tokens = text => (text.match(WORD_RE) || []).map(norm);
const median = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
const snippet = (s, n = 160) => { s = s.split(/\s+/).join(' ').trim(); return s.length <= n ? s : s.slice(0, n - 1).trimEnd() + '…'; };
const isUpper = c => c !== c.toLowerCase() && c === c.toUpperCase();
const LETTER = /\p{L}/u;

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
const emojis = text => (text.match(EMOJI_RE) || []).map(e => e.replace(/\uFE0F/g, '')).filter(e => !NOT_EMOJI.has(e));
const first = s => [...s][0];
function parseDT(s) {
  const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)/.exec(s || '');
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : null;
}

// ───────────────────────────── чтение экспорта ─────────────────────────────
function listChats(data) {
  if (Array.isArray(data.messages)) return [data];
  const list = (data.chats && data.chats.list) || [];
  return list.filter(c => Array.isArray(c.messages) && c.messages.length)
    .sort((a, b) => (b.type === 'personal_chat') - (a.type === 'personal_chat') || b.messages.length - a.messages.length);
}

function parseMessages(chat, dayStart) {
  const msgs = [], names = {};
  for (const m of chat.messages || []) {
    const t = parseDT(m.date);
    if (t == null) continue;
    const service = m.type !== 'message';
    const sid = String(m.from_id || m.actor_id || m.from || m.actor || 'unknown');
    const nm = service ? m.actor : m.from;
    if (nm) names[sid] = nm;
    const text = flatText(m.text);
    let media = m.media_type || null;
    if (m.photo) media = 'photo';
    else if (!media && m.file) media = 'file';
    else if (!media && m.location_information) media = 'location';
    else if (!media && m.poll) media = 'poll';
    else if (!media && m.contact_information) media = 'contact';
    msgs.push({
      id: m.id || 0, t, day: Math.floor((t - dayStart * 3600000) / DAY), sid, text,
      toks: tokens(text.replace(URL_RE, ' ')), service, action: m.action, raw: m,
      fwd: !!(m.forwarded_from || m.forwarded_from_id || m.saved_from), media,
      duration: m.duration_seconds || 0, links: countLinks(m), sticker: m.sticker_emoji || null,
      edited: !!m.edited, reply: m.reply_to_message_id != null,
    });
  }
  msgs.sort((a, b) => a.t - b.t || a.id - b.id);
  return { msgs, names };
}

// ───────────────────────────── анализ ─────────────────────────────
function analyze(msgs, names, opt) {
  const realAll = msgs.filter(m => !m.service);
  if (!realAll.length) throw new Error('В чате нет сообщений.');
  let start, end;
  if (opt.period === 'all') { start = realAll[0].day; end = realAll[realAll.length - 1].day; }
  else { const y = +opt.period; start = dayOf(y, 0, 1); end = dayOf(y, 11, 31); }
  start = Math.max(start, realAll[0].day); end = Math.min(end, realAll[realAll.length - 1].day);
  if (start > end) throw new Error('В выбранном периоде нет сообщений.');

  const inrange = msgs.filter(m => m.day >= start && m.day <= end);
  const service = inrange.filter(m => m.service);
  const allreal = inrange.filter(m => !m.service);
  const fwd = allreal.filter(m => m.fwd);
  const real = allreal.filter(m => !m.fwd);
  if (!real.length) throw new Error('В периоде только репосты и служебные сообщения.');

  const cnt = new Counter(); real.forEach(m => cnt.inc(m.sid));
  let people = cnt.most().map(x => x[0]);
  if (opt.me && people.includes(opt.me)) people = [opt.me, ...people.filter(s => s !== opt.me)];
  people = people.slice(0, 6);
  const pset = new Set(people);
  people.forEach(s => { if (!names[s]) names[s] = s; });

  const ignore = new Set(opt.ignore.map(norm));
  const fillers = (opt.fillers && opt.fillers.length ? opt.fillers : FILLERS).map(norm);
  const fillerSingle = new Set(fillers.filter(f => !f.includes(' ')));
  const fillerRes = fillers.map(f => [f, new RegExp(`(?<![а-яёa-z-])${f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![а-яёa-z-])`, 'gu')]);
  const stop = new Set([...(opt.keepStopwords ? [] : STOPWORDS), ...fillerSingle, ...ignore]);

  const per = f => Object.fromEntries(people.map(s => [s, f()]));
  const pp = per(zeros), wordsBy = per(() => new Counter()), allWordsBy = per(() => new Counter()),
    cuteBy = per(() => new Counter()), fillerBy = per(() => new Counter()), emojiBy = per(() => new Counter()),
    stickerBy = per(() => new Counter()), ritualBy = per(() => new Counter()), repeatMsgs = per(() => new Counter()),
    hours = per(() => Array(24).fill(0)), weekday = per(() => Array(7).fill(0)), grammar = per(zeros);
  const phrases = new Counter(), phraseBy = {}, questionMsgs = new Counter(), loveDays = new Counter(), firstLove = {};
  const heat = Array.from({ length: 7 }, () => Array(24).fill(0)), months = new Map();
  let longestLaugh = ['', null, null], longestMsg = null;

  for (const m of fwd) if (pset.has(m.sid)) pp[m.sid].fwd += 1;

  for (const m of real) {
    const sid = m.sid; if (!pset.has(sid)) continue;
    const P = pp[sid];
    P.msgs += 1; P.chars += [...m.text].length; P.words += m.toks.length;
    if (m.edited) P.edited += 1;
    if (m.reply) P.replies += 1;
    if (m.links) P.links += m.links;
    if (m.media) {
      P['media_' + m.media] += 1;
      if (['voice_message', 'video_message', 'audio_file', 'video_file'].includes(m.media)) P['dur_' + m.media] += m.duration;
    }
    if (m.sticker) stickerBy[sid].inc(m.sticker);
    const h = new Date(m.t).getUTCHours();
    hours[sid][h] += 1; heat[(new Date(m.t).getUTCDay() + 6) % 7][h] += 1; weekday[sid][dWeekday(m.day)] += 1;
    const mk = dYear(m.day) * 12 + dMonth(m.day);
    if (!months.has(mk)) months.set(mk, new Counter());
    months.get(mk).inc(sid);
    if (h < 5) P.night += 1;
    const text = m.text;
    if (!text.trim()) continue;
    P.text_msgs += 1;
    const low = norm(text), toks = m.toks;

    const lv = count(low, LOVE_RE);
    if (lv) {
      P.love_msgs += 1; P.love_words += count(low, LOVE_WORD_RE) || lv;
      loveDays.inc(m.day); if (!(sid in firstLove)) firstLove[sid] = m.t;
    }
    const em = emojis(text);
    em.forEach(e => emojiBy[sid].inc(e));
    P.emoji += em.length;
    P.hearts += em.filter(e => HEARTS.has(first(e))).length;
    const laughEm = em.filter(e => LAUGH_EMOJI.has(first(e))).length;
    const lt = toks.filter(t => LAUGH_TOKEN_RE.test(t));
    if (lt.length || laughEm) {
      P.laugh_msgs += 1; P.laugh_tokens += lt.length + laughEm;
      for (const t of lt) if (t.length > longestLaugh[0].length) longestLaugh = [t, sid, m.t];
    }
    P.smiles += count(text, SMILE_BRACKET_RE); P.sad += count(text, SAD_BRACKET_RE);
    if (text.includes('?')) {
      P.questions += 1;
      if (toks.length >= 1 && toks.length <= 6) questionMsgs.inc(toks.join(' ') + '?');
    }
    if (text.includes('!')) P.exclaim += 1;
    const letters = [...text].filter(c => LETTER.test(c));
    if (letters.length >= 5 && letters.every(isUpper)) P.caps += 1;
    for (const [k, rx] of RITUALS_RE) { const n = count(low, rx); if (n) ritualBy[sid].inc(k, n); }
    P.we += toks.filter(t => WE.has(t)).length; P.i += toks.filter(t => I.has(t)).length;
    const joined = ' ' + toks.join(' ') + ' ';
    for (const [f, rx] of fillerRes) { const n = count(joined, rx); if (n) { fillerBy[sid].inc(f, n); P.fillers += n; } }
    const clean = toks.filter(t => !LAUGH_TOKEN_RE.test(t));
    for (const t of clean) {
      allWordsBy[sid].inc(t);
      for (const [label, rx] of CUTE_RE) if (rx.test(t)) { cuteBy[sid].inc(label); P.cute += 1; break; }
      if (t.length > 1 && !stop.has(t) && !/^\d+$/.test(t)) wordsBy[sid].inc(t);
    }
    for (const n of [2, 3]) {
      for (let i = 0; i + n <= clean.length; i++) {
        const g = clean.slice(i, i + n);
        if (g.some(w => ignore.has(w))) continue;
        if (!g.some(w => !stop.has(w) && w.length > 1)) continue;
        if (n === 2 && stop.has(g[0]) && stop.has(g[1])) continue;
        const key = g.join(' ');
        phrases.inc(key); (phraseBy[key] = phraseBy[key] || new Counter()).inc(sid);
      }
    }
    if (clean.length >= 2 && clean.length <= 7) repeatMsgs[sid].inc(clean.join(' '));
    if (!longestMsg || toks.length > longestMsg[0]) longestMsg = [toks.length, sid, m.t, text];
    const G = grammar[sid];
    G.words += toks.length;
    G.errors += toks.filter(t => ERROR_WORDS.has(t) || (NO_SOFT_SIGN_RE.test(t) && !NO_SOFT_SIGN_OK.has(t))).length;
    G.errors += count(low, NO_HYPHEN_RE);
    G.slang += toks.filter(t => SLANG_WORDS.has(t)).length;
    if (toks.length >= 3) {
      const fl = [...text.trim()].find(c => LETTER.test(c));
      if (fl) { G.cap_total += 1; G.cap_ok += isUpper(fl) ? 1 : 0; }
    }
    for (const mm of text.toLowerCase().matchAll(COMMA_CONJ_RE)) { G.comma_total += 1; G.comma_ok += mm[1] ? 1 : 0; }
    if (/ё/i.test(text)) G.yo += 1;
  }

  // по дням
  const byDay = new Map();
  for (let d = start; d <= end; d++) byDay.set(d, { cnt: new Counter(), words: new Counter(), first: null, firstT: null });
  for (const m of real) {
    if (!pset.has(m.sid)) continue;
    const D = byDay.get(m.day);
    D.cnt.inc(m.sid); D.words.inc(m.sid, m.toks.length);
    if (D.first == null) { D.first = m.sid; D.firstT = m.t; }
  }
  for (const D of byDay.values()) {
    const src = opt.dailyMetric === 'words' ? D.words : D.cnt;
    if (!src.size) { D.winner = null; continue; }
    const top = src.most();
    D.winner = top.length > 1 && top[0][1] === top[1][1] ? 'tie' : top[0][0];
  }
  const firstCnt = new Counter(), winCnt = new Counter(), silent = [];
  for (const [d, D] of byDay) { if (D.first) firstCnt.inc(D.first); else silent.push(d); if (D.winner) winCnt.inc(D.winner); }

  let bestStreak = 0, cur = 0, curStart = null, bestRange = null;
  for (const [d, D] of byDay) {
    if (D.first) { cur += 1; if (cur === 1) curStart = d; if (cur > bestStreak) { bestStreak = cur; bestRange = [curStart, d]; } }
    else cur = 0;
  }
  let longestGap = [0, null, null];
  for (let i = 1; i < real.length; i++) { const g = real[i].t - real[i - 1].t; if (g > longestGap[0]) longestGap = [g, real[i - 1].t, real[i].t]; }

  // ответы, разговоры, «пачки»
  const replyTimes = per(() => []), turnLen = per(() => []), convStart = new Counter(), convs = [];
  const gapLimit = opt.gapMinutes * 60000;
  const seq = real.filter(m => pset.has(m.sid));
  let cstart = null, runSid = null, runN = 0;
  seq.forEach((m, i) => {
    const prev = i ? seq[i - 1] : null;
    if (!prev || m.t - prev.t > gapLimit) {
      if (cstart) convs.push([cstart[0], prev.t, cstart[1], i - cstart[2]]);
      cstart = [m.t, m.sid, i]; convStart.inc(m.sid);
    }
    if (prev && prev.sid !== m.sid && m.t - prev.t <= 6 * 3600000) replyTimes[m.sid].push((m.t - prev.t) / 1000);
    if (m.sid !== runSid) { if (runSid != null) turnLen[runSid].push(runN); runSid = m.sid; runN = 0; }
    runN += 1;
  });
  if (runSid != null) turnLen[runSid].push(runN);
  if (cstart && seq.length) convs.push([cstart[0], seq[seq.length - 1].t, cstart[1], seq.length - cstart[2]]);
  const biggestConv = convs.reduce((a, c) => (!a || c[3] > a[3] ? c : a), null);

  const calls = { count: 0, dur: 0, missed: 0 };
  for (const m of service) {
    if (m.action === 'phone_call' || m.action === 'group_call') {
      calls.count += 1; calls.dur += m.raw.duration_seconds || 0;
      if (['missed', 'busy', 'hangup'].includes(m.raw.discard_reason) && !m.raw.duration_seconds) calls.missed += 1;
    }
  }

  for (const s of people) {
    const G = grammar[s], P = pp[s], w = Math.max(G.words, 1);
    G.err_rate = G.errors / w * 100; G.slang_rate = G.slang / w * 100;
    const e1 = Math.max(0, 1 - G.err_rate / 3), e2 = Math.max(0, 1 - G.slang_rate / 8);
    G.cap = G.cap_total ? G.cap_ok / G.cap_total : 0.5;
    G.comma = G.comma_total ? G.comma_ok / G.comma_total : 0.5;
    G.score = Math.round(100 * (0.4 * e1 + 0.15 * e2 + 0.2 * G.cap + 0.25 * G.comma));
    const R = ritualBy[s];
    P.cute_score = (P.cute * 2 + P.love_words * 3 + P.hearts * 2 + P.smiles * 0.5 + R.g('целую') * 2 + R.g('обнимаю') * 2 + R.g('скучаю') * 2) / Math.max(P.msgs, 1) * 100;
  }

  const common = new Counter();
  if (people.length >= 2) {
    for (const [w] of wordsBy[people[0]]) if (people.every(s => wordsBy[s].has(w))) common.set(w, Math.min(...people.map(s => wordsBy[s].g(w))));
  }
  const totalWords = new Counter();
  people.forEach(s => wordsBy[s].forEach((c, w) => totalWords.inc(w, c)));
  const signature = per(() => []);
  for (const s of people) {
    for (const [w, c] of wordsBy[s].most(3000)) {
      if (c >= 5 && c / totalWords.g(w) >= 0.8 && w.length > 2) signature[s].push([w, c]);
      if (signature[s].length >= 8) break;
    }
  }
  let topPh = [];
  for (const [ph, c] of phrases.most(400)) {
    if (c < 3) break;
    if (topPh.some(([big]) => big !== ph && big.includes(ph) && phrases.g(big) >= c * 0.8)) continue;
    topPh = topPh.filter(([b, bc]) => !(ph.includes(b) && c >= bc * 0.8));
    topPh.push([ph, c]);
    if (topPh.length >= opt.top) break;
  }

  return {
    start, end, people, names, pp, wordsBy, allWordsBy, cuteBy, fillerBy, emojiBy, stickerBy, ritualBy,
    phrases: topPh, phraseBy, repeatMsgs, questionMsgs, hours, heat, months, weekday, loveDays, firstLove,
    longestLaugh, longestMsg, grammar, byDay, firstCnt, winCnt, silent, bestStreak: [bestStreak, bestRange],
    longestGap, replyTimes, convStart, convs, biggestConv, turnLen, calls, common, signature,
    total: real.length, totalFwd: fwd.length, firstMsg: real[0], daysTotal: byDay.size,
  };
}

// ───────────────────────────── дашборд ─────────────────────────────
const QUOTE_SVG = '<svg class="q" viewBox="0 0 46 34" aria-hidden="true"><path d="M10 0a10 10 0 0 1 10 10c0 10-6 19-15 24l-2-4c4-3 7-7 7-10A10 10 0 0 1 10 0zm24 0a10 10 0 0 1 10 10c0 10-6 19-15 24l-2-4c4-3 7-7 7-10a10 10 0 0 1 0-20z" fill="currentColor"/></svg>';

function renderDashboard(S, opt) {
  const people = S.people, P = S.pp;
  const nm = s => S.names[s] || s;
  const color = Object.fromEntries(people.map((s, i) => [s, `var(--c${Math.min(i, 5)})`]));
  const sw = s => `<span class="sw" style="--c:${color[s]}"></span>`;
  const two = people.length > 1;
  const yS = dYear(S.start), yE = dYear(S.end);
  const yearLbl = yS === yE ? String(yS) : `${yS}–${yE}`;
  const title = opt.title || people.slice(0, 3).map(s => nm(s).toLowerCase()).join(' + ');
  const cards = [];
  const card = (body, wide = false) => cards.push([body, wide]);
  const sum = f => people.reduce((a, s) => a + f(s), 0);
  const maxBy = f => people.reduce((a, s) => (f(s) > f(a) ? s : a), people[0]);

  const big = (num, unit = '', small = false) => {
    const n = String(num).replace(/\u202f/g, ' ').length;
    const size = Math.min(small ? 17 : 25, (unit ? 58 : 92) / Math.max(n * 0.6, 1));
    return `<div class="big"><span class="num" style="font-size:${size.toFixed(1)}cqi">${num}</span>${unit ? `<span class="unit">${unit}</span>` : ''}</div>`;
  };
  const legend = items => '<ul class="legend">' + items.map(([cls, style, text]) => `<li><span class="sw ${cls}" style="${style}"></span>${text}</li>`).join('') + '</ul>';
  const legendP = f => legend(people.map(s => ['', `--c:${color[s]}`, f(s)]));
  const splitBar = vals => {
    const tot = people.reduce((a, s) => a + (vals[s] || 0), 0) || 1;
    return '<div class="split">' + people.filter(s => vals[s]).map(s =>
      `<span style="--c:${color[s]};flex:${vals[s]}" data-tip="${esc(nm(s))}: ${fmt(vals[s])} · ${Math.round(vals[s] / tot * 100)}%"></span>`).join('') + '</div>';
  };
  const vsTable = rows => {
    const ths = people.map(s => `<th class="p">${sw(s)} ${esc(nm(s))}</th>`).join('');
    const body = rows.map(([label, vals, f, hi]) => {
      const vs = people.map(s => vals[s]).filter(v => v != null);
      const mx = Math.max(0, ...vs) || 1;
      let best = null;
      if (hi != null && vs.length) {
        const target = hi ? Math.max(...vs) : Math.min(...vs);
        const winners = people.filter(s => vals[s] === target);
        if (winners.length === 1) best = winners[0];
      }
      const tds = people.map(s => {
        const v = vals[s];
        if (v == null) return '<td class="v">—</td>';
        const w = Math.max(2, v / mx * 100);
        return `<td class="v${s === best ? ' w' : ''}">${f(v)}<span class="mb" style="--c:${color[s]};width:${w.toFixed(0)}%"></span></td>`;
      }).join('');
      return `<tr><td>${label}</td>${tds}</tr>`;
    }).join('');
    return `<table class="vs"><thead><tr><th></th>${ths}</tr></thead><tbody>${body}</tbody></table>`;
  };
  const by = (f, vf = fmt) => Object.fromEntries(people.map(s => [s, vf === null ? f(s) : f(s)]));
  const wordList = (items, perPerson, n = 10) => {
    items = items.slice(0, n);
    if (!items.length) return '<p class="note">пусто</p>';
    const mx = Math.max(...items.map(x => x[1])) || 1;
    return '<ol class="wl">' + items.map(([w, c]) => {
      let bar, tip;
      if (perPerson) {
        const pc = perPerson[w] || new Counter();
        bar = people.filter(s => pc.g(s)).map(s => `<i style="--c:${color[s]};width:${(pc.g(s) / mx * 100).toFixed(1)}%"></i>`).join('');
        tip = people.map(s => `${nm(s)}: ${fmt(pc.g(s))}`).join('\n');
      } else { bar = `<i style="--c:var(--ink2);width:${(c / mx * 100).toFixed(1)}%"></i>`; tip = `${w}: ${fmt(c)}`; }
      return `<li data-tip="${esc(w)}\n${esc(tip)}"><span class="w">${esc(w)}</span><span class="c">${fmt(c)}</span><span class="mb">${bar}</span></li>`;
    }).join('') + '</ol>';
  };
  const personLists = (counters, n = 8) => {
    const mx = Math.max(1, ...people.map(s => (counters[s].most(1)[0] || [0, 0])[1]));
    return '<div class="cols">' + people.map(s => {
      const lis = counters[s].most(n).map(([w, c]) => `<li data-tip="${esc(nm(s))} · ${esc(w)}: ${fmt(c)}"><span class="w">${esc(w)}</span><span class="c">${fmt(c)}</span><span class="mb"><i style="--c:${color[s]};width:${(c / mx * 100).toFixed(1)}%"></i></span></li>`).join('');
      return `<div><p class="ph">${sw(s)}${esc(nm(s))}</p>${lis ? `<ol class="wl">${lis}</ol>` : '<p class="note">ни разу</p>'}</div>`;
    }).join('') + '</div>';
  };
  const dayTip = d => {
    const D = S.byDay.get(d);
    const lines = [`${fdate(d, true)}, ${WEEKDAYS_FULL[dWeekday(d)]}`];
    if (!D.first) { lines.push('тишина'); return lines.join('\n'); }
    lines.push(`первым: ${nm(D.first)} в ${hm(D.firstT)}`);
    people.forEach(s => lines.push(`${nm(s)}: ${D.cnt.g(s)} сообщ. · ${D.words.g(s)} слов`));
    return lines.join('\n');
  };
  const dayGrid = colorOf => {
    const multi = yS !== yE; let rows = '';
    let y = yS, m = dMonth(S.start);
    while (y * 12 + m <= yE * 12 + dMonth(S.end)) {
      let cells = '';
      for (let dd = 1; dd <= 31; dd++) {
        const d = dayOf(y, m, dd);
        if (dMonth(d) !== m) break;
        if (d < S.start || d > S.end) { cells += '<i class="dot x"></i>'; continue; }
        const [cls, style] = colorOf(d);
        cells += `<i class="dot ${cls}" style="${style}" data-tip="${esc(dayTip(d))}"></i>`;
      }
      rows += `<span class="ml">${MON[m]}${multi ? ' ' + String(y).slice(2) : ''}</span><div class="dots">${cells}</div>`;
      if (++m > 11) { m = 0; y++; }
    }
    return `<div class="dg">${rows}</div>`;
  };
  const tile = (n, label, sub) => `<div class="tile"><span class="tn">${n}</span><span class="tl">${label}</span><span class="ts">${sub}</span></div>`;
  const byTxt = (key, f = fmt) => people.map(s => `${esc(nm(s))} ${f(P[s][key])}`).join(' · ');

  // 1. обложка
  const silent = S.silent.length, daysActive = S.daysTotal - silent;
  card(`<p class="kicker">итоги ${yearLbl}</p>${big(fmt(S.total))}
<h2>${plural(S.total, MSGS)} друг другу</h2>
${splitBar(by(s => P[s].msgs))}
${legendP(s => `${fmt(P[s].msgs)} — ${esc(nm(s))}`)}
<div class="foot sm">${fdate(S.start, true)} — ${fdate(S.end, true)} · ${fmt(S.total / Math.max(S.daysTotal, 1))} в день в среднем ·
${fmt(S.totalFwd)} ${plural(S.totalFwd, ['репост', 'репоста', 'репостов'])} не в счёт</div>`);

  // 2. кто первым
  card(`${big(daysActive, `${plural(daysActive, DAYS)}<br>из ${S.daysTotal}`)}
${dayGrid(d => { const f = S.byDay.get(d).first; return f ? ['', `--c:${color[f]}`] : ['e', '']; })}
${legend([...people.map(s => ['', `--c:${color[s]}`, `${S.firstCnt.g(s)} ${plural(S.firstCnt.g(s), DAYS)} первым — ${esc(nm(s))}`]),
    ['e', '', `${silent} ${plural(silent, DAYS)} тишины`]])}
<div class="foot">кто написал первым каждый день</div>
<p class="note">День начинается в ${pad(opt.dayStart)}:00 — ночные переписки засчитываются вчерашнему дню.</p>`);

  // 3. кто больше
  const lead = maxBy(s => S.winCnt.g(s));
  const wl = people.map(s => ['', `--c:${color[s]}`, `${S.winCnt.g(s)} ${plural(S.winCnt.g(s), DAYS)} больше пишет ${esc(nm(s))}`]);
  if (S.winCnt.g('tie')) wl.push(['t', '', `${S.winCnt.g('tie')} — ничья`]);
  card(`${big(S.winCnt.g(lead), `${plural(S.winCnt.g(lead), DAYS)}<br>лидер — ${esc(nm(lead))}`, true)}
${dayGrid(d => { const w = S.byDay.get(d).winner; return !w ? ['e', ''] : w === 'tie' ? ['t', ''] : ['', `--c:${color[w]}`]; })}
${legend(wl)}
<div class="foot">кто больше писал каждый день</div>
<p class="note">Сравнение ${opt.dailyMetric === 'words' ? 'по словам' : 'по сообщениям'}. Наведи на точку — там всё по дню. Полная таблица по дням — внизу страницы.</p>`);

  // 4. болтовня
  const tw = sum(s => P[s].words);
  card(`<p class="kicker">болтовня</p>${big(fmt(tw), plural(tw, ['слово', 'слова', 'слов']), true)}
${vsTable([
    ['сообщений', by(s => P[s].msgs), fmt, true],
    ['слов', by(s => P[s].words), fmt, true],
    ['символов', by(s => P[s].chars), fmt, true],
    ['слов в сообщении', by(s => P[s].words / Math.max(P[s].text_msgs, 1)), f1, true],
    ['сообщений подряд (в среднем)', by(s => mean(S.turnLen[s])), f1, true],
    ['уникальных слов', by(s => S.allWordsBy[s].size), fmt, true],
    ['ответов (reply)', by(s => P[s].replies), fmt, true],
    ['отредактировано', by(s => P[s].edited), fmt, true],
    ['репостов', by(s => P[s].fwd), fmt, true],
  ])}
<p class="note">Это примерно ${fmt(Math.round(tw / 250))} ${plural(Math.round(tw / 250), ['страница', 'страницы', 'страниц'])} книги. «Подряд» — сколько сообщений человек отправляет, пока другой не ответит.</p>`);

  // 5. месяцы
  const mkeys = [...S.months.keys()].sort((a, b) => a - b);
  const mmax = Math.max(1, ...mkeys.flatMap(k => [...S.months.get(k).values()]));
  const topM = mkeys.reduce((a, k) => (S.months.get(k).total() > S.months.get(a).total() ? k : a), mkeys[0]);
  const groups = mkeys.map(k => {
    const C = S.months.get(k), mx = Math.max(...C.values());
    return '<div class="g">' + people.map(s => {
      const v = C.g(s);
      const lbl = k === topM && v === mx ? `<span class="lbl">${fmt(v)}</span>` : '';
      return `<span class="b" style="--c:${color[s]};height:${(v / mmax * 100).toFixed(1)}%" data-tip="${MONTHS[k % 12]} ${Math.floor(k / 12)}\n${esc(nm(s))}: ${fmt(v)}">${lbl}</span>`;
    }).join('') + '</div>';
  }).join('');
  card(`<p class="kicker">по месяцам</p>
<h2>самый болтливый месяц — ${MONTHS[topM % 12]}: ${fmt(S.months.get(topM).total())}</h2>
${legend(people.map(s => ['', `--c:${color[s]}`, esc(nm(s))])).replace('class="legend"', 'class="legend" style="display:flex;gap:22px;margin:0 0 6px"')}
<div class="bars">${groups}</div>
<div class="axis">${mkeys.map(k => `<span>${MON[k % 12]}</span>`).join('')}</div>`);

  // 6. час-пик
  const totH = [...Array(24).keys()].map(h => sum(s => S.hours[s][h]));
  const peak = totH.indexOf(Math.max(...totH)), hmax = Math.max(...totH) || 1;
  const cols = totH.map((t, h) => {
    const segs = people.filter(s => S.hours[s][h]).map(s => `<span class="s" style="--c:${color[s]};height:${(S.hours[s][h] / hmax * 100).toFixed(2)}%"></span>`).join('');
    const tip = `${pad(h)}:00–${pad(h)}:59\n` + people.map(s => `${nm(s)}: ${fmt(S.hours[s][h])}`).join('\n');
    return `<div class="g${h === peak ? ' pk' : ''}" data-tip="${esc(tip)}"><div class="stack">${segs}</div>${h === peak ? `<span class="lbl">${fmt(t)}</span>` : ''}</div>`;
  }).join('');
  const hmMax = Math.max(1, ...S.heat.flat());
  let hmHtml = '<span></span>' + [...Array(24).keys()].map(h => `<span class="hl">${h % 3 ? '' : h}</span>`).join('');
  S.heat.forEach((row, wd) => {
    hmHtml += `<span class="cl">${WEEKDAYS[wd]}</span>` + row.map((v, h) =>
      `<span class="cell" style="--p:${v ? Math.round(10 + v / hmMax * 90) : 3}%" data-tip="${WEEKDAYS_FULL[wd]}, ${pad(h)}:00\n${fmt(v)} сообщ."></span>`).join('');
  });
  const wdTot = [...Array(7).keys()].map(i => sum(s => S.weekday[s][i]));
  const topWd = wdTot.indexOf(Math.max(...wdTot));
  const night = sum(s => P[s].night), owl = maxBy(s => P[s].night);
  card(`<p class="kicker">час-пик</p>${big(`${pad(peak)}:00`)}
<h2>чаще всего пишем с ${pad(peak)} до ${pad((peak + 1) % 24)}, а самый активный день недели — ${WEEKDAYS_FULL[topWd]}</h2>
<div class="bars peak">${cols}</div>
<div class="axis">${totH.map((_, h) => `<span>${h % 3 ? '' : h}</span>`).join('')}</div>
<p class="kicker" style="margin-top:26px">день недели × час</p>
<div class="hm">${hmHtml}</div>
<div class="foot sm">${fmt(night)} ${plural(night, MSGS)} между 00:00 и 05:00 — главная сова: ${esc(nm(owl))} (${fmt(P[owl].night)})</div>`, true);

  // 7. любовь
  const love = sum(s => P[s].love_words), loveMsgs = sum(s => P[s].love_msgs), hearts = sum(s => P[s].hearts);
  let flTxt = '';
  const fl = Object.entries(S.firstLove).sort((a, b) => a[1] - b[1]);
  if (fl.length) flTxt = `Первое «люблю» в году: ${esc(nm(fl[0][0]))}, ${fdate(Math.floor(fl[0][1] / DAY))} в ${hm(fl[0][1])}. `;
  const tld = S.loveDays.most(1)[0];
  if (tld) flTxt += `Самый влюблённый день — ${fdate(tld[0])}: ${tld[1]} ${plural(tld[1], ['признание', 'признания', 'признаний'])}.`;
  card(`<p class="kicker">признания в любви</p>${big(fmt(love), 'раз<br>«люблю»')}
${splitBar(by(s => P[s].love_words))}
${legendP(s => `${fmt(P[s].love_words)} — ${esc(nm(s))}`)}
${vsTable([
    ['сообщений с признанием', by(s => P[s].love_msgs), fmt, true],
    ['сердечек ❤', by(s => P[s].hearts), fmt, true],
    ['«целую»', by(s => S.ritualBy[s].g('целую')), fmt, true],
    ['«обнимаю»', by(s => S.ritualBy[s].g('обнимаю')), fmt, true],
    ['«скучаю»', by(s => S.ritualBy[s].g('скучаю')), fmt, true],
  ])}
<p class="note">${flTxt} Всего ${fmt(loveMsgs)} ${plural(loveMsgs, MSGS)} с признанием и ${fmt(hearts)} ${plural(hearts, ['сердечко', 'сердечка', 'сердечек'])}.</p>`);

  // 8. милые слова
  const cuteTot = new Counter(), cutePP = {};
  people.forEach(s => S.cuteBy[s].forEach((c, w) => { cuteTot.inc(w, c); (cutePP[w] = cutePP[w] || new Counter()).inc(s, c); }));
  const ct = cuteTot.total(), topCute = cuteTot.most(1)[0];
  card(`<p class="kicker">милые слова</p>${big(fmt(ct), plural(ct, ['нежность', 'нежности', 'нежностей']), true)}
<h2>${topCute ? `главное — «${esc(topCute[0])}»` : 'пока без нежностей'}</h2>
${wordList(cuteTot.most(), cutePP, 10)}
<p class="note">Все формы считаются вместе: «котик», «котёнок», «котя», «кис» → котик. Цвета — кто сколько раз сказал.</p>`);

  // 9. смех
  const lt = sum(s => P[s].laugh_msgs), ll = S.longestLaugh;
  card(`<p class="kicker">ахахах</p>${big(fmt(lt), 'раз<br>смеялись')}
${splitBar(by(s => P[s].laugh_msgs))}
${legendP(s => `${fmt(P[s].laugh_msgs)} — ${esc(nm(s))} (${Math.round(P[s].laugh_msgs / Math.max(P[s].msgs, 1) * 100)}% сообщений)`)}
<p class="note">Считаются «ахах», «хаха», «хехе», «пхах», «лол», «ору», «ржу» и 😂🤣.
${ll[1] ? `Самый длинный смех: «${esc(ll[0])}» (${ll[0].length} букв) — ${esc(nm(ll[1]))}, ${fdate(Math.floor(ll[2] / DAY))}.` : ''}
Скобочек «)» — ${fmt(sum(s => P[s].smiles))}, грустных «((» — ${fmt(sum(s => P[s].sad))}.</p>`);

  // 10. вопросы
  const qt = sum(s => P[s].questions);
  card(`<p class="kicker">почемучки</p>${big(fmt(qt), plural(qt, ['вопрос', 'вопроса', 'вопросов']))}
${splitBar(by(s => P[s].questions))}
${legendP(s => `${fmt(P[s].questions)} — ${esc(nm(s))}`)}
<p class="kicker" style="margin-top:18px">самые частые вопросы</p>
${wordList(S.questionMsgs.most(8).filter(x => x[1] >= 2), null, 8)}`);

  // 11. слово года
  const totWords = new Counter(), wpp = {};
  people.forEach(s => S.wordsBy[s].forEach((c, w) => { totWords.inc(w, c); (wpp[w] = wpp[w] || new Counter()).inc(s, c); }));
  const topWord = totWords.most(1)[0];
  card(`<p class="kicker">слово года</p>${big(topWord ? esc(topWord[0]) : '—')}
<h2>${topWord ? fmt(topWord[1]) : 0} раз за год</h2>
${wordList(totWords.most(opt.top), wpp, opt.top)}
<p class="note">Без предлогов, местоимений, «ну/вот/типа» и прочих служебных слов.${opt.ignore.length ? ' Дополнительно скрыты: ' + opt.ignore.slice(0, 20).map(esc).join(', ') + '.' : ''}</p>`);

  // 12. словарь
  const common = S.common.most(10);
  let sigHtml = '';
  if (two) {
    sigHtml = '<p class="kicker" style="margin-top:22px">словечки, которые говорит почти только один</p><div class="cols">' + people.map(s => {
      const items = S.signature[s].map(([w, c]) => `<b>${esc(w)}</b> ${c}`).join(', ') || '—';
      return `<div><p class="ph">${sw(s)}только ${esc(nm(s))}</p><p style="margin:0;font-size:15px;line-height:1.6">${items}</p></div>`;
    }).join('') + '</div>';
  }
  card(`<p class="kicker">словарь</p>
<h2>${common.length ? `общее слово — «${esc(common[0][0])}»` : 'топ слов каждого'}</h2>
${personLists(S.wordsBy, 8)}
${common.length ? '<p class="kicker" style="margin-top:22px">общеупотребляемое — что часто говорят оба</p>' + wordList(common, wpp, 8) : ''}
${sigHtml}`);

  // 13. паразиты
  const ft = sum(s => P[s].fillers), champ = maxBy(s => P[s].fillers / Math.max(P[s].words, 1));
  card(`<p class="kicker">слова-паразиты</p>${big(fmt(ft), plural(ft, ['паразит', 'паразита', 'паразитов']), true)}
<h2>чаще всех — ${esc(nm(champ))}: ${f1(P[champ].fillers / Math.max(P[champ].words, 1) * 100)} на 100 слов</h2>
${personLists(S.fillerBy, 8)}
<p class="note">Список паразитов можно поменять в настройках («Ещё настройки»).</p>`);

  // 14. фразочки
  const repCols = people.map(s => {
    const lis = S.repeatMsgs[s].most(7).filter(x => x[1] >= 2).map(([w, c]) => `<li><span class="w">«${esc(w)}»</span><span class="c">${c}</span></li>`).join('');
    return `<div><p class="ph">${sw(s)}${esc(nm(s))}</p><ol class="wl">${lis || '<li>—</li>'}</ol></div>`;
  }).join('');
  card(`<p class="kicker">фразочки</p>
<h2>${S.phrases.length ? `«${esc(S.phrases[0][0])}» — ${fmt(S.phrases[0][1])} раз` : 'фразочки'}</h2>
${wordList(S.phrases, S.phraseBy, opt.top)}
<p class="kicker" style="margin-top:22px">любимые сообщения целиком</p>
<div class="cols">${repCols}</div>`);

  // 15. эмодзи
  const eTot = sum(s => P[s].emoji);
  const eCols = people.map(s => `<div><p class="ph">${sw(s)}${esc(nm(s))} · ${fmt(P[s].emoji)}</p><div class="emo">${S.emojiBy[s].most(10).map(([e, c]) => `<span data-tip="${esc(e)} × ${c}">${esc(e)}</span>`).join('')}</div></div>`).join('');
  const stCols = people.filter(s => S.stickerBy[s].size).map(s => `<div><p class="ph">${sw(s)}стикеры ${esc(nm(s))} · ${fmt(P[s].media_sticker)}</p><div class="emo">${S.stickerBy[s].most(8).map(([e, c]) => `<span data-tip="стикер ${esc(e)} × ${c}">${esc(e)}</span>`).join('')}</div></div>`).join('');
  card(`<p class="kicker">эмодзи</p>${big(fmt(eTot), 'эмодзи', true)}
<div class="cols">${eCols}</div>
${stCols ? `<p class="kicker" style="margin-top:20px">любимые стикеры (по эмодзи стикера)</p><div class="cols">${stCols}</div>` : ''}`);

  // 16. медиа
  const mt = key => sum(s => P[s][key]);
  const voiceDur = mt('dur_voice_message'), circDur = mt('dur_video_message');
  let tiles = [
    [mt('media_photo'), 'фото', byTxt('media_photo'), true],
    [mt('media_video_file'), 'видео', byTxt('media_video_file')],
    [mt('media_voice_message'), 'голосовых', `${fmtDur(voiceDur)} · ` + byTxt('media_voice_message'), true],
    [mt('media_video_message'), 'кружочков', `${fmtDur(circDur)} · ` + byTxt('media_video_message'), true],
    [mt('media_sticker'), 'стикеров', byTxt('media_sticker'), true],
    [mt('media_animation'), 'гифок', byTxt('media_animation')],
    [mt('links'), 'ссылок', byTxt('links')],
    [S.totalFwd, 'репостов', byTxt('fwd') + ' · не входят в статистику', true],
    [mt('media_audio_file'), 'музыки', byTxt('media_audio_file')],
    [mt('media_file'), 'файлов', byTxt('media_file')],
    [mt('media_location'), 'геопозиций', byTxt('media_location')],
  ].filter(t => t[0] || t[3]).map(t => tile(fmt(t[0]), t[1], t[2]));
  if (S.calls.count) tiles.push(tile(fmt(S.calls.count), 'звонков', `${fmtDur(S.calls.dur)} разговоров · пропущено ${S.calls.missed}`));
  card(`<p class="kicker">кроме слов</p><h2>фоточки, кружочки и голосовые</h2><div class="tiles">${tiles.join('')}</div>`, true);

  // 17. грамотность
  const G = S.grammar, smart = maxBy(s => G[s].score);
  card(`<p class="kicker">кто грамотнее</p>
<h2>${two && new Set(people.map(s => G[s].score)).size > 1 ? 'победа: ' + esc(nm(smart)) : 'грамотность'}</h2>
<div class="score">${people.map(s => `<div><div class="who">${sw(s)}${esc(nm(s))}</div><div class="sn">${G[s].score}</div><div class="meta">из 100</div></div>`).join('')}</div>
${vsTable([
    ['ошибок на 100 слов', by(s => G[s].err_rate), f2, false],
    ['сленга на 100 слов (щас, чо, норм…)', by(s => G[s].slang_rate), f1, false],
    ['начинает с большой буквы', by(s => G[s].cap * 100), pct, true],
    ['запятая перед «что/если/но…»', by(s => G[s].comma * 100), pct, true],
    ['пишет «ё»', by(s => G[s].yo), fmt, true],
  ])}
<p class="note">Это эвристика, а не диктант: ищет частые ошибки («извени», «вообщем», «незнаю», «что то» без дефиса,
«хочеш» без ь), сленг, заглавные буквы и запятые перед союзами. 40% — ошибки, 25% — запятые, 20% — заглавные, 15% — сленг.</p>`);

  // 18. милота
  const cuteLead = maxBy(s => P[s].cute_score);
  card(`<p class="kicker">кто милее</p>
<h2>${two ? 'нежнее всех — ' + esc(nm(cuteLead)) : 'милота'}</h2>
<div class="score">${people.map(s => `<div><div class="who">${sw(s)}${esc(nm(s))}</div><div class="sn">${Math.round(P[s].cute_score)}</div><div class="meta">очков милоты на 100 сообщений</div></div>`).join('')}</div>
${vsTable([
    ['милых слов', by(s => P[s].cute), fmt, true],
    ['«люблю»', by(s => P[s].love_words), fmt, true],
    ['сердечек и 😘🥰', by(s => P[s].hearts), fmt, true],
    ['скобочек )', by(s => P[s].smiles), fmt, true],
    ['«мы/наш» на 100 слов', by(s => P[s].we / Math.max(P[s].words, 1) * 100), f2, true],
  ])}
<p class="note">Очки: милое слово ×2, «люблю» ×3, сердечко ×2, «целую/обнимаю/скучаю» ×2, скобочка ×0,5 — в пересчёте на 100 сообщений, чтобы не выигрывал просто тот, кто больше пишет.</p>`);

  // 19. скорость ответа
  const rt = by(s => median(S.replyTimes[s]));
  const fast5 = by(s => S.replyTimes[s].length ? S.replyTimes[s].filter(x => x <= 300).length / S.replyTimes[s].length * 100 : null);
  const withRt = people.filter(s => rt[s] != null);
  const fastest = withRt.reduce((a, s) => (rt[s] < rt[a] ? s : a), withRt[0] || people[0]);
  const bc = S.biggestConv;
  card(`<p class="kicker">скорость ответа</p>${big(rt[fastest] != null ? fmtDur(rt[fastest]) : '—', '', true)}
<h2>быстрее всех отвечает ${esc(nm(fastest))} (медиана)</h2>
${vsTable([
    ['медиана ответа', rt, fmtDur, false],
    ['ответы быстрее 5 минут', fast5, pct, true],
    ['начинает разговор', by(s => S.convStart.g(s)), fmt, true],
  ])}
<p class="note">Разговор — сообщения без пауз дольше ${opt.gapMinutes} минут; всего ${fmt(S.convs.length)}.
${bc ? `Самая большая переписка: ${fdate(Math.floor(bc[0] / DAY))}, ${fmt(bc[3])} ${plural(bc[3], MSGS)} за ${fmtDur((bc[1] - bc[0]) / 1000)} без пауз длиннее ${opt.gapMinutes} мин.` : ''}</p>`);

  // 20. рекорды
  const [streak, srange] = S.bestStreak, [gap, g1, g2] = S.longestGap;
  let busy = S.start, busyN = -1;
  for (const [d, D] of S.byDay) { const n = D.cnt.total(); if (n > busyN) { busy = d; busyN = n; } }
  const lm = S.longestMsg, fm = S.firstMsg;
  card(`<p class="kicker">рекорды</p>
<h2>первое сообщение года: ${esc(nm(fm.sid))}, ${fdate(fm.day)} в ${hm(fm.t)}</h2>
<div class="quote" style="--c:${color[fm.sid] || 'var(--ink)'}">${esc(snippet(fm.text || `[${fm.media || 'медиа'}]`))}</div>
<div class="tiles" style="margin-top:16px">${[
    tile(streak, `${plural(streak, DAYS)} подряд на связи`, srange ? `${fdate(srange[0])} — ${fdate(srange[1])}` : ''),
    tile(fmtDur(gap / 1000), 'самая долгая тишина', g1 ? `${dm(g1)} ${hm(g1)} → ${dm(g2)} ${hm(g2)}` : ''),
    tile(fmt(busyN), 'сообщений за один день', `${fdate(busy)}, ${WEEKDAYS_FULL[dWeekday(busy)]}`),
    tile(lm ? fmt(lm[0]) : '0', 'слов в самом длинном сообщении', lm ? `${esc(nm(lm[1]))}, ${fdate(Math.floor(lm[2] / DAY))}` : ''),
    tile(fmt(sum(s => P[s].caps)), 'сообщений КАПСОМ', byTxt('caps')),
    tile(fmt(sum(s => P[s].exclaim)), 'сообщений с «!»', byTxt('exclaim')),
  ].join('')}</div>`);

  // 21. ритуалы
  const gm = sum(s => S.ritualBy[s].g('доброе утро')), gn = sum(s => S.ritualBy[s].g('спокойной ночи'));
  card(`<p class="kicker">ритуалы</p>${big(fmt(gn), 'раз<br>«спокойной ночи»', true)}
<h2>и ${fmt(gm)} раз «доброе утро»</h2>
${vsTable(Object.keys(RITUALS).map(k => [`«${k}»`, by(s => S.ritualBy[s].g(k)), fmt, true]))}`);

  // 22. финал
  card(`${big(S.daysTotal, `${plural(S.daysTotal, DAYS)}<br>вместе`)}
${splitBar(by(s => P[s].msgs))}
${legend([...people.map(s => ['', `--c:${color[s]}`, `${fmt(P[s].msgs)} ${plural(P[s].msgs, MSGS)} — ${esc(nm(s))}`]),
    ['', '--c:var(--ink)', `${fmt(love)} раз «люблю»`], ['', '--c:var(--ink)', `${fmt(lt)} раз смеялись`]])}
<div class="foot">${esc(opt.final)}</div>`);

  // таблицы
  const dheads = people.map(s => `<th>${esc(nm(s))}: сообщ.</th><th>${esc(nm(s))}: слов</th>`).join('');
  let drows = '';
  for (const [d, D] of S.byDay) {
    const w = D.winner;
    drows += `<tr><td>${pad(dDate(d))}.${pad(dMonth(d) + 1)}.${dYear(d)}</td><td class="l">${WEEKDAYS[dWeekday(d)]}</td><td>${D.cnt.total()}</td>` +
      people.map(s => `<td>${D.cnt.g(s)}</td><td>${D.words.g(s)}</td>`).join('') +
      `<td class="l">${D.first ? `${esc(nm(D.first))} ${hm(D.firstT)}` : 'тишина'}</td><td class="l">${w === 'tie' ? 'ничья' : w ? esc(nm(w)) : '—'}</td></tr>`;
  }
  const mrows = mkeys.map(k => `<tr><td>${MONTHS[k % 12]} ${Math.floor(k / 12)}</td><td>${S.months.get(k).total()}</td>${people.map(s => `<td>${S.months.get(k).g(s)}</td>`).join('')}</tr>`).join('');

  const n = cards.length;
  const parts = cards.map(([body, wide], i) => `<section class="card${wide ? ' wide' : ''}"><div class="hd">${QUOTE_SVG}<span class="t">${esc(title)}</span><span class="y">${yearLbl}</span><span class="n">${pad(i + 1)}/${pad(n)}</span></div>${body}</section>`).join('');
  return `<div class="wrap">
<header class="top"><h1>${esc(title)}<br>итоги ${yearLbl}</h1>
<div><p>${fmt(S.total)} сообщений с ${fdate(S.start, true)} по ${fdate(S.end, true)}. Репосты (${fmt(S.totalFwd)}) исключены из статистики.
Наведи на точки и столбики — покажутся подробности.</p>
<div class="actions"><button class="btn" onclick="squares(false)">Квадраты для Threads</button></div></div></header>
<main class="grid">${parts}</main>
<details><summary>Статистика по каждому дню (${S.byDay.size})</summary>
<div class="tbl"><table><thead><tr><th>дата</th><th>день</th><th>всего</th>${dheads}<th>первым</th><th>больше писал(а)</th></tr></thead><tbody>${drows}</tbody></table></div></details>
<details><summary>Таблица по месяцам</summary>
<div class="tbl"><table><thead><tr><th>месяц</th><th>всего</th>${people.map(s => `<th>${esc(nm(s))}</th>`).join('')}</tr></thead><tbody>${mrows}</tbody></table></div></details>
</div>`;
}

function daysCSV(S) {
  const people = S.people, nm = s => S.names[s] || s;
  const q = v => { v = String(v); return /[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
  const rows = [['дата', 'день недели', 'всего', ...people.map(s => `${nm(s)} сообщ.`), ...people.map(s => `${nm(s)} слов`), 'первым', 'время первого', 'больше писал(а)']];
  for (const [d, D] of S.byDay) {
    rows.push([isoDay(d), WEEKDAYS[dWeekday(d)], D.cnt.total(), ...people.map(s => D.cnt.g(s)), ...people.map(s => D.words.g(s)),
      D.first ? nm(D.first) : 'тишина', D.firstT ? hm(D.firstT) : '', D.winner === 'tie' ? 'ничья' : D.winner ? nm(D.winner) : '']);
  }
  return '\uFEFF' + rows.map(r => r.map(q).join(';')).join('\r\n');
}

// ───────────────────────────── zip без сжатия ─────────────────────────────
const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function makeZip(files) {
  const enc = new TextEncoder(), chunks = [], central = []; let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name), crc = crc32(f.data), size = f.data.length;
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint32(14, crc, true); h.setUint32(18, size, true); h.setUint32(22, size, true); h.setUint16(26, name.length, true);
    chunks.push(new Uint8Array(h.buffer), name, f.data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
    c.setUint32(16, crc, true); c.setUint32(20, size, true); c.setUint32(24, size, true); c.setUint16(28, name.length, true);
    c.setUint32(42, offset, true);
    central.push(new Uint8Array(c.buffer), name);
    offset += 30 + name.length + size;
  }
  const cdSize = central.reduce((a, b) => a + b.length, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
  e.setUint32(12, cdSize, true); e.setUint32(16, offset, true);
  return new Blob([...chunks, ...central, new Uint8Array(e.buffer)], { type: 'application/zip' });
}
function download(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

// ───────────────────────────── интерфейс ─────────────────────────────
const $ = s => document.querySelector(s);
const state = { data: null, chats: [], parsed: null, S: null, opt: null, fileName: '' };

function setStatus(text, err) { const el = $('#status'); el.textContent = text; el.classList.toggle('err', !!err); }
function busy(text) { const b = $('#busy'); if (text) { b.textContent = text; b.hidden = false; } else b.hidden = true; }
const nextFrame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 30)));

async function loadFile(file) {
  if (!file) return;
  state.fileName = file.name;
  busy('Читаю файл…'); await nextFrame();
  try {
    const text = await file.text();
    let data;
    try { data = JSON.parse(text); } catch (e) {
      throw new Error(file.name.endsWith('.html')
        ? 'Это HTML-экспорт. Нужен формат «Машиночитаемый JSON» — сделай экспорт ещё раз и выбери его внизу окна экспорта.'
        : 'Это не JSON-файл. Нужен result.json из папки экспорта Telegram.');
    }
    const chats = listChats(data);
    if (!chats.length) throw new Error('В файле нет сообщений. Это точно result.json из экспорта Telegram?');
    state.data = data; state.chats = chats;
    const sel = $('#chat');
    sel.innerHTML = chats.map((c, i) => `<option value="${i}">${esc(c.name || 'Без названия')} — ${fmt(c.messages.length)} сообщ.</option>`).join('');
    $('#chatField').hidden = chats.length < 2;
    onChat();
    $('#setup').hidden = false;
    setStatus(`Файл прочитан: ${file.name}. Проверь настройки и нажми «Построить итоги».`);
    $('#setup').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (e) { setStatus(e.message, true); }
  busy();
}

function onChat() {
  const chat = state.chats[+$('#chat').value || 0];
  const dayStart = +$('#dayStart').value;
  state.parsed = parseMessages(chat, dayStart);
  state.parsed.dayStart = dayStart;
  const { msgs, names } = state.parsed;
  const real = msgs.filter(m => !m.service && !m.fwd);
  const years = [...new Set(real.map(m => dYear(m.day)))].sort((a, b) => b - a);
  $('#period').innerHTML = years.map(y => `<option value="${y}">${y} год</option>`).join('') + '<option value="all">вся история</option>';
  const cnt = new Counter(); real.forEach(m => cnt.inc(m.sid));
  const people = cnt.most(6).map(x => x[0]);
  $('#me').innerHTML = '<option value="">—</option>' + people.map(s => `<option value="${esc(s)}">${esc(names[s] || s)}</option>`).join('');
  $('#names').innerHTML = people.map(s => `<div class="nm"><span class="sw"></span><input data-sid="${esc(s)}" value="${esc((names[s] || s).split(' ')[0].toLowerCase())}" aria-label="Имя для ${esc(names[s] || s)}"></div>`).join('');
  paintNames();
}

// цвета в настройках — как будут на карточках: «кто ты» первый и синий
function paintNames() {
  const me = $('#me').value, rows = [...document.querySelectorAll('#names .nm')];
  const order = rows.map(r => r.querySelector('input').dataset.sid);
  const sorted = me ? [me, ...order.filter(s => s !== me)] : order;
  rows.forEach(r => { const i = sorted.indexOf(r.querySelector('input').dataset.sid); r.querySelector('.sw').style.setProperty('--c', `var(--c${Math.min(i, 5)})`); });
}

async function build() {
  if (!state.parsed) return;
  const dayStart = +$('#dayStart').value;
  if (state.parsed.dayStart !== dayStart) { state.parsed = parseMessages(state.chats[+$('#chat').value || 0], dayStart); state.parsed.dayStart = dayStart; }
  const split = v => v.split(/[,\n]/).map(x => x.trim()).filter(Boolean);
  const names = { ...state.parsed.names };
  document.querySelectorAll('#names input').forEach(i => { if (i.value.trim()) names[i.dataset.sid] = i.value.trim(); });
  const opt = {
    period: $('#period').value, me: $('#me').value || null, title: $('#title').value.trim(),
    final: $('#final').value.trim() || 'я тебя люблю люблю люблю', ignore: split($('#ignore').value),
    fillers: split($('#fillers').value), keepStopwords: $('#keepStop').checked, dayStart,
    dailyMetric: $('#metric').value, gapMinutes: Math.max(1, +$('#gap').value || 30), top: 12,
  };
  busy('Считаю статистику…'); await nextFrame();
  try {
    const S = analyze(state.parsed.msgs, names, opt);
    $('#report').innerHTML = renderDashboard(S, opt);
    state.S = S; state.opt = opt;
    $('#toolbar').hidden = false;
    $('#report').scrollIntoView({ behavior: 'smooth', block: 'start' });
    setStatus('Готово.');
  } catch (e) { setStatus(e.message, true); console.error(e); }
  busy();
}

// латиница: некоторые браузеры сбрасывают кириллическое имя скачиваемого файла в «download»
const reportFileName = ext => `between-us-${dYear(state.S.end)}.${ext}`;

function saveHTML() {
  const css = $('#fontcss').textContent + $('#css').textContent;
  const csp = "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; font-src data:; img-src data:";
  const html = `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(document.title)}</title><style>${css}</style></head>
<body><div id="app">${$('#report').innerHTML}</div><div id="tip" role="tooltip"></div><script>${$('#reportjs').textContent}<\/script></body></html>`;
  download(new Blob([html], { type: 'text/html' }), reportFileName('html'));
}

window.exportPNG = async function () {
  if (!window.htmlToImage) { alert('Картинки не поддерживаются в этом браузере — сохрани PDF.'); return; }
  const stages = [...document.querySelectorAll('#sq .stage')];
  if (!stages.length) return;
  const OUT = 2160, files = [];
  // квадрат рисуется в натуральную величину (без масштаба), а разрешение 2160×2160 даёт pixelRatio
  const optsFor = st => {
    const D = +st.dataset.d;
    return { width: D, height: D, pixelRatio: OUT / D, canvasWidth: D, canvasHeight: D,
      backgroundColor: '#F4F0E6', cacheBust: false, style: { transform: 'none', left: '0', top: '0' } };
  };
  try {
    busy('Готовлю картинки…'); await nextFrame();
    const fontEmbedCSS = await htmlToImage.getFontEmbedCSS(stages[0]);
    await htmlToImage.toBlob(stages[0], { ...optsFor(stages[0]), fontEmbedCSS });  // прогрев: Safari иногда теряет шрифт в первой картинке
    for (let i = 0; i < stages.length; i++) {
      busy(`Рисую картинку ${i + 1} из ${stages.length}…`); await nextFrame();
      const blob = await htmlToImage.toBlob(stages[i], { ...optsFor(stages[i]), fontEmbedCSS });
      files.push({ name: `${pad(i + 1)}.png`, data: new Uint8Array(await blob.arrayBuffer()) });
    }
    download(makeZip(files), reportFileName('zip'));
  } catch (e) { console.error(e); alert('Не получилось нарисовать картинки: ' + e.message + '\nМожно сохранить PDF.'); }
  busy();
};

function init() {
  const drop = $('#drop'), input = $('#file');
  drop.addEventListener('click', () => input.click());
  drop.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
  input.addEventListener('change', () => loadFile(input.files[0]));
  ['dragenter', 'dragover'].forEach(ev => document.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(ev => document.addEventListener(ev, e => { e.preventDefault(); if (ev === 'drop' || e.target === document.documentElement) drop.classList.remove('over'); }));
  document.addEventListener('drop', e => { const f = e.dataTransfer && e.dataTransfer.files[0]; if (f) loadFile(f); });
  $('#chat').addEventListener('change', onChat);
  $('#me').addEventListener('change', paintNames);
  $('#build').addEventListener('click', build);
  $('#tSquares').addEventListener('click', () => squares(false));
  $('#tHtml').addEventListener('click', saveHTML);
  $('#tCsv').addEventListener('click', () => download(new Blob([daysCSV(state.S)], { type: 'text/csv' }), reportFileName('csv')));
  $('#tSetup').addEventListener('click', () => $('#setup').scrollIntoView({ behavior: 'smooth' }));
}
if (typeof document !== 'undefined') init();
