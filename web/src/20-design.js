// ═══════════════════════════ Design System ═══════════════════════════
// Палитры, режимы оформления, форматы, автоподгон текста, проверка переполнения.
// Палитра: bg — фон, fg — текст, mut — второстепенный текст, a/b — цвета участников, c — акцент.
// Тесты проверяют контраст: fg/bg ≥ 4.5, mut/bg ≥ 3, a и b к фону ≥ 2.2 (крупная графика; плюс у участников разные формы маркеров).

const PALETTES = {
  swiss: { name: 'Swiss Editorial', bg: '#F5F2E7', fg: '#141414', mut: '#5B5850', a: '#2745EF', b: '#F04B2B', c: '#141414' },
  paper: { name: 'Бумага', bg: '#FFFFFF', fg: '#111111', mut: '#5E5E5E', a: '#2B3BE6', b: '#E8431A', c: '#111111' },
  ink: { name: 'Типография', bg: '#141414', fg: '#F5F2E7', mut: '#A9A59A', a: '#7380FF', b: '#F5653E', c: '#F5F2E7' },
  electric: { name: 'Electric Blue', bg: '#203DDB', fg: '#FFFFFF', mut: '#C9D0FF', a: '#DAFF46', b: '#FFB3D1', c: '#DAFF46' },
  cherry: { name: 'Cherry Love', bg: '#780D29', fg: '#FDE7EE', mut: '#E9A8BA', a: '#FFFFFF', b: '#FF8A5C', c: '#FAD1DD' },
  acid: { name: 'Acid Green', bg: '#DAFF46', fg: '#101322', mut: '#3C4420', a: '#2020AC', b: '#B0124A', c: '#101322' },
  lavender: { name: 'Digital Lavender', bg: '#CEC3FA', fg: '#171717', mut: '#47405E', a: '#2020AC', b: '#A3123F', c: '#171717' },
  midnight: { name: 'Midnight', bg: '#101322', fg: '#F5F2E7', mut: '#9A9DB4', a: '#7380FF', b: '#F5653E', c: '#DAFF46' },
  tangerine: { name: 'Tangerine', bg: '#FF6735', fg: '#101322', mut: '#4A1C0C', a: '#101322', b: '#FFF2E0', c: '#101322' },
  romance: { name: 'Soft Romance', bg: '#FAD1DD', fg: '#3D1F2A', mut: '#7A4A5A', a: '#780D29', b: '#2745EF', c: '#780D29' },
  mono: { name: 'Monochrome', bg: '#171717', fg: '#F5F5F5', mut: '#A3A3A3', a: '#F5F5F5', b: '#8C8C8C', c: '#F5F5F5' },
  monolight: { name: 'Monochrome светлый', bg: '#F2F2F2', fg: '#171717', mut: '#5C5C5C', a: '#171717', b: '#7A7A7A', c: '#171717' },
  matcha: { name: 'Matcha', bg: '#D9E7AE', fg: '#103E46', mut: '#3F5F49', a: '#103E46', b: '#B23A0E', c: '#103E46' },
  butter: { name: 'Butter Yellow', bg: '#FFE68A', fg: '#171717', mut: '#5E5223', a: '#2020AC', b: '#C2184A', c: '#171717' },
  burgundy: { name: 'Retro Burgundy', bg: '#522D38', fg: '#FAD1DD', mut: '#D29AAA', a: '#FFE68A', b: '#FF9EC1', c: '#FFE68A' },
  ultramarine: { name: 'Ultramarine', bg: '#2020AC', fg: '#F5F2E7', mut: '#B9B9EE', a: '#DAFF46', b: '#F8A1DC', c: '#DAFF46' },
  ocean: { name: 'Ocean', bg: '#103E46', fg: '#E6F2EF', mut: '#93B8B5', a: '#D9E7AE', b: '#FF8A5C', c: '#D9E7AE' },
  sunny: { name: 'Friendship Sun', bg: '#FFB443', fg: '#1E1300', mut: '#5A3A08', a: '#1E1300', b: '#8A0E24', c: '#1E1300' },
  squad: { name: 'Squad Red', bg: '#A3171B', fg: '#FFF6EA', mut: '#FFD6CC', a: '#FFE68A', b: '#9FE6FF', c: '#FFE68A' },
  forest: { name: 'Family Forest', bg: '#1F3B2C', fg: '#F3EEDD', mut: '#B5C2A8', a: '#F6C76B', b: '#F49A84', c: '#F6C76B' },
  cosmos: { name: 'Social Universe', bg: '#130B33', fg: '#EDE9FF', mut: '#A49BD1', a: '#7CF0D3', b: '#FF8BD0', c: '#FFE68A' },
  archive: { name: 'Digital Archive', bg: '#E9E1CF', fg: '#2B2418', mut: '#6B604B', a: '#1E5B87', b: '#A8441B', c: '#2B2418' },
  retro: { name: 'Retro Teal', bg: '#0A4F4C', fg: '#FDF3DC', mut: '#C4E3DA', a: '#FFC85C', b: '#FFB8A3', c: '#FFC85C' },
  poppink: { name: 'Pop Pink', bg: '#F8A1DC', fg: '#171717', mut: '#54304A', a: '#2020AC', b: '#780D29', c: '#171717' },
};
const MODES = {
  multicolor: { name: 'Multicolor', pal: ['swiss', 'electric', 'acid', 'cherry', 'lavender', 'midnight', 'tangerine', 'romance', 'ultramarine', 'butter', 'ocean', 'poppink', 'matcha', 'burgundy', 'ink'] },
  editorial: { name: 'Editorial', pal: ['swiss', 'paper', 'ink'] },
  romantic: { name: 'Romantic', pal: ['cherry', 'romance', 'burgundy', 'poppink'] },
  acid: { name: 'Acid', pal: ['acid', 'electric', 'ultramarine', 'tangerine'] },
  dark: { name: 'Dark', pal: ['midnight', 'ink', 'ocean', 'burgundy'] },
  monochrome: { name: 'Monochrome', pal: ['mono', 'monolight'] },
  pastel: { name: 'Pastel', pal: ['lavender', 'romance', 'butter', 'matcha'] },
  friendship: { name: 'Friendship', pal: ['sunny', 'butter', 'poppink', 'electric', 'matcha', 'tangerine'] },
  squad: { name: 'Squad', pal: ['squad', 'acid', 'ink', 'electric', 'butter'] },
  family: { name: 'Family', pal: ['forest', 'archive', 'matcha', 'butter', 'burgundy'] },
  universe: { name: 'Social Universe', pal: ['cosmos', 'midnight', 'ultramarine', 'ocean', 'lavender'] },
  archive: { name: 'Digital Archive', pal: ['archive', 'paper', 'ink', 'swiss'] },
  retro: { name: 'Retro', pal: ['retro', 'burgundy', 'butter', 'tangerine'] },
  custom: { name: 'Своя палитра', pal: ['custom'] },
};
const FORMATS = {
  '916': { name: 'Stories 9:16', w: 1080, h: 1920, sizes: [[1080, 1920], [2160, 3840]] },
  '11': { name: 'Квадрат 1:1', w: 1080, h: 1080, sizes: [[1080, 1080], [2160, 2160]] },
  '45': { name: 'Пост 4:5', w: 1080, h: 1350, sizes: [[1080, 1350], [2160, 2700]] },
  '169': { name: 'Экран 16:9', w: 1920, h: 1080, sizes: [[1920, 1080], [3840, 2160]] },
};
const COMPOSITIONS = { auto: 'Как задумано', center: 'По центру', mirror: 'Зеркально' };
const SHAPES = ['●', '■', '▲', '◆', '★', '✚', '⬟'];

