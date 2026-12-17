// ═══════════════════════════ Demo data ═══════════════════════════
// Синтетическая переписка для демо-режима и тестов. Все имена и сообщения вымышлены.
// Генерируется детерминированно (одинаково при каждом запуске) в формате экспорта Telegram.

function makeDemoChat(opt = {}) {
  const r = rng(opt.seed || 7);
  const A = { id: 'user1001', name: 'Аня' }, B = { id: 'user1002', name: 'Миша' };
  const from = opt.from || [2025, 2, 1], to = opt.to || [2026, 11, 10];
  const T = {
    both: ['привет', 'как дела?', 'доброе утро', 'спокойной ночи', 'я дома', 'скоро буду', 'ты где?', 'ок', 'давай', 'хорошо',
      'что делаешь?', 'смотри', 'купи молоко пожалуйста', 'опаздываю минут на десять', 'созвонимся вечером?', 'я на работе',
      'как прошёл день?', 'устала ужасно', 'пойдём в кино в субботу?', 'закажем пиццу?', 'какой сериал смотрим?', 'ну типа да',
      'короче я не успеваю', 'кстати билеты на море подешевели', 'мама звонила', 'у меня созвон через пять минут', 'еду домой',
      'спать хочу', 'завтра рано вставать', 'отличная идея', 'ура!', 'ничего себе', 'бесит этот дедлайн', 'не переживай, всё будет хорошо',
      'спасибо тебе', 'прости, я забыла', 'обнимаю', 'целую', 'скучаю', 'я тебя люблю', 'люблю тебя', 'люблю', 'обожаю тебя',
      'люблю пиццу с ананасами', 'я не люблю понедельники', 'люблю ли я сырники? конечно', 'когда в отпуск?', 'посмотрим', 'норм',
      'ахахах', 'хахаха', 'ору', 'ахахахахаха 😂', 'лол', 'ммм вкусно', 'мурр', 'вообще-то я права', 'на самом деле всё ок'],
    a: ['котик ❤️', 'зайка, ты где?', 'солнышко моё', 'люблю тебя, малыш 🥰', 'ты мой самый любимый', 'смотри какой закат', 'купи хлеб',
      'я соскучилась', 'ахахах ну ты даёшь', 'хочу на море', 'посмотри квартиру по ссылке', 'испекла пирог', 'мы с тобой лучшие'],
    b: ['малыш, я задержусь', 'люблю тебя, котёнок', 'я тоже тебя люблю', 'незнаю, посмотрим', 'щас приеду', 'ахах', 'родная',
      'зайка 😘', 'опять баг на работе', 'купил билеты', 'го в кино', 'спокойной ночи, солнышко', 'короче норм'],
  };
  const msgs = []; let id = 1;
  const push = (t, who, extra) => msgs.push(Object.assign({ id: id++, type: 'message', date: iso(t), date_unixtime: String(Math.floor(t / 1000) - 3 * 3600), from: who.name, from_id: who.id, text: '' }, extra));
  const iso = t => new Date(t).toISOString().slice(0, 19);
  const d0 = Date.UTC(...from), d1 = Date.UTC(...to);
  for (let day = d0; day <= d1; day += DAY) {
    const dow = new Date(day).getUTCDay();
    if (r() < 0.04) continue; // тихий день
    const month = new Date(day).getUTCMonth();
    let n = Math.floor(10 + r() * 50 * (dow === 0 || dow === 6 ? 1.4 : 1) * (month === 6 ? 0.6 : 1));
    if (r() < 0.02) n *= 4; // болтливый день
    const times = Array.from({ length: n }, () => {
      const h = r() < 0.12 ? Math.floor(r() * 3) : r() < 0.5 ? 8 + Math.floor(r() * 10) : 18 + Math.floor(r() * 6);
      return day + h * HOUR + Math.floor(r() * HOUR);
    }).sort((x, y) => x - y);
    let who = r() < 0.6 ? A : B;
    for (const t of times) {
      if (r() < 0.45) who = who === A ? B : A;
      const p = r();
      if (p < 0.04) push(t, who, { photo: 'photos/p.jpg', width: 1280, height: 960 });
      else if (p < 0.065) push(t, who, { file: 'voice.ogg', media_type: 'voice_message', duration_seconds: 3 + Math.floor(r() * 80) });
      else if (p < 0.075) push(t, who, { file: 'round.mp4', media_type: 'video_message', duration_seconds: 5 + Math.floor(r() * 40) });
      else if (p < 0.1) push(t, who, { file: 'sticker.webp', media_type: 'sticker', sticker_emoji: pick(r, ['😘', '🥰', '😂', '👍', '🙈', '❤️']) });
      else if (p < 0.11) push(t, who, { forwarded_from: 'Канал про котиков', text: 'смешное видео' });
      else {
        const pool = r() < 0.7 ? T.both : who === A ? T.a : T.b;
        let text = pick(r, pool);
        if (r() < 0.08) text += ' ' + pick(r, ['❤️', '😂', '🥰', '😘', '🙈', '🔥', '😢']);
        if (r() < 0.03) text = text.replace(/[аоуе]/, x => x.repeat(4));
        push(t, who, { text });
      }
    }
    if (r() < 0.12) {
      const t = day + 20 * HOUR;
      msgs.push({ id: id++, type: 'service', date: iso(t), date_unixtime: String(Math.floor(t / 1000) - 3 * 3600), actor: B.name, actor_id: B.id, action: 'phone_call', duration_seconds: r() < 0.15 ? undefined : 60 + Math.floor(r() * 1800), discard_reason: r() < 0.15 ? 'missed' : 'hangup' });
    }
  }
  return { name: 'Демо: Аня и Миша', type: 'personal_chat', id: 1, demo: true, messages: msgs };
}
