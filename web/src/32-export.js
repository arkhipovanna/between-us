// ═══════════════════════════ Export ═══════════════════════════
// PNG / ZIP / PDF / HTML-презентация / дашборд / JSON / CSV / WebM. Всё создаётся в браузере.
// В экспорт попадают только готовые кадры и агрегаты — не исходная переписка.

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
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
// латиница: некоторые браузеры сбрасывают кириллическое имя скачиваемого файла в «download»
const exportName = (ext, suffix = '') => `between-us-${state.M ? state.M.yearLbl : 'export'}${suffix}`.replace(/[\u2012-\u2015]/g, '-').replace(/[^\w.-]+/g, '_') + '.' + ext;

// Кадр в натуральную величину вне экрана — для картинок, видео и проверки переполнения.
function offscreen() {
  let h = document.getElementById('offscreen');
  if (!h) { h = document.createElement('div'); h.id = 'offscreen'; h.setAttribute('aria-hidden', 'true'); document.body.append(h); }
  return h;
}
function renderNatural(html) {
  const h = offscreen(); h.innerHTML = html;
  const fr = h.firstElementChild; fitFrame(fr);
  return fr;
}
// Проверка переполнения по всем кадрам; возвращает [{i, title, problems}].
function checkOverflow(slides) {
  const out = [];
  slides.forEach((s, i) => { const fr = renderNatural(s.html); const p = overflowOf(fr); if (p.length) out.push({ i, title: s.title, problems: p }); });
  offscreen().innerHTML = '';
  return out;
}

const fontCSS = () => (document.getElementById('fontcss') || {}).textContent || '';
async function frameBlob(fr, W, H, safe) {
  const w = fr.offsetWidth, h = fr.offsetHeight;
  const ratio = W / w;
  return htmlToImage.toBlob(fr, { width: w, height: h, pixelRatio: safe ? Math.min(ratio, 1) : ratio, canvasWidth: w, canvasHeight: h,
    fontEmbedCSS: fontCSS(), cacheBust: false, skipAutoScale: true, backgroundColor: getComputedStyle(fr).backgroundColor, style: { transform: 'none' } });
}
async function exportImages(slides, size, opt = {}) {
  if (!window.htmlToImage) throw new Error('Этот браузер не умеет рисовать картинки. Сохраните PDF.');
  const [W, H] = size, files = [];
  const first = renderNatural(slides[0].html);
  await document.fonts.ready;
  await frameBlob(first, W, H, opt.safe); // прогрев: Safari иногда теряет шрифт в первой картинке
  for (let i = 0; i < slides.length; i++) {
    if (opt.progress) opt.progress(i, slides.length);
    const fr = renderNatural(slides[i].html);
    const blob = await frameBlob(fr, W, H, opt.safe);
    if (slides.length === 1) { offscreen().innerHTML = ''; return download(blob, exportName('png', `-${slides[i].key.replace(/[^a-z0-9-]/gi, '-')}`)); }
    files.push({ name: `${pad(i + 1)}-${slides[i].key.replace(/[^a-z0-9-]/gi, '-')}.png`, data: new Uint8Array(await blob.arrayBuffer()) });
    if (opt.safe) await new Promise(r => setTimeout(r, 120));
  }
  offscreen().innerHTML = '';
  download(makeZip(files), exportName('zip', `-${W}x${H}`));
}

// PDF через печать браузера: каждая страница — кадр в натуральную величину.
function exportPDF(slides, fmtKey) {
  const f = FORMATS[fmtKey], host = document.createElement('div');
  host.id = 'printdeck';
  host.innerHTML = slides.map(s => `<div class="pp">${s.html}</div>`).join('');
  document.body.append(host);
  host.querySelectorAll('.fr').forEach(fitFrame);
  const st = document.createElement('style'); st.id = 'printpage';
  st.textContent = `@page{size:${f.w}px ${f.h}px;margin:0}`;
  document.head.append(st); document.body.classList.add('printing');
  const done = () => { host.remove(); st.remove(); document.body.classList.remove('printing'); removeEventListener('afterprint', done); };
  addEventListener('afterprint', done);
  setTimeout(() => { window.print(); setTimeout(() => { if (document.body.classList.contains('printing') && !matchMedia('print').matches) done(); }, 1500); }, 300);
}