let CUSTOM_PALETTE = { name: 'Своя', bg: '#F5F2E7', fg: '#141414', mut: '#5B5850', a: '#2745EF', b: '#F04B2B', c: '#141414' };
const palette = id => (id === 'custom' ? CUSTOM_PALETTE : PALETTES[id] || PALETTES.swiss);
const palStyle = p => `--bg:${p.bg};--fg:${p.fg};--mut:${p.mut};--pa:${p.a};--pb:${p.b};--ac:${p.c}`;

// Цвет и форма участника i в палитре: первые двое — a и b, остальные — оттенки текста.
function personVar(i) { return i === 0 ? 'var(--pa)' : i === 1 ? 'var(--pb)' : i === 2 ? 'var(--fg)' : `color-mix(in srgb, var(--fg) ${Math.max(28, 58 - (i - 3) * 12)}%, var(--bg))`; }

// Назначает палитры кадрам: в мультицвете соседние кадры не повторяются, предпочтения кадра учитываются.
function assignPalettes(items, mode) {
  const list = (MODES[mode] || MODES.multicolor).pal;
  let prev = null, k = 0;
  return items.map(it => {
    if (it.pal && (PALETTES[it.pal] || it.pal === 'custom')) { prev = it.pal; return it.pal; }
    let pick = null;
    const prefs = (it.prefer || []).filter(p => list.includes(p));
    for (const p of prefs) if (p !== prev) { pick = p; break; }
    if (!pick) { for (let j = 0; j < list.length; j++) { const p = list[(k + j) % list.length]; if (p !== prev) { pick = p; k = (k + j + 1) % list.length; break; } } }
    prev = pick || list[0];
    return prev;
  });
}

