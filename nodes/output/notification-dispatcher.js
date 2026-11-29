const defaults = {
  provider: 'telegram',
  messageTemplate: '{{deviceId}} · {{metric}} = {{value}} ({{ts}})',
  rateLimitMs: 30000,
};

module.exports = {
  type: 'notification-dispatcher',
  kind: 'sink',
  category: 'Output',
  label: 'Notification dispatcher',
  description: 'Send a Telegram or Discord notification',
  inputs: ['in'],
  outputs: [],
  configFields: ['label', 'displayWidth', ...Object.keys(defaults)],
  defaults,
  choices: { provider: ['telegram', 'discord'] },
  component: 'PlantMachine',
  compile(stream, config, ctx) {
    return ctx.rx.defer(() => {
      const controller = new AbortController();
      return stream.pipe(
        ctx.rx.tap(payload => {
          if (payload.value === false || !ctx.notificationService) return;
          ctx.notificationService.dispatch(config, payload, { ...ctx, signal: controller.signal }).then(result => {
            if (!controller.signal.aborted && result.status !== 'rate-limited') ctx.setState?.({ status: result.status });
          }).catch(() => {
            if (!controller.signal.aborted) ctx.setState?.({ status: 'failed' });
          });
        }),
        ctx.rx.finalize(() => controller.abort())
      );
    });
  },
};
