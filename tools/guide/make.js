// Инструкция в картинках для Between Us: карточки 1080×1350 в стиле кадров приложения.
// node tools/guide/make.js → docs/guide/NN.png (карточки 1080×1350 в стиле кадров приложения)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const G = __dirname, OUT = path.join(__dirname, '../../docs/guide'), FONTS = path.join(__dirname, '../../web/fonts');
const REPO = 'github.com/arkhipovanna/between-us';
fs.mkdirSync(OUT, { recursive: true });
const meta = JSON.parse(fs.readFileSync(path.join(G, 'shots/meta.json'), 'utf8'));
const url = f => 'file://' + path.join(G, f);

const P = {
  swiss: ['#F5F2E7', '#141414', '#5B5850', '#F04B2B'],
  electric: ['#203DDB', '#FFFFFF', '#C9D0FF', '#DAFF46'],
  acid: ['#DAFF46', '#101322', '#3C4420', '#B0124A'],
  lavender: ['#CEC3FA', '#171717', '#47405E', '#D7193F'],
  butter: ['#FFE68A', '#171717', '#5E5223', '#D7193F'],
  poppink: ['#F8A1DC', '#171717', '#54304A', '#2020AC'],
  matcha: ['#D9E7AE', '#103E46', '#3F5F49', '#C2410C'],
  midnight: ['#101322', '#F5F2E7', '#9A9DB4', '#DAFF46'],
  tangerine: ['#FF6735', '#101322', '#4A1C0C', '#FFFFFF'],
  ultramarine: ['#2020AC', '#F5F2E7', '#B9B9EE', '#DAFF46'],
  cherry: ['#780D29', '#FDE7EE', '#E9A8BA', '#FFE68A'],
  ocean: ['#103E46', '#E6F2EF', '#93B8B5', '#FFB86B'],
  romance: ['#FAD1DD', '#3D1F2A', '#7A4A5A', '#2745EF'],
  paper: ['#FFFFFF', '#111111', '#5E5E5E', '#E8431A'],
};

// ── картинка-снимок с обрезкой и подсветкой ──
// src: файл; W,H: размер в тех же единицах, что crop/hl; crop: [x,y,w,h]; hl: [x,y,w,h]; tag: подпись у подсветки
function shot({ src, W, H, crop = [0, 0, W, H], hl, tag, side = 'bottom', maxW = 936, maxH = 700, round = false }) {
  const [cx, cy, cw, ch] = crop, s = Math.min(maxW / cw, maxH / ch);
  let ring = '', dim = '';
  if (hl) {
    const pad = 12, [hx, hy, hw, hh] = hl;
    const x = (hx - cx) * s - pad, y = (hy - cy) * s - pad, w = hw * s + pad * 2, h = hh * s + pad * 2, pos = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
    dim = `<div class="dim${round ? ' round' : ''}" style="${pos}"></div>`;
    ring = `<div class="ring${round ? ' round' : ''}" style="${pos}">${tag ? `<span class="tag ${side}">${tag}</span>` : ''}</div>`;
  }
  return `<div class="shot" style="width:${cw * s}px;height:${ch * s}px"><div class="clip"><img src="${url(src)}" style="width:${W * s}px;left:${-cx * s}px;top:${-cy * s}px">${dim}</div>${ring}</div>`;
}
const app = (name, crop, tag, side, extra = {}) => shot({ src: `shots/${name}.png`, W: 1280, H: 800, crop, hl: meta[name].hl, tag, side, ...extra });

// ── нарисованные схемы (помечены «схема») ──
const tgWin = (title, body) => `<div class="tg"><div class="tgt">${title}</div>${body}</div>`;
const box = (t, on) => `<div class="cb"><i class="${on ? 'on' : ''}"></i>${t}</div>`;
const radio = (t, on) => `<div class="cb"><i class="r${on ? ' on' : ''}"></i>${t}</div>`;
const fileIcon = (name, cls = '') => `<div class="file ${cls}"><div class="doc"><b>${name.split('.').pop().toUpperCase()}</b></div><span>${name}</span></div>`;
const schema = '<div class="schema">схема</div>';

