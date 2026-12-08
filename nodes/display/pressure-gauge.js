const defaults = { min: 0, max: 100, warning: 70, critical: 90 };

module.exports = {
  type: 'pressure-gauge', kind: 'processor', category: 'display', label: 'Pressure gauge',
  description: 'Display a live measurement with warning and critical ranges.',
  inputs: ['in'], outputs: ['out'], component: 'PlantMachine',
  configFields: ['label', 'displayWidth', ...Object.keys(defaults)], defaults,
  compile(stream, config, { rx, setState }) {
    const warning = Number(config.warning ?? defaults.warning);
    const critical = Number(config.critical ?? defaults.critical);

    return stream.pipe(rx.tap(payload => {
      const value = payload.value ?? payload[payload.metric || 'temperature'];
      if (!Number.isFinite(value)) return;
      const zone = value >= critical ? 'critical' : value >= warning ? 'warning' : 'normal';
      setState?.({ value, unit: payload.unit, zone });
    }));
  },
};
