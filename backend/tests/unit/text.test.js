const { test } = require('node:test');
const expect = require('../expect');
const { escapeRegex, cleanText } = require('../../src/utils/text');
const { csvCell } = require('../../src/services/export.service');
const { MemoryStore } = require('../../src/config/cache');

test('escapeRegex makes special chars literal', () => {
  const rx = new RegExp(escapeRegex('a.*(b)'));
  expect(rx.test('a.*(b)')).toBe(true);
  expect(rx.test('aXXb')).toBe(false);
});

test('cleanText strips html and trims', () => {
  expect(cleanText('  <script>x</script>Hello <b>you</b> ')).toBe('xHello you');
  expect(cleanText(5)).toBe(5);
});

test('csvCell quotes values and blocks formulas', () => {
  expect(csvCell('a "b"')).toBe('"a ""b"""');
  expect(csvCell('=SUM(A1)')).toBe('"\'=SUM(A1)"');
  expect(csvCell(null)).toBe('""');
});

test('memory cache expires keys', async () => {
  const store = new MemoryStore();
  await store.set('k', 'v', -1);
  expect(await store.get('k')).toBeNull();
  await store.set('k', 'v', 60);
  expect(await store.get('k')).toBe('v');
  expect(await store.incr('n')).toBe(1);
  expect(await store.incr('n')).toBe(2);
});
