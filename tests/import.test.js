// Импорт v2.1: WhatsApp, ВКонтакте, Instagram/Messenger, CSV, ZIP — на синтетических файлах.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), zlib = require('zlib');
const L = require('./load')('19');
const fx = n => fs.readFileSync(path.join(__dirname, 'fixtures', n));
const vf = (p, bytes) => ({ path: p, size: bytes.length, read: async () => new Uint8Array(bytes) });

test('WhatsApp Android RU: многострочные, медиа, удалённые, служебные', () => {
  const [d] = L.importWhatsApp(fx('wa_android_ru.txt').toString('utf8'), 'WhatsApp Chat with Миша.txt');
  const user = d.msgs.filter(m => !m.svc);
  assert.strictEqual(d.msgs.filter(m => m.svc).length, 1);
  assert.strictEqual(user.length, 5);
  assert.strictEqual(user[1].text, 'норм, бро\nа ты как?');
  assert.strictEqual(user[2].media, 'unknown');
  assert.strictEqual(user[2].fwd, null);
  assert.ok(user[3].del);
  assert.ok(user[4].edited && user[4].links === 1);
  assert.strictEqual(d.dateOrder, 'dmy');
  assert.strictEqual(new Date(user[0].w).toISOString(), '2024-03-12T21:05:00.000Z');
  assert.strictEqual(d.members.size, 2);
});
test('WhatsApp iOS EN: [M/D/YY, h:mm:ss AM/PM], LRM, image omitted', () => {
  const [d] = L.importWhatsApp(fx('wa_ios_en.txt').toString('utf8'), '_chat.txt');
  assert.strictEqual(d.dateOrder, 'mdy');
  assert.strictEqual(d.msgs.length, 4);
  assert.strictEqual(d.msgs[1].media, 'photo');
  assert.strictEqual(d.msgs[1].sender, 'whatsapp:Mike');
  assert.strictEqual(new Date(d.msgs[2].w).toISOString(), '2024-03-15T00:00:00.000Z');
  assert.strictEqual(new Date(d.msgs[3].w).toISOString(), '2024-03-15T13:00:00.000Z');
  assert.strictEqual(d.msgs[2].text, 'line one\nline two');
});
test('ВКонтакте HTML: без исполнения, вложения, пересланные, «Вы», (ред.)', () => {
  const [d] = L.importVKPages([{ path: 'messages/42/messages0.html', html: fx('vk.html').toString('utf8') }], null);
  assert.strictEqual(d.title, 'Миша Петров');
  assert.strictEqual(d.msgs.length, 3);
  assert.strictEqual(d.msgs[0].text, 'С новым годом!\nУра');
  assert.strictEqual(d.msgs[0].sender, 'vk:42');
  assert.strictEqual(d.msgs[1].sender, 'vk:@self');
  assert.strictEqual(d.msgs[1].text, 'И тебя & всех');
  assert.ok(d.msgs[1].edited && d.msgs[1].media === 'photo');
  assert.ok(d.msgs[2].fwd);
});
test('Instagram JSON: исправление кодировки, реакции', () => {
  const [d] = L.importMeta(JSON.parse(fx('meta.json')), 'your_instagram_activity/messages/inbox/misha_123/message_1.json');
  assert.strictEqual(d.plat, 'instagram');
  assert.strictEqual(d.title, 'Миша');
  const m = d.msgs.find(x => x.text);
  assert.strictEqual(m.text, 'привет');
  assert.strictEqual(m.react[0][1], '❤');
});
test('CSV: разделитель, кавычки, сопоставление полей', () => {
  const t = L.csvParse(fx('sample.csv').toString('utf8'));
  const map = L.guessMapping(t.head);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(map)), { sender: 1, date: 0, text: 2, conversation: 3 });
  const [d] = L.importTable(t, map, 'csv', 'sample.csv');
  assert.strictEqual(d.msgs[1].text, 'ответ; с "кавычками"');
});
test('ZIP: распаковка WhatsApp-архива и автоопределение; защита от бомбы', async () => {
  const txt = fx('wa_android_ru.txt');
  const zip = makeZip([['WhatsApp Chat with Миша.txt', txt], ['IMG-1.jpg', Buffer.alloc(10)]]);
  const z = await L.openZip(new Uint8Array(zip));
  assert.strictEqual(z.entries.length, 2);
  const files = z.entries.map(e => ({ path: e.name, size: e.usize, read: () => z.read(e) }));
  const res = await L.detectAndImport(files);
  assert.strictEqual(res.kind, 'whatsapp');
  assert.strictEqual(res.convs[0].msgs.length, 6);
  const bomb = makeZip([['a.txt', Buffer.alloc(30 * 1024 * 1024)]]);
  const zb = await L.openZip(new Uint8Array(bomb));
  await assert.rejects(() => zb.read(zb.entries[0]));
});
test('Детектор: Telegram JSON и ошибка для неизвестного', async () => {
  const tg = { name: 'X', type: 'personal_chat', id: 1, messages: [{ id: 1, type: 'message', date: '2024-01-01T10:00:00', date_unixtime: '1704103200', from: 'A', from_id: 'user1', text: 'hi', reactions: [{ type: 'emoji', emoji: '👍', count: 1, recent: [{ from: 'B', from_id: 'user2' }] }] }] };
  const r = await L.detectAndImport([vf('result.json', Buffer.from(JSON.stringify(tg)))]);
  assert.strictEqual(r.kind, 'telegram');
  assert.strictEqual(r.convs[0].msgs[0].react[0][0], 'telegram:user2');
  const bad = await L.detectAndImport([vf('x.bin', Buffer.from('zzz'))]);
  assert.ok(bad.errors.length);
});

function makeZip(items) {
  const parts = [], cd = []; let off = 0;
  for (const [name, data] of items) {
    const nb = Buffer.from(name, 'utf8'), comp = zlib.deflateRawSync(data), crc = zlib.crc32 ? zlib.crc32(data) : 0;
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x800, 6); h.writeUInt16LE(8, 8);
    h.writeUInt32LE(crc, 14); h.writeUInt32LE(comp.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(nb.length, 26);
    parts.push(h, nb, comp);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x800, 8); c.writeUInt16LE(8, 10);
    c.writeUInt32LE(crc, 16); c.writeUInt32LE(comp.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(nb.length, 28); c.writeUInt32LE(off, 42);
    cd.push(c, nb); off += h.length + nb.length + comp.length;
  }
  const cdb = Buffer.concat(cd), e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(items.length, 8); e.writeUInt16LE(items.length, 10); e.writeUInt32LE(cdb.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cdb, e]);
}
