// ═══════════════════════════ Мульти-демо: вымышленная социальная вселенная ═══════════════════════════
// Генерирует настоящие файлы экспорта (Telegram JSON, WhatsApp TXT, ВКонтакте HTML) и прогоняет их через
// те же импортёры, что и пользовательские файлы. Все имена и сообщения выдуманы.

const DEMO_FRIEND = {
  both: ['привет!', 'как ты?', 'что делаешь?', 'ахахах', 'ору 😂', 'ну ты даёшь', 'да ладно', 'серьёзно?', 'ого', 'круто!', 'жесть', 'смотри что нашла', 'ок', 'давай', 'го',
    'как прошёл день?', 'устала ужасно', 'у меня новости', 'прикинь, что сегодня было', 'представляешь, начальник опять', 'короче сегодня встретила нашу училку',
    'давай встретимся в субботу?', 'го гулять завтра', 'может сходим в кино на выходных?', 'когда увидимся?', 'было круто вчера!', 'спасибо за вечер ❤️', 'классно посидели',
    'а помнишь, как мы опоздали на поезд?', 'помнишь ту поездку на море', 'держись, всё будет хорошо', 'я с тобой', 'горжусь тобой!', 'не переживай', 'обнимаю',
    'советую этот сериал', 'попробуй рамен в том месте', 'спасибо!', 'прости, не видела', 'доброе утро', 'спокойной ночи', 'бро, ты лучший', 'подруга, ну ты легенда',
    'дружище, с днём рождения!', 'мать, ты где', 'красотка 😍', 'не будь душнилой', 'дед, ну ты чего', 'босс, всё сделано', 'хахаха легенда', 'пупс, спишемся позже'],
};
const DEMO_SQUAD = ['народ, кто сегодня?', 'го в бар в пятницу', 'я за!', '+', 'я пас, работаю', 'ахахах', 'скиньте фотки', 'кто взял мой зонт?', 'легенды', 'бро, ты где',
  'опять опаздываешь', 'давайте на дачу в июле', 'голосуем: суббота или воскресенье', 'суббота', 'воскресенье', 'мне всё равно', 'ору', 'это было эпично', 'а помните, как мы заблудились в лесу?',
  'с днём рождения! 🎉', 'спасибо, друзья ❤️', 'кто за пиццу?', 'я!', 'держитесь там', 'горжусь вами', 'доброе утро, команда', 'спокойной ночи всем'];

const DEMO_2026 = ['как там щенок?', 'щенок опять сгрыз тапки 😂', 'скинь фото щенка', 'переезд — это ад', 'коробки после переезда до сих пор стоят', 'новая квартира огонь',
  'пойдёшь на йогу в четверг?', 'йога сегодня была жёсткая', 'я записалась на керамику', 'смотри, моя первая чашка с керамики', 'го на керамику вместе', 'щенок спит на клавиатуре'];

function demoTimes(r, d0, d1, density) {
  const out = [];
  for (let day = d0; day <= d1; day += DAY) {
    if (r() > density) continue;
    const n = 1 + Math.floor(r() * 18);
    for (let i = 0; i < n; i++) out.push(day + (r() < 0.1 ? Math.floor(r() * 3) : 9 + Math.floor(r() * 14)) * HOUR + Math.floor(r() * HOUR));
  }
  return out.sort((a, b) => a - b);
}

