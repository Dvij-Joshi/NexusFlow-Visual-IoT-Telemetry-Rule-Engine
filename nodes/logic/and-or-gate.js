const inputs = ['in-1', 'in-2', 'in-3', 'in-4'];
const comparators = new Map([
  ['>', (value, threshold) => value > threshold],
  ['<', (value, threshold) => value < threshold],
  ['>=', (value, threshold) => value >= threshold],
  ['<=', (value, threshold) => value <= threshold],
  ['==', (value, threshold) => value === threshold],
]);
const ops = ['truthy', ...comparators.keys()];
const defaults = { mode: 'AND', maxAgeMs: 5000 };
const choices = { mode: ['AND', 'OR'] };
inputs.forEach((_, index) => {
  const opKey = `input${index + 1}Op`;
  defaults[opKey] = 'truthy';
  defaults[`input${index + 1}Threshold`] = 0;
  choices[opKey] = ops;
});

function condition(payload, op, threshold) {
  const value = payload.value ?? payload[payload.metric || 'temperature'];
  if (op === 'truthy') {
    return typeof value === 'boolean' ? value : Object.hasOwn(payload, '_thresholdBreached') || Boolean(value);
  }
  return Number.isFinite(value) && Boolean(comparators.get(op)?.(value, threshold));
}

module.exports = {
  type: 'and-or-gate', kind: 'processor', category: 'logic', label: 'AND / OR gate',
  description: 'Combine two to four readings within a freshness window.',
  inputs, outputs: ['out'], component: 'PlantMachine',
  configFields: ['label', 'displayWidth', ...Object.keys(defaults)], defaults, choices,
  compile: null,
  compileMulti(connections, config, { rx, setState }) {
    if (connections.length < 2 || connections.length > 4) return rx.EMPTY;
    const mode = config.mode ?? defaults.mode;
    const age = Number(config.maxAgeMs ?? defaults.maxAgeMs);
    const maxAgeMs = Number.isFinite(age) ? Math.min(2 ** 31 - 1, Math.max(0, age)) : defaults.maxAgeMs;

    return rx.defer(() => {
      let sequence = 0;
      const states = connections.map(({ targetHandle, stream$ }) => {
        const index = inputs.indexOf(targetHandle) + 1;
        const op = config[`input${index}Op`] ?? 'truthy';
        const threshold = Number(config[`input${index}Threshold`] ?? 0);
        const state$ = stream$.pipe(rx.switchMap(payload => {
          const now = Date.now();
          const timestamp = new Date(payload.ts ?? payload.timestamp ?? now).getTime();
          const elapsed = Number.isFinite(timestamp) ? Math.max(0, now - timestamp) : 0;
          const remainingMs = maxAgeMs - elapsed;
          const active = remainingMs > 0 && condition(payload, op, threshold);
          const state = { active, payload, sequence: ++sequence };
          if (!active) return rx.of(state);
          return rx.concat(rx.of(state), rx.timer(remainingMs).pipe(rx.map(() => ({ ...state, active: false }))));
        }));
        return mode === 'OR' ? state$.pipe(rx.startWith(null)) : state$;
      });

      return rx.combineLatest(states).pipe(
        rx.filter(states => states.some(Boolean)),
        rx.map(states => {
          const latest = states.reduce((newest, state) => state && (!newest || state.sequence > newest.sequence) ? state : newest, null);
          const { payload } = latest;
          const value = mode === 'OR' ? states.some(state => state?.active) : states.every(state => state.active);
          return { deviceId: payload.deviceId || payload.metadata?.deviceId, metric: 'gate', value, ts: Date.now(), meta: payload.meta };
        }),
        rx.distinctUntilChanged((previous, next) => previous.value === next.value),
        rx.tap(payload => setState?.({ value: payload.value }))
      );
    });
  },
};
