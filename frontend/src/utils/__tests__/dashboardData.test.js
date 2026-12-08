import test from 'node:test';
import assert from 'node:assert/strict';
import { filterDevices, formatLastSeen } from '../dashboardData.js';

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

test('searches registered devices by ID, name, type, and location', () => {
  const devices = [
    { deviceId: 'PUMP-01', deviceName: 'Main pump', deviceType: 'pressure', location: 'North bay' },
    { deviceId: 'TEMP-02', deviceName: 'Oven probe', deviceType: 'temperature', location: 'South bay' },
  ];
  assert.deepEqual(filterDevices(devices, 'pump'), [devices[0]]);
  assert.deepEqual(filterDevices(devices, 'TEMP'), [devices[1]]);
  assert.deepEqual(filterDevices(devices, 'north'), [devices[0]]);
  assert.equal(filterDevices(devices, '  ').length, 2);
});