const steps = [];
const step = (pal, title, sub, pic, foot = '') => steps.push({ pal, title, sub, pic, foot });
const tagM = (name, color) => `<span class="mtag" style="--m:${color}">${name}</span>`;
const TG = tagM('Telegram', '#2AABEE'), WA = tagM('WhatsApp', '#25D366'), VK = tagM('ВКонтакте', '#0077FF'), IG = tagM('Instagram · Messenger', '#E1306C');
// телефон (схема): шапка + пункты
const phone = (head, rows) => `<div class="ph"><div class="phh">${head}</div>${rows}</div>`;
const prow = (t, hl, tag, side = 'right') => `<div class="pr${hl ? ' hl' : ''}">${t}${hl && tag ? `<span class="tag ${side}">${tag}</span>` : ''}</div>`;
// окно браузера (схема)
const browser = (urlText, body) => `<div class="br"><div class="brb"><i></i><i></i><i></i><span>${urlText}</span></div><div class="brc">${body}</div></div>`;

// 1–2. Скачать страницу
step('electric', 'Открой страницу и нажми на between-us.html', REPO,
  shot({ src: 'img/gh-repo.png', W: 1861, H: 1220, crop: [0, 720, 900, 500], hl: [60, 1045, 330, 72], tag: 'нажми сюда', side: 'right' }),
  'Это страница на GitHub. Регистрироваться не нужно.');
step('acid', 'Нажми на стрелку вниз', 'Она справа, над текстом. Файл сохранится в «Загрузки»',
  shot({ src: 'img/gh-download.png', W: 1238, H: 1015, crop: [360, 0, 878, 700], hl: [972, 156, 58, 58], tag: 'скачать', side: 'bottom', round: true }),
  'Внутри страницы много непонятного текста — это нормально, читать его не нужно.');
// 3. Какой мессенджер
step('swiss', 'Выгрузи переписку из своего мессенджера', 'Можно из нескольких сразу — потом загрузишь все файлы вместе',
  `<div class="mgrid">
   ${[['Telegram', '#2AABEE', 'компьютер', 'result.json', 'шаги 4–6'], ['WhatsApp', '#25D366', 'телефон', '.txt или .zip', 'шаг 7'], ['ВКонтакте', '#0077FF', 'сайт vk.com', 'архив .zip', 'шаг 8'],
      ['Instagram', '#E1306C', 'приложение', 'архив .zip', 'шаг 9'], ['Messenger', '#0A7CFF', 'Facebook', 'архив .zip', 'шаг 9'], ['Другие', '#777', 'Viber, Signal…', 'таблица .csv', 'см. README']]
     .map(([n, c, w, f, s]) => `<div class="mt" style="--m:${c}"><i></i><b>${n}</b><span>${w}</span><em>${f}</em><small>${s}</small></div>`).join('')}
   </div>`,
  'Нужен только твой мессенджер — остальные шаги просто пропусти.');
// 4–6. Telegram
step('midnight', `${TG}Нажми ⋮ → «Экспорт истории чата»`, 'В нужном чате, в Telegram Desktop на компьютере',
  shot({ src: 'img/tg-menu.png', W: 539, H: 738, hl: [4, 470, 508, 66], tag: 'вот этот пункт', side: 'top', maxH: 640 }),
  'С телефона нельзя. Нет программы — скачай на desktop.telegram.org и войди по QR-коду.');
step('poppink', `${TG}Сними галочки, выбери JSON`, 'Фото и видео не нужны, формат — «Машиночитаемый JSON»',
  `${tgWin('Экспорт истории чата', `${['Фотографии', 'Видеозаписи', 'Голосовые сообщения', 'Стикеры', 'Файлы'].map(t => box(t, false)).join('')}<div class="lbl" style="margin-top:14px">Формат</div>${radio('HTML', false)}<div class="hlbox">${radio('Машиночитаемый JSON', true)}<span class="tag bottom">обязательно JSON</span></div>`)}${schema}`,
  'С форматом HTML ничего не получится. Количество фото и голосовых всё равно посчитается.');
step('ultramarine', `${TG}«Экспортировать» → «Показать мои данные»`, 'Откроется папка с файлом result.json',
  `<div class="row2">${tgWin('Экспорт завершён', `<p class="tgp">Данные успешно экспортированы.</p><div class="tgb"><span class="pri hlbtn">Показать мои данные<span class="tag bottom">нажми</span></span></div>`)}
   <div class="arrow">→</div>
   <div class="folder"><div class="fh">ChatExport_2026-12-18</div><div class="fl">${fileIcon('result.json', 'hl')}</div></div></div>${schema}`,
  'Пишет «будет доступно через 24 часа»? Подтверди на телефоне и вернись позже.');
