const define = require('../inputDefinition');

module.exports = define('http-source', 'source', 'HTTP intake', 'Polls a configured JSON feed.', {
  feed: {default: 'default'}, intervalMs: {default: 5000, min: 250},
  deviceId: {default: 'HTTP_01'}, metric: {default: 'reading'}, unit: {default: ''},
}, (_, config, ctx) => {
  const period = Math.max(250, Number(config.intervalMs) || 5000);
  return ctx.rx.timer(0, period).pipe(ctx.rx.exhaustMap(() => new ctx.rx.Observable(sub => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    Promise.resolve().then(() => ctx.readFeed(config.feed, controller.signal)).then(body => {
      const value = body?.value ?? body;
      if (value == null) throw Error('Empty reading');
      sub.next({deviceId: config.deviceId, metric: config.metric, value, unit: config.unit, ts: Date.now()});
    }).catch(() => {
      if (!sub.closed) ctx.broadcast('node-state', {state: 'Feed unavailable'});
    }).finally(() => sub.complete());
    return () => {clearTimeout(timeout); controller.abort();};
  })));
});
