// ═══════════════════════════ Linguistics: stemming ═══════════════════════════
// Стеммер Snowball для русского языка (алгоритм М. Портера, snowballstem.org).
// Объединяет словоформы: «котик», «котика», «котику» → «котик». Это не полноценная лемматизация,
// но работает локально и без словарей. В интерфейсе показывается самая частая форма группы.

const RU_VOW = 'аеиоуыэюя';
const PG1 = ['вшись', 'вши', 'в'], PG2 = ['ившись', 'ывшись', 'ивши', 'ывши', 'ив', 'ыв'];
const ADJ = ['ими', 'ыми', 'его', 'ого', 'ему', 'ому', 'ее', 'ие', 'ые', 'ое', 'ей', 'ий', 'ый', 'ой', 'ем', 'им', 'ым', 'ом',
  'их', 'ых', 'ую', 'юю', 'ая', 'яя', 'ою', 'ею'];
const PART1 = ['ем', 'нн', 'вш', 'ющ', 'щ'], PART2 = ['ивш', 'ывш', 'ующ'];
const REFL = ['ся', 'сь'];
const VERB1 = ['ла', 'на', 'ете', 'йте', 'ли', 'й', 'л', 'ем', 'н', 'ло', 'но', 'ет', 'ют', 'ны', 'ть', 'ешь', 'нно'];
const VERB2 = ['ила', 'ыла', 'ена', 'ейте', 'уйте', 'ите', 'или', 'ыли', 'ей', 'уй', 'ил', 'ыл', 'им', 'ым', 'ен', 'ило', 'ыло',
  'ено', 'ят', 'ует', 'уют', 'ит', 'ыт', 'ены', 'ить', 'ыть', 'ишь', 'ую', 'ю'];
const NOUN = ['иями', 'ями', 'ами', 'ией', 'иям', 'ием', 'иях', 'ев', 'ов', 'ие', 'ье', 'еи', 'ии', 'ей', 'ой', 'ий', 'ям', 'ем',
  'ам', 'ом', 'ах', 'ях', 'ию', 'ью', 'ия', 'ья', 'а', 'е', 'и', 'й', 'о', 'у', 'ы', 'ь', 'ю', 'я'];

// Находит самое длинное окончание из обеих групп; для первой группы перед окончанием должна быть «а» или «я».
function among(s, g1, g2) {
  let best = null, isG1 = false;
  for (const e of g1) if (s.endsWith(e) && (!best || e.length > best.length)) { best = e; isG1 = true; }
  for (const e of g2) if (s.endsWith(e) && (!best || e.length > best.length)) { best = e; isG1 = false; }
  if (!best) return null;
  if (isG1) { const c = s[s.length - best.length - 1]; if (c !== 'а' && c !== 'я') return null; }
  return s.slice(0, s.length - best.length);
}

const STEM_CACHE = new Map();
function stem(word) {
  let w = word.replace(/ё/g, 'е');
  if (!/^[а-я-]+$/.test(w) || w.length < 3) return w;
  const cached = STEM_CACHE.get(w);
  if (cached) return cached;
  let rvI = w.length;
  for (let i = 0; i < w.length; i++) if (RU_VOW.includes(w[i])) { rvI = i + 1; break; }
  let r1 = w.length, r2 = w.length;
  for (let i = 1; i < w.length; i++) if (!RU_VOW.includes(w[i]) && RU_VOW.includes(w[i - 1])) { r1 = i + 1; break; }
  for (let i = r1 + 1; i < w.length; i++) if (!RU_VOW.includes(w[i]) && RU_VOW.includes(w[i - 1])) { r2 = i + 1; break; }
  const pre = w.slice(0, rvI);
  let rv = w.slice(rvI);
  // шаг 1
  let r = among(rv, PG1, PG2);
  if (r !== null) rv = r;
  else {
    r = among(rv, [], REFL); if (r !== null) rv = r;
    r = among(rv, [], ADJ);
    if (r !== null) { rv = r; const p = among(rv, PART1, PART2); if (p !== null) rv = p; }
    else {
      r = among(rv, VERB1, VERB2);
      if (r !== null) rv = r;
      else { r = among(rv, [], NOUN); if (r !== null) rv = r; }
    }
  }
  // шаг 2
  if (rv.endsWith('и')) rv = rv.slice(0, -1);
  // шаг 3: словообразовательные окончания в R2
  let full = pre + rv;
  for (const e of ['ость', 'ост']) if (full.endsWith(e) && full.length - e.length >= r2) { full = full.slice(0, -e.length); break; }
  rv = full.slice(pre.length);
  // шаг 4
  if (rv.endsWith('нн')) rv = rv.slice(0, -1);
  else {
    const s2 = among(rv, [], ['ейше', 'ейш']);
    if (s2 !== null) { rv = s2; if (rv.endsWith('нн')) rv = rv.slice(0, -1); }
    else if (rv.endsWith('ь')) rv = rv.slice(0, -1);
  }
  const out = pre + rv;
  if (STEM_CACHE.size < 300000) STEM_CACHE.set(w, out);
  return out;
}