// 7. WhatsApp
step('matcha', `${WA}Экспорт чата → «Без медиафайлов»`, 'Android: ⋮ → Ещё. iPhone: нажми на имя вверху',
  `<div class="row2">${phone('Чат', `${prow('Поиск')}${prow('Обои')}${prow('Ещё ›')}${prow('Экспорт чата', true, 'нажми', 'bottom')}`)}
   <div class="arrow">→</div>
   ${phone('Экспорт чата', `<p class="php">Добавить медиафайлы?</p>${prow('Добавить медиафайлы')}${prow('Без медиафайлов', true, 'вот это', 'bottom')}`)}</div>${schema}`,
  'Отправь файл себе (почта, «Избранное» в Telegram) и сохрани на компьютер. Распаковывать .zip не нужно.');
// 8. ВКонтакте
step('butter', `${VK}Запроси архив с «Сообщениями»`, 'На сайте vk.com/data_protection',
  browser('vk.com/data_protection', `<div class="brt">Защита данных</div><p class="brp">Вы можете запросить архив с вашими данными.</p>
    <div class="brbtn hlbtn">Запросить архив<span class="tag right">1</span></div>
    <div class="brlist">${box('Профиль', false)}<div class="hlbox">${box('Сообщения', true)}<span class="tag right">2 · только это</span></div>${box('Фотографии', false)}${box('Музыка', false)}</div>`),
  'Архив готовится от часа до суток — ссылка придёт в уведомлении. Загружай .zip целиком.');
// 9. Instagram / Messenger
step('romance', `${IG}Скачай «Сообщения» в JSON`, 'Настройки → Центр аккаунтов → Ваша информация и разрешения',
  `<div class="row2">${phone('Скачать информацию', `${prow('Часть информации')}${prow('☑ Сообщения', true, 'отметь', 'bottom')}`)}
   <div class="arrow">→</div>
   ${phone('Параметры', `${prow('Период: всё время')}${prow('Формат: JSON', true, 'не HTML', 'bottom')}`)}</div>${schema}`,
  'Качество медиа — низкое. Когда архив будет готов, скачай .zip — распаковывать не нужно.');
// 10–15. Построить итоги
step('swiss', 'Открой between-us.html двумя щелчками', 'Он в папке «Загрузки». Откроется в браузере',
  `<div class="row2">${fileIcon('between-us.html', 'hl big')}<div class="arrow">→</div>${app('landing', [0, 0, 1280, 500], null, null, { maxW: 560, maxH: 400, hl: null })}</div>`,
  'Подойдёт Chrome, Edge, Firefox, Safari или Яндекс Браузер.');
step('cherry', 'Перетащи файлы в рамку и нажми «Перейти к анализу»', 'Можно несколько сразу: result.json, .txt, .zip',
  app('loaded', [640, 140, 640, 340], 'потом сюда', 'bottom'),
  'Переписка не загружается в интернет: странице это запрещено.');
step('ocean', 'Отметь себя', 'Один человек в двух мессенджерах? Нажми «Объединить»',
  app('people', [30, 75, 760, 265], 'это я', 'right', { hl: [52, 131, 420, 35] }),
  'Имя в таблице — это подпись в итогах. Можно поменять: «Дмитрий Орлов» → «Дима».');
step('lavender', 'Выбери, что анализируем', 'Один чат, человек во всех мессенджерах, группа или все сразу',
  app('scope', [40, 40, 640, 380], null, null, { hl: null }),
  'Ниже выбери тип отношений и нажми «Построить итоги».');
step('tangerine', 'Нажми «Смотреть историю» и листай', 'Стрелки ← → на клавиатуре или щелчок по краю экрана',
  app('shell', [0, 30, 760, 300], 'смотреть', 'bottom'),
  'Esc — закрыть. F — на весь экран.');
step('acid', 'Сохрани картинки', 'Вкладка «Презентация» → «Все кадры PNG»',
  app('export', [20, 300, 600, 130], 'скачать', 'bottom'),
  'Скачается архив. Открой его двумя щелчками — внутри картинки для Stories и Threads.');

