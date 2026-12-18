// Загружает модули web/src/*.js (без интерфейса) в общий контекст Node для тестов.
const fs = require('fs'), path = require('path'), vm = require('vm');
module.exports = function load(upto = '19') {
  const dir = path.join(__dirname, '..', 'web', 'src');
  const files = fs.readdirSync(dir).filter(f => /^\d\d-.*\.js$/.test(f) && f.slice(0, 2) <= upto).sort();
  let code = files.map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n;\n');
  const names = [...code.matchAll(/^(?:const|function|async function|class|let)\s+([A-Za-z_$][\w$]*)/gm)].map(m => m[1]);
  code += `\n;({${[...new Set(names)].join(',')}})`;
  const ctx = vm.createContext({ console, setTimeout, Date, Intl, Math, TextDecoder, TextEncoder, DecompressionStream, CompressionStream, Blob, Response, Uint8Array, DataView, __RU_FREQ__: fs.readFileSync(path.join(__dirname, '..', 'web', 'data', 'ru_freq.txt'), 'utf8') });
  return vm.runInContext(code, ctx, { filename: 'between-us-core.js' });
};
