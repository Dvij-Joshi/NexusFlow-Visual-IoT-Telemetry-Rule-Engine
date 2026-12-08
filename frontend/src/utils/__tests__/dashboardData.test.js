import test from 'node:test';
import assert from 'node:assert/strict';
import { filterDevices, formatLastSeen, normalizeTelemetryRows, alertRowKey, formatAlertTimestamp } from '../dashboardData.js';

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

test('normalizes socket timestamps and metric-value telemetry rows', () => {
  const points = normalizeTelemetryRows([
    { deviceId: 'P-1', ts: '2026-12-08T12:00:00.000Z', metric: 'temp_c', value: '22.5' },
    { deviceId: 'P-1', timestamp: 'invalid', temperature: 24 },
  ], 'P-1');
  assert.equal(points.length, 1);
  assert.equal(points[0].temperature, 22.5);
  assert.equal(points[0].timestamp, Date.parse('2026-12-08T12:00:00.000Z'));
});

test('filters telemetry rows by selected device and caps chart data at 30 points', () => {
  const rows = Array.from({ length: 35 }, (_, index) => ({
    deviceId: index === 0 ? 'other' : 'selected',
    ts: new Date(index * 1000).toISOString(),
    temperature: index,
  }));
  const points = normalizeTelemetryRows(rows, 'selected');
  assert.equal(points.length, 30);
  assert.equal(points[0].temperature, 5);
  assert.equal(points.at(-1).temperature, 34);
});

test('formats incomplete alert timestamps and provides stable fallback row keys', () => {
  assert.equal(formatAlertTimestamp({ createdAt: 'bad-date' }), 'Unknown time');
  assert.equal(formatAlertTimestamp({}), 'Unknown time');
  assert.equal(alertRowKey({ deviceId: 'P-1', timestamp: 't1' }, 0), 'P-1:t1');
  assert.equal(alertRowKey({ alertId: 'A-7' }, 5), 'A-7');
});