const N = steps.length;
const cards = [];
const frame = (pal, num, body, foot, cls = '') => {
  const [bg, fg, mut, hl] = P[pal];
  return `<section class="card ${cls}" style="--bg:${bg};--fg:${fg};--mut:${mut};--hl:${hl}">
<header><span>инструкция</span><b>между нами</b><span>${num}</span></header>${body}
<footer><span>${foot}</span><span>${REPO}</span></footer></section>`;
};
cards.push(frame('swiss', `00/${N}`, `<div class="cover">
<div class="kick">инструкция в картинках</div>
<h1 class="logo">между<br>нами</h1>
<p class="lead">Итоги переписки из Telegram, WhatsApp, ВКонтакте, Instagram и Messenger — как истории в Instagram.</p>
<div class="need"><div><b>${N}</b><span>шагов</span></div><div><b>10</b><span>минут</span></div><div><b>0</b><span>программ ставить</span></div></div>
<p class="lock"><i></i>Переписка не уходит в интернет. Всё считается на твоём компьютере.</p>
</div>`, 'Понадобится компьютер. Шаги для чужих мессенджеров можно пропускать.'));
steps.forEach((s, i) => cards.push(frame(s.pal, `${String(i + 1).padStart(2, '0')}/${N}`,
  `<div class="top"><div class="num">${i + 1}</div><div class="tt"><h1>${s.title}</h1><p>${s.sub}</p></div></div><div class="pic">${s.pic}</div>`, s.foot)));
cards.push(frame('midnight', 'помощь', `<div class="faq">
<div class="kick">что-то не так?</div>
<div class="q"><b>«Не удалось» у файла</b><span>Telegram: выбран HTML — повтори шаг 5. Instagram/Facebook: нужен формат JSON.</span></div>
<div class="q"><b>«Через 24 часа»</b><span>Защита Telegram. Подтверди на телефоне и попробуй позже.</span></div>
<div class="q"><b>Спрашивает формат даты</b><span>WhatsApp пишет 03/04 — это 3 апреля или 4 марта? Нажми нужный вариант.</span></div>
<div class="q"><b>Нет режима «с человеком»</b><span>Сначала отметь себя на шаге 12.</span></div>
<div class="q"><b>Viber, Signal, iMessage</b><span>Напрямую пока нет. Таблицу .csv можно загрузить как «Другие».</span></div>
<div class="q"><b>Хочу просто посмотреть</b><span>На первом экране нажми «Демо: пара» или «Демо: друзья».</span></div>
</div>`, 'Готово? Поделись историей ♥'));

const fontCss = [['Inter Tight', 'inter'], ['Unbounded', 'unbounded'], ['JetBrains Mono', 'jbmono']].flatMap(([f, k]) => ['cyr', 'lat'].map(r =>
  `@font-face{font-family:'${f}';font-weight:400 900;src:url(file://${FONTS}/${k}-${r}.woff2) format('woff2');unicode-range:${r === 'cyr' ? 'U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116' : 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2190-21FF,U+2212,U+2215,U+2713,U+00D7'}}`)).join('\n');

