const defaults = { mode: 'scale-offset', scale: 1, offset: 0, unit: '' };
const presets = new Map([
  ['c-to-f', { scale: 9 / 5, offset: 32, unit: '°F' }],
  ['f-to-c', { scale: 5 / 9, offset: -32 * 5 / 9, unit: '°C' }],
  ['bar-to-psi', { scale: 14.5037738, offset: 0, unit: 'psi' }],
  ['mps-to-kmh', { scale: 3.6, offset: 0, unit: 'km/h' }],
]);

module.exports = {
  type: 'gearbox', kind: 'processor', category: 'processor', label: 'Gearbox',
  description: 'Scale and offset readings or convert between units.',
  inputs: ['in'], outputs: ['out'], component: 'PlantMachine',
  configFields: ['label', 'displayWidth', ...Object.keys(defaults)], defaults,
  choices: { mode: [defaults.mode, ...presets.keys()] },
  compile(stream, config, { rx, setState }) {
    const preset = presets.get(config.mode);
    const scale = preset?.scale ?? Number(config.scale ?? defaults.scale);
    const offset = preset?.offset ?? Number(config.offset ?? defaults.offset);

    return stream.pipe(rx.map(payload => {
      const metric = payload.metric || 'temperature';
      const reading = payload.value ?? payload[metric];
      if (!Number.isFinite(reading)) return payload;
      const value = reading * scale + offset;
      if (!Number.isFinite(value)) return payload;
      const unit = preset?.unit ?? (config.unit || payload.unit);
      const result = { ...payload, metric, value, unit };
      if (!Object.hasOwn(result, metric) || metric === 'value') return result;
      // Preserve the legacy field for downstream operators that read it by name.
      if (Number.isFinite(payload[metric]) && !['ts', 'timestamp'].includes(metric)) result[metric] = value;
      return result;
    }), rx.tap(payload => setState?.({ value: payload.value, unit: payload.unit })));
  },
};
