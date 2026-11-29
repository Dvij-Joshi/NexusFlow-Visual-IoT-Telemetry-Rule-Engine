const defaults = { deviceId: '', onWhen: 'truthy', threshold: 80, latch: false, autoResetMs: 0 };

module.exports = {
  type: 'relay',
  kind: 'sink',
  category: 'Actuator',
  label: 'Relay',
  description: 'Switch a virtual relay on or off',
  inputs: ['in'],
  outputs: [],
  configFields: ['label', 'displayWidth', ...Object.keys(defaults)],
  defaults,
  choices: { onWhen: ['truthy', 'above'] },
  component: 'PlantMachine',
  compile(stream, config, { rx, setState, relayService, factoryId, workflowId, nodeId }) {
    const deviceId = typeof config.deviceId === 'string' && config.deviceId.trim()
      || `relay-${workflowId}-${nodeId}`;
    const autoResetMs = Math.max(0, Math.min(2 ** 31 - 1, Number(config.autoResetMs) || 0));
    const threshold = Number(config.threshold ?? defaults.threshold);

    return rx.defer(() => {
      let on;
      let lastCondition = false;
      let timer;
      let active = true;

      function switchRelay(next) {
        clearTimeout(timer);
        timer = undefined;
        on = next;
        if (on && autoResetMs) timer = setTimeout(() => switchRelay(false), autoResetMs);

        if (!relayService) {
          if (active) setState?.({ on, deviceId });
          return;
        }

        relayService.setState({ factoryId, deviceId, on: next }).then(() => {
          if (active) setState?.({ on: next, deviceId });
        }).catch(() => {
          if (active && on === next) {
            on = undefined;
            lastCondition = false;
            setState?.({ deviceId, error: 'Relay state could not be saved' });
          }
        });
      }

      return stream.pipe(
        rx.tap(payload => {
          const value = payload.value ?? payload[payload._thresholdField || payload._evaluatedField || 'temperature'];
          const condition = config.onWhen === 'above' ? typeof value === 'number' && value > threshold : Boolean(value);
          if (condition && !lastCondition && on !== true) switchRelay(true);
          else if (!condition && on !== false && (on === undefined || config.latch !== true)) switchRelay(false);
          lastCondition = condition;
        }),
        rx.finalize(() => {
          active = false;
          if (timer) switchRelay(false);
        })
      );
    });
  },
};
