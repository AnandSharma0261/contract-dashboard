// tiny jest-like expect on top of node:assert
const assert = require('node:assert/strict');

const toPlain = (v) => JSON.parse(JSON.stringify(v));

function partialMatch(actual, expected, path = '') {
  for (const [key, val] of Object.entries(expected)) {
    const here = `${path}.${key}`;
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      assert.ok(actual && typeof actual[key] === 'object', `${here} should be an object`);
      partialMatch(actual[key], val, here);
    } else {
      assert.deepEqual(actual?.[key], val, `${here} mismatch`);
    }
  }
}

module.exports = (actual) => ({
  toBe: (exp) => assert.equal(actual, exp),
  toEqual: (exp) => assert.deepEqual(toPlain(actual), toPlain(exp)),
  toMatchObject: (exp) => partialMatch(toPlain(actual), exp),
  toHaveLength: (n) => assert.equal(actual.length, n),
  toMatch: (re) => assert.match(actual, re),
  toBeUndefined: () => assert.equal(actual, undefined),
  toBeNull: () => assert.equal(actual, null),
});