function makeDemoUniverse() {
  const r = rng(21);
  const ME = { id: 'user1001', name: 'Аня' }, LIZA = { id: 'user1003', name: 'Лиза' }, DIMA = { id: 'user1004', name: 'Дима' };
  const SQ = [ME, { id: 'user1002', name: 'Миша' }, LIZA, DIMA, { id: 'user1005', name: 'Катя' }, { id: 'user1006', name: 'Олег' }, { id: 'user1007', name: 'Саша' }, { id: 'user1008', name: 'Вика' }];
  const iso = t => new Date(t).toISOString().slice(0, 19), ux = t => String(Math.floor(t / 1000) - 3 * 3600);
  // Telegram: личный чат Аня ↔ Миша (из основного демо), Аня ↔ Лиза (с 2025), группа «Наша банда»
  const love = makeDemoChat({ from: [2025, 0, 1], to: [2026, 10, 30] });
  love.name = 'Миша'; love.id = 1002;
  const liza = { name: 'Лиза', type: 'personal_chat', id: 1003, messages: [] };
  let id = 1;
  // в 2026 году общение с Лизой оживает и появляются новые темы — чтобы в демо было что сравнить «год к году»
  const r2 = rng(77), extra = new Set(demoTimes(r2, Date.UTC(2026, 0, 1), Date.UTC(2026, 10, 30), 0.4));
  const base = demoTimes(r, Date.UTC(2025, 2, 1), Date.UTC(2026, 10, 30), 0.55);
  for (const t of [...base, ...extra].sort((x, y) => x - y)) {
    if (extra.has(t)) {
      const who = r2() < 0.5 ? ME : LIZA;
      liza.messages.push({ id: id++, type: 'message', date: iso(t), date_unixtime: ux(t), from: who.name, from_id: who.id, text: pick(r2, DEMO_2026) });
      continue;
    }
    const who = r() < 0.5 ? ME : LIZA, p = r();
    const m = { id: id++, type: 'message', date: iso(t), date_unixtime: ux(t), from: who.name, from_id: who.id, text: pick(r, DEMO_FRIEND.both) };
    if (p < 0.05) Object.assign(m, { text: '', file: 'voice.ogg', media_type: 'voice_message', duration_seconds: 5 + Math.floor(r() * 120) });
    else if (p < 0.09) Object.assign(m, { photo: 'photos/p.jpg' });
    if (r() < 0.15 && id > 3) m.reply_to_message_id = id - 2 - Math.floor(r() * 2);
    if (r() < 0.12) m.reactions = [{ type: 'emoji', count: 1, emoji: pick(r, ['❤', '😂', '👍', '🔥']), recent: [{ from: (who === ME ? LIZA : ME).name, from_id: (who === ME ? LIZA : ME).id }] }];
    liza.messages.push(m);
  }
  const squad = { name: 'Наша банда', type: 'private_group', id: 2001, messages: [] };
  id = 1;
  squad.messages.push({ id: id++, type: 'service', date: iso(Date.UTC(2024, 8, 1, 12)), date_unixtime: ux(Date.UTC(2024, 8, 1, 12)), actor: ME.name, actor_id: ME.id, action: 'create_group', title: 'Наша банда', members: SQ.map(x => x.name) });
  const weights = [6, 5, 4, 3, 3, 2, 1, 1];
  const wsum = sum(weights);
  for (const t of demoTimes(r, Date.UTC(2024, 8, 1), Date.UTC(2026, 10, 30), 0.35)) {
    let x = r() * wsum, k = 0; while (x > weights[k]) { x -= weights[k]; k++; }
    const who = SQ[k];
    const m = { id: id++, type: 'message', date: iso(t), date_unixtime: ux(t), from: who.name, from_id: who.id, text: pick(r, DEMO_SQUAD) };
    if (r() < 0.06) Object.assign(m, { photo: 'photos/p.jpg', text: '' });
    if (r() < 0.2 && id > 3) m.reply_to_message_id = id - 2 - Math.floor(r() * 3);
    if (r() < 0.08) { const to = pick(r, SQ.filter(s => s !== who)); m.text = [{ type: 'mention_name', text: to.name, user_id: +to.id.slice(4) }, ', ' + pick(r, ['ты где?', 'с тебя пицца', 'легенда', 'ждём тебя'])]; m.text_entities = [{ type: 'mention_name', text: to.name, user_id: +to.id.slice(4) }]; }
    if (r() < 0.25) { const rs = shuffle(r, SQ.filter(s => s !== who)).slice(0, 1 + Math.floor(r() * 3)); m.reactions = [{ type: 'emoji', emoji: pick(r, ['❤', '😂', '👍', '🔥']), count: rs.length, recent: rs.map(s => ({ from: s.name, from_id: s.id })) }]; }
    squad.messages.push(m);
  }
  const tg = { about: 'demo', chats: { list: [love, liza, squad] } };

  // WhatsApp: Аня ↔ Лиза раньше общались в WhatsApp (2023 — весна 2025), потом перешли в Telegram
  const wa = ['12.01.2023, 10:00 - Сообщения и звонки защищены сквозным шифрованием.'];
  for (const t of demoTimes(r, Date.UTC(2023, 0, 12), Date.UTC(2025, 3, 20), 0.5)) {
    const d = new Date(t), who = r() < 0.5 ? 'Anya' : 'Liza Petrova';
    const p = r(), body = p < 0.05 ? '<Без медиафайлов>' : p < 0.06 ? 'Данное сообщение удалено' : pick(r, DEMO_FRIEND.both);
    wa.push(`${pad(d.getUTCDate())}.${pad(d.getUTCMonth() + 1)}.${d.getUTCFullYear()}, ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} - ${who}: ${body}`);
  }

  // ВКонтакте: Аня ↔ Дима, школьная переписка 2019–2022
  const vk = ['<html><head><meta charset="utf-8"><title>Дмитрий Орлов</title></head><body><div class="ui_crumb">Дмитрий Орлов</div></div>'];
  let vid = 500;
  const MON = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  for (const t of demoTimes(r, Date.UTC(2019, 8, 1), Date.UTC(2022, 5, 30), 0.25)) {
    const d = new Date(t), mine = r() < 0.5;
    const head = (mine ? 'Вы' : '<a href="https://vk.com/id77">Дмитрий Орлов</a>') + `, ${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()} в ${d.getUTCHours()}:${pad(d.getUTCMinutes())}:00`;
    const att = r() < 0.05 ? '<div class="attachment"><div class="attachment__description">Фотография</div></div>' : '';
    vk.push(`<div class="message" data-id="${vid++}"><div class="message__header">${head}</div><div>${esc(pick(r, DEMO_FRIEND.both.concat(['дз сделал?', 'скинь домашку', 'завтра контрольная', 'го после уроков'])))}</div><div class="kludges">${att}</div></div>`);
  }
  vk.push('</body></html>');
  const enc = s => new TextEncoder().encode(s);
  const file = (path, s) => { const b = enc(s); return { path, size: b.length, read: async () => b }; };
  return [
    { name: 'Telegram (демо).json', size: 0, files: [file('result.json', JSON.stringify(tg))] },
    { name: 'WhatsApp Chat with Liza Petrova.txt', size: 0, files: [file('WhatsApp Chat with Liza Petrova.txt', wa.join('\n'))] },
    { name: 'ВКонтакте (демо)', size: 0, files: [file('messages/77/messages0.html', vk.join('\n'))] },
  ];
}
