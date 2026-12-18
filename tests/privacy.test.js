// Приватность сборки: CSP, отсутствие внешних подключений, настройки без переписки, CSV без формул.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const L = require('./load')('19');
const html = fs.readFileSync(path.join(__dirname, '..', 'between-us.html'), 'utf8');

test('сборка: строгая CSP и никаких внешних ресурсов', () => {
  assert.match(html, /Content-Security-Policy" content="default-src 'none';[^"]*connect-src data: blob:/);
  assert.doesNotMatch(html, /<(script|link|img|iframe)[^>]+(src|href)=["']https?:/i);
  assert.doesNotMatch(html, /fonts\.googleapis|cdn\.jsdelivr|unpkg\.com|cdnjs/);
});
test('Python-отчёт без Google Fonts и с CSP', () => {
  const py = fs.readFileSync(path.join(__dirname, '..', 'python', 'tg_recap.py'), 'utf8');
  assert.doesNotMatch(py, /fonts\.googleapis|fonts\.gstatic/);
  assert.match(py, /Content-Security-Policy/);
});
test('CSV: защита от формул', () => {
  assert.strictEqual(L.csvCell('=HYPERLINK("x")'), `"'=HYPERLINK(""x"")"`);
  assert.strictEqual(L.csvCell('+7 999'), "'+7 999");
  assert.strictEqual(L.csvCell('-5'), '-5');
  assert.strictEqual(L.csvCell('@user'), "'@user");
});
test('ВКонтакте: HTML разбирается как текст, скрипты не выполняются', () => {
  const evil = '<div class="message" data-id="1"><div class="message__header">Вы, 1 янв 2020 в 12:00:00</div><div><img src=x onerror=alert(1)>&lt;script&gt;</div><div class="kludges"></div></div>';
  const [d] = L.importVKPages([{ path: 'messages/1/messages0.html', html: evil }]);
  assert.strictEqual(d.msgs[0].text, '<script>');
  assert.strictEqual(L.esc(d.msgs[0].text), '&lt;script&gt;');
});
test('ZIP: отказ на слишком большое число записей и шифрование', async () => {
  const eocd = Buffer.alloc(22); eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(65535, 8); eocd.writeUInt16LE(65535, 10);
  await assert.rejects(() => L.openZip(new Uint8Array(eocd)));
});
