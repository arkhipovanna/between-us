// ═══════════════════════════ ZIP (без библиотек) ═══════════════════════════
// Читает оглавление архива и распаковывает только нужные текстовые файлы (переписку), медиа не трогает.
// Распаковка — встроенным в браузер DecompressionStream('deflate-raw'). Защита от архивных бомб:
// лимиты на число записей, размер файла, общий объём и коэффициент сжатия; поток обрывается,
// если данных больше, чем заявлено в заголовке.

const ZIP_LIMITS = { entries: 200000, fileBytes: 512 * 1024 * 1024, totalBytes: 1536 * 1024 * 1024, ratio: 400, ratioMinBytes: 20 * 1024 * 1024 };

// src: File/Blob (браузер) или Uint8Array (тесты)
function zipSource(src) {
  if (src instanceof Uint8Array) return { size: src.length, read: async (a, b) => src.subarray(a, b) };
  return { size: src.size, read: async (a, b) => new Uint8Array(await src.slice(a, b).arrayBuffer()) };
}
const u16 = (b, o) => b[o] | (b[o + 1] << 8);
const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
function decodeName(bytes, utf8) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch (e) { /* не UTF-8 */ }
  try { return new TextDecoder(utf8 ? 'utf-8' : 'ibm866').decode(bytes); } catch (e) { return String.fromCharCode(...bytes); }
}

async function openZip(file) {
  const S = zipSource(file);
  if (S.size < 22) throw new Error('Архив повреждён: слишком маленький файл.');
  const tailLen = Math.min(S.size, 65557), tail = await S.read(S.size - tailLen, S.size);
  let eo = -1;
  for (let i = tail.length - 22; i >= 0; i--) if (u32(tail, i) === 0x06054b50) { eo = i; break; }
  if (eo < 0) throw new Error('Это не ZIP-архив или он повреждён (нет оглавления).');
  const count = u16(tail, eo + 10), cdSize = u32(tail, eo + 12), cdOff = u32(tail, eo + 16);
  if (count === 0xffff || cdOff === 0xffffffff) throw new Error('Архив в формате ZIP64 (больше 4 ГБ) не поддерживается. Распакуйте его и добавьте папку.');
  if (count > ZIP_LIMITS.entries) throw new Error(`В архиве слишком много файлов (${count}).`);
  if (cdOff + cdSize > S.size) throw new Error('Архив повреждён: оглавление за пределами файла.');
  const cd = await S.read(cdOff, cdOff + cdSize), entries = [];
  let p = 0;
  for (let i = 0; i < count && p + 46 <= cd.length; i++) {
    if (u32(cd, p) !== 0x02014b50) throw new Error('Архив повреждён: неверная запись оглавления.');
    const flags = u16(cd, p + 8), method = u16(cd, p + 10), csize = u32(cd, p + 20), usize = u32(cd, p + 24);
    const nlen = u16(cd, p + 28), xlen = u16(cd, p + 30), clen = u16(cd, p + 32), off = u32(cd, p + 42);
    const name = decodeName(cd.subarray(p + 46, p + 46 + nlen), flags & 0x800).replace(/\\/g, '/');
    p += 46 + nlen + xlen + clen;
    if (name.endsWith('/')) continue;
    // путь из архива используется только как метка: никаких записей на диск и переходов
    entries.push({ name, method, csize, usize, off, enc: !!(flags & 1) });
  }
  let used = 0;
  return {
    entries, size: S.size,
    async read(entry) {
      if (entry.enc) throw new Error(`Файл ${entry.name} зашифрован паролем.`);
      if (entry.usize > ZIP_LIMITS.fileBytes) throw new Error(`Файл ${entry.name} слишком большой для обработки (${Math.round(entry.usize / 1048576)} МБ).`);
      if (entry.usize > ZIP_LIMITS.ratioMinBytes && entry.usize / Math.max(1, entry.csize) > ZIP_LIMITS.ratio) throw new Error(`Файл ${entry.name} подозрительно сильно сжат — похоже на архивную бомбу. Пропускаю.`);
      if (used + entry.usize > ZIP_LIMITS.totalBytes) throw new Error('Превышен общий лимит распаковки для этого архива.');
      const lh = await S.read(entry.off, entry.off + 30);
      if (u32(lh, 0) !== 0x04034b50) throw new Error(`Архив повреждён: ${entry.name}.`);
      const start = entry.off + 30 + u16(lh, 26) + u16(lh, 28);
      const raw = await S.read(start, start + entry.csize);
      let out;
      if (entry.method === 0) out = raw;
      else if (entry.method === 8) out = await inflateRaw(raw, entry.usize);
      else throw new Error(`Метод сжатия ${entry.method} не поддерживается (${entry.name}).`);
      used += out.length;
      return out;
    },
  };
}

async function inflateRaw(bytes, expected) {
  if (typeof DecompressionStream === 'undefined') throw new Error('Браузер не умеет распаковывать ZIP. Обновите браузер или распакуйте архив и добавьте папку.');
  const ds = new DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  writer.write(bytes).catch(() => {}); writer.close().catch(() => {});
  const reader = ds.readable.getReader(), chunks = [];
  let n = 0;
  const cap = expected + 1024;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.length;
    if (n > cap) { reader.cancel().catch(() => {}); throw new Error('Распакованные данные больше заявленного размера — архив повреждён или опасен.'); }
    chunks.push(value);
  }
  const out = new Uint8Array(n); let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}

// Текст из байтов: UTF-8 (с BOM или без), иначе Windows-1251 (архивы ВКонтакте), иначе UTF-16.
function decodeText(bytes, hint) {
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  if (hint === 'windows-1251') return new TextDecoder('windows-1251').decode(bytes);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^\uFEFF/, ''); } catch (e) { /* не UTF-8 */ }
  const head = new TextDecoder('latin1').decode(bytes.subarray(0, 2048));
  const m = /charset=["']?([\w-]+)/i.exec(head);
  try { return new TextDecoder(m ? m[1].toLowerCase() : 'windows-1251').decode(bytes); } catch (e) { return new TextDecoder('windows-1251').decode(bytes); }
}
