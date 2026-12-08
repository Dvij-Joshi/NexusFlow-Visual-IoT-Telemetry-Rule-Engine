const rx = require('rxjs');
const gearbox = require('../../nodes/processor/gearbox');
const parser = require('../../nodes/processor/payload-parser');
const gate = require('../../nodes/logic/and-or-gate');
const relief = require('../../nodes/logic/relief-valve');
const gauge = require('../../nodes/display/pressure-gauge');

const sample = (value, extra) => ({ value, metric: 'temperature', deviceId: 'sensor-1', ts: Date.now(), ...extra });
const context = () => ({ rx, setState: jest.fn() });

describe('Gearbox', () => {
  test.each([
    ['c-to-f', 100, 212, '°F'],
    ['f-to-c', 32, 0, '°C'],
    ['bar-to-psi', 2, 29.0075476, 'psi'],
    ['mps-to-kmh', 5, 18, 'km/h'],
  ])('converts %s and keeps the legacy metric field synchronized', (mode, value, expected, unit) => {
    const input = sample(value, { temperature: value, meta: { test: true } });
    const next = jest.fn();
    gearbox.compile(rx.of(input), { mode }, context()).subscribe(next);
    expect(next).toHaveBeenCalledWith({ ...input, value: expected, temperature: expected, unit });
  });

  test('applies custom conversion, passes incompatible readings, and disconnects', () => {
    const source = new rx.Subject();
    const next = jest.fn();
    const sub = gearbox.compile(source, { scale: 2, offset: 3, unit: 'test' }, context()).subscribe(next);
    const invalid = sample(false);
    source.next({ deviceId: 'legacy', temperature: 4 });
    source.next(invalid);
    sub.unsubscribe();
    source.next(sample(5));

    expect(next.mock.calls).toEqual([
      [{ deviceId: 'legacy', metric: 'temperature', temperature: 11, value: 11, unit: 'test' }], [invalid],
    ]);
    expect(source.observed).toBe(false);
  });
});

describe('Payload parser', () => {
  test.each([
    [{ parseAs: 'json', fieldPath: 'data.temp' }, '{"data":{"temp":12.4}}', 12.4],
    [{ parseAs: 'json', fieldPath: 'data.temp' }, { data: { temp: false } }, false],
    [{ parseAs: 'csv', columnIndex: 1 }, '"device,1","12.4","val""ue"', 12.4],
    [{ parseAs: 'regex', pattern: 'temp=(-?\\d+(?:\\.\\d+)?)' }, 'temp=-12.4', -12.4],
  ])('extracts a typed value with %j', (config, raw, value) => {
    const input = sample(raw);
    const next = jest.fn();
    parser.compile(rx.of(input), { ...config, outputMetric: 'parsed-temp', unit: '°C' }, context()).subscribe(next);
    expect(next).toHaveBeenCalledWith({ ...input, metric: 'parsed-temp', value, unit: '°C' });
  });

  test('counts bad payloads, continues parsing, and disposes its input', () => {
    const source = new rx.Subject();
    const ctx = context();
    const next = jest.fn();
    const sub = parser.compile(source, { fieldPath: 'data.temp' }, ctx).subscribe(next);
    source.next(sample('invalid JSON'));
    source.next(sample('{"data":{"temp":" "}}'));
    source.next(sample('{"data":{"temp":0}}'));
    sub.unsubscribe();
    source.next(sample('{"data":{"temp":1}}'));

    expect(ctx.setState.mock.calls).toEqual([[{ dropped: 1 }], [{ dropped: 2 }], [{ dropped: 2, value: 0 }]]);
    expect(next).toHaveBeenCalledTimes(1);
    expect(source.observed).toBe(false);
  });

  test.each([
    ['regex', { pattern: '(' }, 'temperature=57'],
    ['regex', { pattern: '(.+)' }, '1'.repeat(257)],
    ['csv', { columnIndex: 1 }, '"missing terminator,8'],
  ])('drops invalid %s input', (parseAs, config, raw) => {
    const ctx = context();
    const next = jest.fn();
    parser.compile(rx.of(sample(raw)), { ...config, parseAs }, ctx).subscribe(next);
    expect(next).not.toHaveBeenCalled();
    expect(ctx.setState).toHaveBeenCalledWith({ dropped: 1 });
  });
});