// Автоподгон: уменьшает [data-fit] шрифты, пока кадр не перестанет переполняться.
function fitFrame(fr) {
  const fits = [...fr.querySelectorAll('[data-fit]')];
  fits.forEach(el => { if (!el.dataset.fs) el.dataset.fs = parseFloat(getComputedStyle(el).fontSize); el.style.fontSize = el.dataset.fs + 'px'; });
  const body = fr.querySelector('.fb') || fr;
  // переполнение: прокрутка или блок, вылезший за край тела кадра (бывает при выравнивании по центру)
  const over = () => {
    if (body.scrollHeight > body.clientHeight + 1 || fr.scrollHeight > fr.clientHeight + 1) return true;
    const br = body.getBoundingClientRect(), sc = br.height / body.offsetHeight || 1;
    for (const el of body.querySelectorAll(':scope > *, :scope > * > *')) { const e = el.getBoundingClientRect(); if (e.height && (e.top < br.top - 2 * sc || e.bottom > br.bottom + 2 * sc)) return true; }
    return false;
  };
  for (let it = 0; it < 40; it++) {
    let bad = false;
    for (const el of fits) {
      if (el.scrollWidth > el.clientWidth + 1) { el.style.fontSize = (parseFloat(el.style.fontSize) * 0.92) + 'px'; bad = true; }
    }
    if (over()) {
      for (const el of fits) el.style.fontSize = (parseFloat(el.style.fontSize) * 0.94) + 'px';
      bad = true;
    }
    if (!bad) break;
  }
  // если текст уже мелкий, а график всё ещё не помещается — уменьшаем график
  const viz = fr.querySelector('.viz');
  if (viz) {
    viz.style.zoom = ''; viz.style.width = ''; viz.style.alignSelf = ''; viz.style.justifySelf = '';
    // графики с пропорциями (плёнка, точки, диаграмма Венна) уменьшаются по ширине, с фиксированной высотой — масштабом
    for (let w = 94; w >= 50 && over(); w -= 6) { viz.style.width = w + '%'; viz.style.alignSelf = 'center'; viz.style.justifySelf = 'center'; }
    if (over()) { viz.style.width = ''; for (let z = 0.94; z > 0.5 && over(); z -= 0.06) viz.style.zoom = z.toFixed(2); }
  }
}
// Проверка переполнения: элементы за краями кадра.
function overflowOf(fr) {
  const r = fr.getBoundingClientRect(), sc = r.width / fr.offsetWidth || 1, bad = [];
  const body = fr.querySelector('.fb');
  if (fr.scrollHeight > fr.clientHeight + 2 || fr.scrollWidth > fr.clientWidth + 2 || (body && body.scrollHeight > body.clientHeight + 2)) bad.push('содержимое не помещается');
  const br = body ? body.getBoundingClientRect() : r;
  for (const el of fr.querySelectorAll('.fb *')) {
    const e = el.getBoundingClientRect();
    if (!e.width || !e.height) continue;
    // внутри блока с overflow:hidden лишнее всё равно обрезается — проверяем сам блок
    const clip = el.parentElement && el.parentElement.closest('.fb .big, .fb [data-clip]');
    if (clip) continue;
    if (e.right > br.right + 2 * sc || e.bottom > br.bottom + 2 * sc || e.left < br.left - 2 * sc || e.top < br.top - 2 * sc) { bad.push((el.textContent || el.className || el.tagName).trim().slice(0, 40)); if (bad.length > 3) break; }
  }
  return bad;
}
