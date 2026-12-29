const test = require('node:test');
const assert = require('node:assert');
const { cssToStyles, toNumber } = require('../src/convert');
const { createResolver, splitToken } = require('../src/resolve');
const { candidates } = require('../src/generate');

const env = { os: 'ios', width: 400, height: 800 };
const table = { 'p-1': [1, { padding: 1 }], 'p-8': [2, { padding: 8 }] };

test('calc is worked out without running code', () => {
  const sums = { 'calc(0.25rem * 4)': 16, 'calc(1px - -2px)': 3, 'calc(2 + 3 * 4 / 2 - 1)': 7, 'calc((1 + 2) * -3)': -9, 'calc(infinity * 1px)': 9999, '.5px': 0.5 };
  for (const [text, n] of Object.entries(sums)) assert.strictEqual(toNumber(text), n, text);
  for (const bad of ['', '1 2', '(1', '1)', '1 +', '1 / 0', '9**9', '1.2.3', 'alert(1)']) assert.strictEqual(toNumber(bad), null, bad);
});

test('names of built-ins are ordinary names in CSS', () => {
  const { themes } = cssToStyles('.theme-__proto__ { --polluted: yes }');
  const leaked = {}['--polluted'];
  delete Object.prototype['--polluted'];
  assert.strictEqual(leaked, undefined);
  assert.deepStrictEqual(Object.keys(themes), ['__proto__']);
  cssToStyles('.a { animation: constructor 1s; transform-origin: constructor top; constructor: 1 }'); // must not throw
});

test('names of built-ins are unknown classes', () => {
  const find = createResolver(table)(env);
  for (const name of ['constructor', '__proto__', 'toString']) {
    assert.deepStrictEqual(find(`p-8 ${name} p-1`), { padding: 8 });
    assert.deepStrictEqual(find(`${name}:p-8`), {});
  }
});

test('long class names stay fast', () => {
  const start = Date.now();
  const long = ':'.repeat(200_000);
  createResolver(table)(env)(long);
  candidates(long);
  candidates("content-['".repeat(20_000));
  assert.ok(Date.now() - start < 3000);
  assert.deepStrictEqual(splitToken('dark:w-[calc(a:b)]'), ['dark', 'w-[calc(a:b)]']);
  assert.deepStrictEqual(splitToken('@[400px]:md:p-4'), ['@[400px]', 'md', 'p-4']);
});

test('the cache lets go of old class names', () => {
  const find = createResolver(table)(env);
  const first = find('p-8');
  assert.strictEqual(find('p-8'), first);
  for (let i = 0; i < 6000; i++) find(`p-8 x${i}`);
  assert.notStrictEqual(find('p-8'), first);
  assert.deepStrictEqual(find('p-8'), first);
});