const css = `${fontCss}
*{box-sizing:border-box}body{margin:0;background:#888;display:flex;flex-wrap:wrap;gap:30px;padding:30px;font-family:'Inter Tight',sans-serif}
.card{width:1080px;height:1350px;background:var(--bg);color:var(--fg);padding:56px 72px 48px;display:flex;flex-direction:column;position:relative;overflow:hidden}
header,footer{display:flex;justify-content:space-between;align-items:center;font-family:'JetBrains Mono',monospace;font-size:22px;text-transform:uppercase;letter-spacing:.06em}
header{padding-bottom:20px;border-bottom:4px solid var(--fg)}header b{font-family:'Inter Tight';font-weight:800;text-transform:none;letter-spacing:-.01em;font-size:26px}
footer{margin-top:auto;padding-top:20px;border-top:2px solid color-mix(in srgb,var(--fg) 35%,transparent);font-size:19px;text-transform:none;letter-spacing:0;color:var(--mut);gap:30px}
footer span:first-child{max-width:640px;line-height:1.3}footer span:last-child{white-space:nowrap}
.top{display:flex;gap:34px;align-items:flex-start;margin:40px 0 36px}
.num{font-family:Unbounded;font-weight:800;font-size:190px;line-height:.78;letter-spacing:-.06em;color:var(--hl);flex:none;min-width:150px}
.tt h1{font-family:'Inter Tight';font-weight:800;font-size:66px;line-height:1;letter-spacing:-.035em;margin:0 0 16px}
.tt p{font-size:32px;line-height:1.2;margin:0;color:var(--mut);font-weight:500}
.pic{flex:1;display:flex;align-items:center;justify-content:center;position:relative;min-height:0}
.shot{position:relative;overflow:visible;border-radius:16px;box-shadow:0 0 0 4px var(--fg),0 24px 60px rgba(0,0,0,.28);background:#fff}
.clip{position:absolute;inset:0;overflow:hidden;border-radius:16px}.clip img{position:absolute;max-width:none}
.dim{position:absolute;border-radius:18px;box-shadow:0 0 0 4000px rgba(0,0,0,.3)}.dim.round,.ring.round{border-radius:50%}
.ring{position:absolute;border:8px solid var(--hl);border-radius:18px;z-index:2}
.tag{position:absolute;background:var(--hl);color:${'#111'};font-weight:800;font-size:34px;letter-spacing:-.02em;padding:10px 22px;border-radius:999px;white-space:nowrap;box-shadow:0 8px 24px rgba(0,0,0,.3);z-index:3}
.tag::after{content:'';position:absolute;border:16px solid transparent}
.tag.bottom{top:calc(100% + 22px);left:50%;transform:translateX(-50%)}.tag.bottom::after{bottom:100%;left:50%;margin-left:-16px;border-bottom-color:var(--hl)}
.tag.top{bottom:calc(100% + 22px);left:50%;transform:translateX(-50%)}.tag.top::after{top:100%;left:50%;margin-left:-16px;border-top-color:var(--hl)}
.tag.right{left:calc(100% + 26px);top:50%;transform:translateY(-50%)}.tag.right::after{right:100%;top:50%;margin-top:-16px;border-right-color:var(--hl)}
.tag.left{right:calc(100% + 26px);top:50%;transform:translateY(-50%)}.tag.left::after{left:100%;top:50%;margin-top:-16px;border-left-color:var(--hl)}
.schema{position:absolute;right:0;bottom:0;font-family:'JetBrains Mono';font-size:18px;color:var(--mut);text-transform:uppercase;letter-spacing:.08em}
/* окно Telegram (схема) */
.tg{width:600px;background:#232a33;color:#e9eef3;border-radius:16px;padding:34px 40px 30px;box-shadow:0 24px 60px rgba(0,0,0,.35);font-size:30px}
.tgt{font-weight:700;font-size:34px;margin-bottom:22px}.tgp{margin:0 0 30px;color:#aeb8c2}
.lbl{color:#5fb0f0;font-weight:700;font-size:26px;margin:4px 0 10px}
.cb{display:flex;align-items:center;gap:20px;padding:9px 0}
.cb i{width:34px;height:34px;border:4px solid #7d8a96;border-radius:7px;flex:none;position:relative}
.cb i.on{background:#3a95e3;border-color:#3a95e3}.cb i.on::after{content:'';position:absolute;left:8px;top:2px;width:9px;height:17px;border:solid #fff;border-width:0 4px 4px 0;transform:rotate(45deg)}
.cb i.r{border-radius:50%}.cb i.r.on{background:none}.cb i.r.on::after{left:5px;top:5px;width:16px;height:16px;border:0;border-radius:50%;background:#3a95e3;transform:none}
.hlbox{position:relative;border:8px solid var(--hl);border-radius:16px;margin:4px -22px;padding:4px 14px}
.hlbox .tag.bottom{top:calc(100% + 26px)}
.tgb{display:flex;justify-content:flex-end;gap:36px;margin-top:26px;font-weight:700;font-size:26px;text-transform:uppercase;color:#5fb0f0}
.tgb .pri{color:#5fb0f0}.hlbtn{position:relative;outline:8px solid var(--hl);outline-offset:12px;border-radius:6px}
.hlbtn .tag{text-transform:none;font-size:34px}
.row2{display:flex;align-items:center;gap:34px}.row2 .tg{width:470px}
.arrow{font-family:Unbounded;font-weight:800;font-size:90px;color:var(--hl)}
.folder{background:#fff;color:#111;border-radius:16px;width:330px;box-shadow:0 24px 60px rgba(0,0,0,.3);overflow:hidden}
.fh{background:#e9e9ee;padding:14px 18px;font-size:20px;font-weight:700}.fl{padding:30px;display:flex;justify-content:center}
.file{display:flex;flex-direction:column;align-items:center;gap:12px;font-weight:700;font-size:26px;color:inherit}
.doc{width:110px;height:140px;background:#fff;border:4px solid #222;border-radius:6px 34px 6px 6px;display:flex;align-items:flex-end;justify-content:center;padding-bottom:16px;position:relative}
.doc b{background:#2745EF;color:#fff;font-size:20px;padding:3px 9px;border-radius:5px}
.file.hl .doc{outline:8px solid var(--hl);outline-offset:10px}
.file.big{color:var(--fg)}.file.big .doc{width:150px;height:190px}.file.big .doc b{font-size:24px}
.file.big span{font-size:32px;white-space:nowrap}
.dragwrap{position:relative}.drag{position:absolute;left:46%;top:44%;transform:rotate(-8deg);background:#fff;padding:16px 20px;border-radius:14px;box-shadow:0 20px 50px rgba(0,0,0,.35);z-index:4;color:#111}
.file.mini .doc{width:80px;height:100px}.file.mini .doc b{font-size:16px}.file.mini span{font-size:22px}
.devices{display:flex;gap:50px}
.dev{width:380px;height:470px;border-radius:24px;border:5px solid var(--fg);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;position:relative;font-size:30px}
.dev b{font-size:40px;font-weight:800;letter-spacing:-.02em}.dev span{color:var(--mut);font-weight:600}
.dev em{position:absolute;top:-34px;right:-34px;width:96px;height:96px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-style:normal;font-weight:900;font-size:64px;color:#fff;background:#D7193F}
.dev.yes{background:var(--fg);color:var(--bg)}.dev.yes span{color:color-mix(in srgb,var(--bg) 75%,var(--fg))}.dev.yes em{background:#1C9E5B}
.dev.no{opacity:.55}
.phone{width:110px;height:190px;border:8px solid currentColor;border-radius:22px;margin-bottom:18px}
.laptop{width:220px;height:140px;border:8px solid currentColor;border-radius:12px 12px 0 0;margin-bottom:30px;position:relative}
.laptop i{position:absolute;left:-36px;right:-36px;bottom:-26px;height:18px;background:currentColor;border-radius:0 0 10px 10px}
/* обложка и FAQ */
.cover,.faq{flex:1;display:flex;flex-direction:column;justify-content:center}
.kick{font-family:'JetBrains Mono';text-transform:uppercase;letter-spacing:.08em;font-size:26px;color:var(--mut);margin-bottom:26px}
.logo{font-family:Unbounded;font-weight:800;font-size:200px;line-height:.86;letter-spacing:-.06em;margin:0 0 40px}
.lead{font-size:46px;line-height:1.12;font-weight:600;letter-spacing:-.02em;margin:0 0 50px;max-width:860px}
.need{display:flex;gap:0;border-top:4px solid var(--fg);border-bottom:4px solid var(--fg);margin-bottom:46px}
.need div{flex:1;padding:24px 0;display:flex;flex-direction:column;gap:6px}.need div+div{border-left:2px solid var(--fg);padding-left:30px}
.need b{font-family:Unbounded;font-weight:800;font-size:96px;line-height:1;color:var(--hl);letter-spacing:-.05em}.need span{font-size:28px;font-weight:600}
.lock{display:flex;gap:22px;align-items:center;font-size:32px;font-weight:600;margin:0;line-height:1.2}
.lock i{width:44px;height:36px;background:var(--fg);border-radius:6px;flex:none;position:relative;margin-top:14px}
.lock i::before{content:'';position:absolute;left:8px;top:-24px;width:28px;height:28px;border:6px solid var(--fg);border-bottom:0;border-radius:16px 16px 0 0;box-sizing:border-box}
.faq .q{display:grid;grid-template-columns:330px 1fr;gap:30px;padding:26px 0;border-top:2px solid color-mix(in srgb,var(--fg) 30%,transparent);font-size:30px;line-height:1.22}
.faq .q b{font-weight:800;color:var(--hl);font-size:34px;letter-spacing:-.02em}

.tt h1 .mtag{display:table;margin-bottom:14px}
.mtag{font-family:'JetBrains Mono';font-size:24px;font-weight:700;letter-spacing:.02em;text-transform:uppercase;padding:6px 16px 6px 40px;border-radius:999px;background:var(--fg);color:var(--bg);position:relative}
.mtag::before{content:'';position:absolute;left:16px;top:50%;width:14px;height:14px;margin-top:-7px;border-radius:50%;background:var(--m)}
.mgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:22px;width:100%}
.mt{border:4px solid var(--fg);border-radius:20px;padding:26px 24px;display:flex;flex-direction:column;gap:8px;position:relative;min-height:250px}
.mt i{width:44px;height:44px;border-radius:50%;background:var(--m);margin-bottom:8px}
.mt b{font-size:36px;font-weight:800;letter-spacing:-.02em}.mt span{font-size:24px;color:var(--mut);font-weight:600}
.mt em{font-style:normal;font-family:'JetBrains Mono';font-size:22px;font-weight:700;margin-top:auto;background:color-mix(in srgb,var(--m) 22%,transparent);padding:4px 10px;border-radius:8px;align-self:flex-start}
.mt small{font-size:20px;font-weight:700;color:var(--hl);text-transform:uppercase;letter-spacing:.05em}
.ph{width:380px;background:#1f2328;color:#eef1f4;border-radius:40px;padding:30px 22px 40px;box-shadow:0 0 0 10px #0b0d10,0 24px 60px rgba(0,0,0,.35);font-size:28px}
.phh{font-weight:800;font-size:30px;padding:6px 12px 18px;border-bottom:2px solid #3a3f46;margin-bottom:10px}
.php{color:#aab2bb;margin:6px 12px 14px;font-size:25px}
.pr{padding:18px 14px;border-radius:12px;position:relative}
.pr.hl{outline:8px solid var(--hl);outline-offset:2px;background:#2b3138;font-weight:700}
.pr .tag{font-size:30px}
.br{width:860px;background:#fff;color:#111;border-radius:16px;overflow:visible;box-shadow:0 0 0 4px var(--fg),0 24px 60px rgba(0,0,0,.3)}
.brb{display:flex;align-items:center;gap:10px;padding:16px 20px;background:#ececf0;border-radius:16px 16px 0 0}
.brb i{width:16px;height:16px;border-radius:50%;background:#c9c9cf}.brb span{margin-left:16px;flex:1;background:#fff;border-radius:10px;padding:8px 18px;font-family:'JetBrains Mono';font-size:22px}
.brc{padding:30px 40px 40px;font-size:28px}.brt{font-size:38px;font-weight:800;margin-bottom:8px}.brp{color:#555;margin:0 0 26px}
.brbtn{display:inline-block;background:#2b6fe0;color:#fff;font-weight:700;padding:14px 26px;border-radius:12px;position:relative;margin-bottom:26px}
.brlist{width:420px}.br .cb i{border-color:#9aa}.br .hlbox{margin:4px -18px}
`;
const html = `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><style>${css}</style></head><body>${cards.join('\n')}</body></html>`;
fs.writeFileSync(path.join(G, 'cards.html'), html);

(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1200, height: 1500 } });
  await p.goto(url('cards.html')); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
  const els = await p.$$('.card');
  for (let i = 0; i < els.length; i++) await els[i].screenshot({ path: path.join(OUT, String(i).padStart(2, '0') + '.png') });
  // проверка: ничего не вылезает за карточку
  const bad = await p.evaluate(() => [...document.querySelectorAll('.card')].map((c, i) => { const r = c.getBoundingClientRect(); const o = [...c.querySelectorAll('.pic,.top,.cover,.faq,footer')].filter(e => { const q = e.getBoundingClientRect(); return q.bottom > r.bottom - 40 || q.right > r.right + 1; }).map(e => e.className); return o.length ? i + ':' + o : null; }).filter(Boolean));
  console.log(els.length, 'cards; overflow:', bad);
  await b.close();
})();