describe('Timed logic', () => {
  beforeEach(() => jest.useFakeTimers({ now: 2000 }));
  afterEach(() => jest.useRealTimers());

  test('AND uses handle-specific conditions and expires a fresh input', () => {
    const first = new rx.Subject();
    const fourth = new rx.Subject();
    const values = [];
    const sub = gate.compileMulti([
      { targetHandle: 'in-4', stream$: fourth }, { targetHandle: 'in-1', stream$: first },
    ], { maxAgeMs: 100, input4Op: '>=', input4Threshold: 10 }, context()).subscribe(row => values.push(row.value));

    first.next(sample(true));
    fourth.next(sample(9));
    fourth.next(sample(10));
    fourth.next(sample(11));
    expect(values).toEqual([false, true]);
    jest.advanceTimersByTime(100);
    expect(values).toEqual([false, true, false]);

    first.next(sample(true));
    fourth.next(sample(12));
    sub.unsubscribe();
    jest.advanceTimersByTime(100);
    expect(values).toEqual([false, true, false, true]);
    expect(first.observed || fourth.observed).toBe(false);
    expect(jest.getTimerCount()).toBe(0);
  });

  test('OR treats a stale timestamp and an unseen input as false', () => {
    const first = new rx.Subject();
    const second = new rx.Subject();
    const next = jest.fn();
    const sub = gate.compileMulti([
      { targetHandle: 'in-1', stream$: first }, { targetHandle: 'in-2', stream$: second },
    ], { mode: 'OR', maxAgeMs: 100 }, context()).subscribe(next);
    first.next(sample(true, { ts: Date.now() - 100 }));
    first.next(sample(0, { _thresholdBreached: -1 }));

    expect(next.mock.calls.map(([row]) => row.value)).toEqual([false, true]);
    expect(next).toHaveBeenLastCalledWith(expect.objectContaining({ metric: 'gate', deviceId: 'sensor-1', ts: 2000 }));
    sub.unsubscribe();
  });

  test('cooldown emits immediately, reports its deadline, and resets after the interval', () => {
    const source = new rx.Subject();
    const ctx = context();
    const next = jest.fn();
    const sub = relief.compile(source, { mode: 'cooldown', durationMs: 100 }, ctx).subscribe(next);
    const first = sample(1);
    source.next(first);
    expect(ctx.setState).toHaveBeenCalledWith({ value: 1, remainingMs: 100, cooldownUntil: 2100 });
    jest.advanceTimersByTime(99);
    source.next(sample(2));
    jest.advanceTimersByTime(1);
    const last = sample(3);
    source.next(last);
    expect(next.mock.calls).toEqual([[first], [last]]);
    sub.unsubscribe();
    expect(jest.getTimerCount()).toBe(0);
  });

  test('debounce waits for the last value and cancels pending work on unsubscribe', () => {
    const source = new rx.Subject();
    const next = jest.fn();
    const sub = relief.compile(source, { mode: 'debounce', durationMs: 100 }, context()).subscribe(next);
    source.next(sample(1));
    jest.advanceTimersByTime(99);
    const last = sample(2);
    source.next(last);
    jest.advanceTimersByTime(99);
    expect(next).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(next).toHaveBeenCalledWith(last);
    source.next(sample(3));
    sub.unsubscribe();
    expect(jest.getTimerCount()).toBe(0);
  });

  test('sustained cancels false conditions and emits once for a continuous true run', () => {
    const source = new rx.Subject();
    const next = jest.fn();
    const sub = relief.compile(source, { mode: 'sustained', durationMs: 100, condition: '>', threshold: 80 }, context()).subscribe(next);
    source.next(sample(81));
    jest.advanceTimersByTime(99);
    source.next(sample(80));
    jest.advanceTimersByTime(100);
    expect(next).not.toHaveBeenCalled();

    const first = sample(82);
    source.next(first);
    jest.advanceTimersByTime(50);
    source.next(sample(83));
    jest.advanceTimersByTime(50);
    expect(next).toHaveBeenCalledWith(first);
    jest.advanceTimersByTime(100);
    expect(next).toHaveBeenCalledTimes(1);
    source.next(sample(80));
    source.next(sample(85));
    sub.unsubscribe();
    expect(jest.getTimerCount()).toBe(0);
  });
});

test('Pressure gauge publishes numeric zones and passes through the original payloads', () => {
  const source = new rx.Subject();
  const ctx = context();
  const next = jest.fn();
  const sub = gauge.compile(source, { warning: 10, critical: 20 }, ctx).subscribe(next);
  const values = [sample(5), sample(10), sample(20, { unit: 'bar' }), sample(false)];
  values.forEach(value => source.next(value));
  sub.unsubscribe();

  expect(ctx.setState.mock.calls.map(([state]) => state.zone)).toEqual(['normal', 'warning', 'critical']);
  expect(ctx.setState).toHaveBeenLastCalledWith({ value: 20, unit: 'bar', zone: 'critical' });
  values.forEach((value, index) => expect(next.mock.calls[index][0]).toBe(value));
  expect(source.observed).toBe(false);
});
