const { describe, test } = require('node:test');
const expect = require('../expect');
const { diffSnapshots } = require('../../src/utils/diff');

describe('diffSnapshots', () => {
  const base = {
    title: 'A',
    description: 'x',
    parties: [{ name: 'Acme' }, { name: 'Globex' }],
    startDate: new Date('2026-01-01'),
    endDate: new Date('2026-12-31'),
    status: 'Draft',
  };

  test('no changes gives empty list', () => {
    expect(diffSnapshots(base, { ...base, startDate: new Date('2026-01-01') })).toEqual([]);
  });

  test('finds changed simple fields', () => {
    const changes = diffSnapshots(base, { ...base, title: 'B', status: 'Active' });
    expect(changes.map((c) => c.field)).toEqual(['title', 'status']);
    expect(changes[0]).toMatchObject({ from: 'A', to: 'B' });
  });

  test('finds added and removed parties', () => {
    const [change] = diffSnapshots(base, { ...base, parties: [{ name: 'Acme' }, { name: 'Initech' }] });
    expect(change.field).toBe('parties');
    expect(change.added.map((p) => p.name)).toEqual(['Initech']);
    expect(change.removed.map((p) => p.name)).toEqual(['Globex']);
  });
});
