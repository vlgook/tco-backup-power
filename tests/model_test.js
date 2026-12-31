// Перевірка моделі TCO без браузера: node tests/model_test.js
// 1. Копія моделі в index.html збігається з model.json (після правки model.json: python tools/embed_model.py).
// 2. Кожна функція у формулах є в рушії: незнайому функцію він тихо рахує як #NAME?.
// 3. З типовими значеннями жодна формула не дає #NAME? чи #VALUE!.
// Код виходу 0 – усе гаразд, 1 – є провали.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
let fails = 0;
const ok = (name, cond, info) => { console.log((cond ? 'OK   ' : 'FAIL ') + name + (cond || !info ? '' : ' – ' + info)); if (!cond) fails++; };

// рушій формул – той самий код, що й у застосунку
const st = html.indexOf('<script>// Рушій формул'), en = html.indexOf('</script>', st);
const engineSrc = html.slice(st + '<script>'.length, en);
const mod = { exports: {} };
vm.runInNewContext(engineSrc, { module: mod });
const E = mod.exports;

const HEAD = '<script>window.TCO_MODEL=';
const i = html.indexOf(HEAD) + HEAD.length, j = html.indexOf(';</script>', i);
const embedded = JSON.parse(html.slice(i, j));
const model = JSON.parse(fs.readFileSync(path.join(ROOT, 'model.json'), 'utf8'));
ok('модель в index.html збігається з model.json', JSON.stringify(embedded) === JSON.stringify(model),
  'запустіть python tools/embed_model.py');

const known = new Set([...engineSrc.matchAll(/case '([A-Z][A-Z0-9.]*)'/g)].map(m => m[1]));
const formulas = [];
for (const sh of Object.keys(model.cells)) for (const a of Object.keys(model.cells[sh])) {
  const f = model.cells[sh][a];
  if (typeof f === 'string' && f[0] === '=') formulas.push([sh, a, f]);
}
const unknown = new Set();
for (const [sh, a, f] of formulas) {
  const noStr = f.replace(/"[^"]*"/g, '""');
  for (const m of noStr.matchAll(/(?<![A-Za-z0-9_.'!$Ѐ-ӿ])([A-Z][A-Z0-9.]*)\(/g)) if (!known.has(m[1])) unknown.add(m[1] + ' (' + sh + '!' + a + ')');
}
ok('усі функції у формулах (' + formulas.length + ') відомі рушію', unknown.size === 0, [...unknown].slice(0, 10).join(', '));

const m = new E.Model(JSON.parse(JSON.stringify(model.cells)));
const bad = [], other = {};
for (const [sh, a, f] of formulas) {
  let v; try { v = m.get(sh, a); } catch (e) { v = e; }
  if (v instanceof E.XErr) {
    if (v.code === '#NAME?' || v.code === '#VALUE!') bad.push(sh + '!' + a + ' ' + v.code + ' ' + f.slice(0, 60));
    else other[v.code] = (other[v.code] || 0) + 1;
  } else if (!(v === null || ['number', 'string', 'boolean'].includes(typeof v) || Array.isArray(v))) {
    bad.push(sh + '!' + a + ' ' + String(v));
  }
}
ok('жодна клітинка не дає #NAME? чи #VALUE!', bad.length === 0, bad.length + ': ' + bad.slice(0, 5).join(' | '));
if (Object.keys(other).length) console.log('     інші помилки Excel (не провал):', JSON.stringify(other));

console.log('\nпровалів: ' + fails);
process.exit(fails ? 1 : 0);
