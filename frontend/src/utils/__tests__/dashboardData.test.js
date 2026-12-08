import test from 'node:test';
import assert from 'node:assert/strict';
import { formatLastSeen } from '../dashboardData.js';

test('formats missing and invalid device timestamps safely', () => {
  assert.equal(formatLastSeen(null, 1000), 'Never');
  assert.equal(formatLastSeen('not-a-date', 1000), 'Never');
});

test('clamps future device timestamps to just now', () => {
  assert.equal(formatLastSeen(2000, 1000), 'just now');
});

test('formats recent device timestamps in seconds and minutes', () => {
  assert.equal(formatLastSeen(41000, 100000), '59s ago');
  assert.equal(formatLastSeen(39000, 100000), '1m ago');
});