function htmlShell(title, css, body, script) {
  const csp = "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; font-src data:; img-src data:";
  return `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${css}</style></head>
<body>${body}${script ? `<script>${script}<\/script>` : ''}</body></html>`;
}
// Автономная HTML-презентация: только готовые кадры + шрифты + маленький плеер.
function exportPresentationHTML(slides) {
  const frames = slides.map(s => { const fr = renderNatural(s.html); fr.style.transform = ''; return fr.outerHTML; }).join('\n');
  offscreen().innerHTML = '';
  const css = fontCSS() + (document.getElementById('framecss') || {}).textContent + `
html,body{margin:0;height:100%;background:#0b0b0d;overflow:hidden;font-family:"Inter Tight",sans-serif}
.fr{position:absolute;left:50%;top:calc(50% - 26px);transform-origin:50% 50%}
#ui{position:fixed;left:0;right:0;bottom:0;height:52px;display:flex;gap:12px;align-items:center;justify-content:center;color:#eee;font:600 15px "Inter Tight",sans-serif}
#ui button{font:inherit;background:#222;color:#eee;border:0;border-radius:99px;padding:8px 16px;cursor:pointer}
#prog{position:fixed;left:8px;right:8px;top:6px;display:flex;gap:3px;z-index:3}
#prog i{flex:1;height:3px;background:#ffffff40;border-radius:2px}#prog i.on{background:#fff}`;
  const body = `<div id="prog"></div>${frames}<div id="ui"><button id="pp" aria-label="Автопоказ">▶</button><span id="num"></span><button id="fs">⛶ Полный экран</button><span style="opacity:.6">← → пробел</span></div>`;
  download(new Blob([htmlShell(`${state.M.title} — итоги ${state.M.yearLbl}`, css, body, `(${standalonePlayer.toString()})();`)], { type: 'text/html' }), exportName('html', '-presentation'));
}
function exportDashboardHTML() {
  const css = fontCSS() + document.getElementById('css').textContent;
  const body = `<div id="app">${document.getElementById('v-analytics').innerHTML}</div><div id="tip" role="tooltip"></div>`;
  download(new Blob([htmlShell(document.title, css, body, document.getElementById('reportjs').textContent)], { type: 'text/html' }), exportName('html', '-dashboard'));
}
function exportJSON(M) { download(new Blob([JSON.stringify(modelJSON(M), null, 2)], { type: 'application/json' }), exportName('json', '-stats')); }
function csvOf(rows) { const q = v => { v = v == null ? '' : String(v); return /[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; }; return '\uFEFF' + rows.map(r => r.map(q).join(';')).join('\r\n'); }
function monthsCSV(M) {
  const rows = [['месяц', 'дней в периоде', 'неполный', ...Object.values(SERIES_KEYS).map(x => x[0] + ' (всего)'), ...M.people.map(s => M.names[s] + ': сообщ.')]];
  for (const e of M.evo) rows.push([e.label, e.days, e.partial ? 'да' : '', ...Object.keys(SERIES_KEYS).map(k => Math.round(e.total[k] * 10) / 10), ...M.people.map(s => e.per[s] || 0)]);
  return csvOf(rows);
}

// Видео-слайдшоу WebM: кадры по очереди с плавной сменой. Записывается в реальном времени.
// Анимации внутри кадров в видео не попадают — это честное ограничение автономного HTML.
function videoSupport() {
  if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) return null;
  for (const t of ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4']) if (MediaRecorder.isTypeSupported(t)) return t;
  return null;
}
async function exportVideo(slides, fmtKey, secPer = 3, progress) {
  const mime = videoSupport();
  if (!mime) throw new Error('Этот браузер не умеет записывать видео. Сохраните PNG и соберите ролик в CapCut, iMovie или Instagram.');
  const f = FORMATS[fmtKey], W = f.w, H = f.h;
  const imgs = [];
  for (let i = 0; i < slides.length; i++) {
    if (progress) progress(`Готовлю кадр ${i + 1} из ${slides.length}`);
    const fr = renderNatural(slides[i].html);
    const blob = await frameBlob(fr, W, H, false);
    imgs.push(await createImageBitmap(blob));
  }
  offscreen().innerHTML = '';
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const stream = cv.captureStream(30), rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8e6 }), parts = [];
  rec.ondataavailable = e => e.data.size && parts.push(e.data);
  const stopped = new Promise(r => { rec.onstop = r; });
  rec.start(500);
  const fade = 0.4, total = imgs.length * secPer, t0 = performance.now();
  await new Promise(resolve => {
    const draw = () => {
      const t = (performance.now() - t0) / 1000;
      if (t >= total) { resolve(); return; }
      const i = Math.min(imgs.length - 1, Math.floor(t / secPer)), local = t - i * secPer;
      ctx.globalAlpha = 1; ctx.drawImage(imgs[i], 0, 0, W, H);
      if (local > secPer - fade && i + 1 < imgs.length) { ctx.globalAlpha = (local - (secPer - fade)) / fade; ctx.drawImage(imgs[i + 1], 0, 0, W, H); }
      if (progress) progress(`Записываю видео: ${Math.round(t)} из ${Math.round(total)} с`);
      requestAnimationFrame(draw);
    };
    draw();
  });
  rec.stop(); await stopped;
  download(new Blob(parts, { type: mime.split(';')[0] }), exportName(mime.includes('mp4') ? 'mp4' : 'webm'));
}
