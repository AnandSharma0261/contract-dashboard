const { describe, test } = require('node:test');
const expect = require('../expect');
const { canTransition, isEditable } = require('../../src/utils/statusFlow');

describe('status flow', () => {
  test('allows the normal path', () => {
    expect(canTransition('Draft', 'Active')).toBe(true);
    expect(canTransition('Active', 'Executed')).toBe(true);
    expect(canTransition('Executed', 'Expired')).toBe(true);
  });

  test('blocks skipping or going back from final states', () => {
    expect(canTransition('Draft', 'Executed')).toBe(false);
    expect(canTransition('Expired', 'Active')).toBe(false);
    expect(canTransition('Executed', 'Draft')).toBe(false);
  });

  test('same status is a no-op and allowed', () => {
    expect(canTransition('Active', 'Active')).toBe(true);
  });

  test('only draft and active can be edited', () => {
    expect(isEditable('Draft')).toBe(true);
    expect(isEditable('Active')).toBe(true);
    expect(isEditable('Executed')).toBe(false);
    expect(isEditable('Expired')).toBe(false);
  });
});
