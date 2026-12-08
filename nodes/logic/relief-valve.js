const defaults = { mode: 'cooldown', durationMs: 1000, condition: 'truthy', threshold: 80 };
const conditions = {
  '>': (value, threshold) => value > threshold,
  '<': (value, threshold) => value < threshold,
  '>=': (value, threshold) => value >= threshold,
  '<=': (value, threshold) => value <= threshold,
  '==': (value, threshold) => value === threshold,
};

module.exports = {
  type: 'relief-valve', kind: 'processor', category: 'logic', label: 'Relief valve',
  description: 'Control repeated signals with cooldown, debounce, or sustained conditions.',
  inputs: ['in'], outputs: ['out'], component: 'PlantMachine',
  configFields: ['label', 'displayWidth', ...Object.keys(defaults)], defaults,
  choices: { mode: ['cooldown', 'debounce', 'sustained'], condition: ['truthy', ...Object.keys(conditions)] },
  compile(stream, config, { rx, setState }) {
    const mode = config.mode ?? defaults.mode;
    const duration = Number(config.durationMs ?? defaults.durationMs);
    const durationMs = Number.isFinite(duration) ? Math.min(2 ** 31 - 1, Math.max(0, duration)) : defaults.durationMs;
    const condition = config.condition ?? defaults.condition;
    const threshold = Number(config.threshold ?? defaults.threshold);
    const wait = payload => durationMs === 0 ? rx.of(payload) : rx.timer(durationMs).pipe(rx.map(() => payload));

    if (mode === 'debounce') {
      return stream.pipe(rx.switchMap(wait), rx.tap(payload => setState?.({ value: payload.value })));
    }
    if (mode === 'sustained') {
      return stream.pipe(
        rx.map(payload => {
          const value = payload.value ?? payload[payload.metric || 'temperature'];
          const active = condition === 'truthy' ? Boolean(value) :
            Number.isFinite(value) && Object.hasOwn(conditions, condition) && conditions[condition](value, threshold);
          return { active, payload };
        }),
        rx.distinctUntilChanged((previous, next) => previous.active === next.active),
        rx.switchMap(({ active, payload }) => active ? wait(payload) : rx.EMPTY),
        rx.tap(payload => setState?.({ value: payload.value }))
      );
    }
    const cooled = durationMs === 0 ? stream : stream.pipe(rx.throttleTime(durationMs));
    return cooled.pipe(rx.tap(payload => setState?.({
      value: payload.value, remainingMs: durationMs, cooldownUntil: Date.now() + durationMs,
    })));
  },
};
