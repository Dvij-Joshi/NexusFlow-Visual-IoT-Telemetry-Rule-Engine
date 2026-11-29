const rx = require('rxjs');
const relay = require('../../nodes/actuator/relay');
const notification = require('../../nodes/output/notification-dispatcher');
const relayService = require('../src/services/relayService');
const notificationService = require('../src/services/notificationService');
const Alert = require('../src/models/Alert');
const Device = require('../src/models/Device');
const Workflow = require('../src/models/Workflow');
const { broadcastAlert } = require('../src/sockets/socketServer');
const auth = require('../src/services/auth');
const workflowRoutes = require('../src/routes/workflowRoutes');

jest.mock('../src/sockets/socketServer', () => ({ broadcastAlert: jest.fn() }));

const factoryId = 'factory-action-tests';
const workflowId = '507f1f77bcf86cd799439011';
const context = { rx, factoryId, workflowId, nodeId: 'node' };
const payload = { value: 85, deviceId: 'turbine', metric: 'temperature', ts: 1234 };

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
  broadcastAlert.mockClear();
});

describe('relay', () => {
  test('handles numeric threshold, latch, reset, and a new rising input', () => {
    jest.useFakeTimers();
    const stream = new rx.Subject();
    const setState = jest.fn();
    const subscription = relay.compile(stream, {
      deviceId: 'virtual', onWhen: 'above', threshold: 80, autoResetMs: 100, latch: true,
    }, { ...context, setState }).subscribe();

    stream.next({ value: 80 });
    stream.next({ value: '81' });
    stream.next({ value: 81 });
    stream.next({ value: false });
    expect(setState.mock.calls.map(([state]) => state.on)).toEqual([false, true]);
    jest.advanceTimersByTime(100);
    stream.next({ value: 81 });
    expect(setState.mock.calls.map(([state]) => state.on)).toEqual([false, true, false, true]);

    subscription.unsubscribe();
    expect(jest.getTimerCount()).toBe(0);
    jest.advanceTimersByTime(100);
    expect(setState).toHaveBeenCalledTimes(4);
  });

  test('tracks falling input without a latch and persists virtual relay changes in order', async () => {
    const update = jest.spyOn(Device, 'updateOne').mockResolvedValue({});
    const stream = new rx.Subject();
    const setState = jest.fn();
    const subscription = relay.compile(stream, { deviceId: 'virtual' }, { ...context, setState, relayService }).subscribe();
    stream.next({ value: true });
    stream.next({ value: false });
    await new Promise(resolve => setImmediate(resolve));
    expect(update.mock.calls.map(([filter, change]) => [filter, change.$set.relayOn])).toEqual([
      [{ factoryId, deviceId: 'virtual', deviceType: 'relay' }, true],
      [{ factoryId, deviceId: 'virtual', deviceType: 'relay' }, false],
    ]);
    expect(setState.mock.calls.map(([state]) => state.on)).toEqual([true, false]);
    subscription.unsubscribe();
  });
});

describe('notification dispatcher', () => {
  let create;
  let fetchMock;
  beforeEach(() => {
    jest.replaceProperty(process, 'env', {
      ...process.env,
      NEXUS_NOTIFICATION_FACTORY_ID: factoryId,
      TELEGRAM_BOT_TOKEN: '123:mock-test-token',
      TELEGRAM_CHAT_ID: 'mock-chat',
      DISCORD_WEBHOOK_URL: 'https://discord.com/api/webhooks/123/mock-test-token',
    });
    fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({ ok: true });
    create = jest.spyOn(Alert, 'create').mockImplementation(async data => ({
      ...data,
      createdAt: new Date(),
      save: jest.fn().mockResolvedValue(undefined),
      toObject() { return { ...data, deliveryStatus: this.deliveryStatus }; },
    }));
  });

  test('uses env destinations, renders fields, persists outcomes, and shares the node cooldown', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(100000);
    const config = { messageTemplate: '{{value}}: {{deviceId}} {{metric}} @ {{ts}}', rateLimitMs: 5000 };
    expect(await notificationService.dispatch(config, payload, context)).toEqual({ status: 'sent' });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
      chat_id: 'mock-chat', text: '85: turbine temperature @ 1234',
    });
    expect(create).toHaveBeenCalledWith(expect.objectContaining({
      factoryId, workflowId, nodeId: 'node', triggerValue: 85, deliveryStatus: 'pending',
    }));
    expect(broadcastAlert).toHaveBeenCalledWith(expect.objectContaining({ factoryId, deliveryStatus: 'sent' }));
    jest.advanceTimersByTime(4000);
    expect(await notificationService.dispatch({ provider: 'discord' }, payload, context)).toEqual({ status: 'rate-limited' });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    jest.advanceTimersByTime(1000);
    fetchMock.mockRejectedValueOnce(new Error('Secret-containing provider error'));
    expect(await notificationService.dispatch({ provider: 'discord' }, payload, context)).toEqual({ status: 'failed' });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toMatchObject({ allowed_mentions: { parse: [] } });
    expect(broadcastAlert).toHaveBeenLastCalledWith(expect.objectContaining({ deliveryStatus: 'failed' }));
    expect(JSON.stringify(broadcastAlert.mock.calls)).not.toContain('Secret-containing provider error');

    const anotherFactory = { ...context, factoryId: 'another-factory' };
    expect(await notificationService.dispatch(config, payload, anotherFactory)).toEqual({ status: 'unavailable' });
    expect(create).toHaveBeenCalledTimes(2);
  });

  test('skips false input and aborts in-flight delivery on unsubscribe', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(200000);
    let requestSignal;
    fetchMock.mockImplementation((_url, { signal }) => {
      requestSignal = signal;
      return new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
    });
    const stream = new rx.Subject();
    const setState = jest.fn();
    const subscription = notification.compile(stream, {}, { ...context, setState, notificationService }).subscribe();
    stream.next({ value: false });
    expect(create).not.toHaveBeenCalled();
    stream.next(payload);
    await jest.advanceTimersByTimeAsync(0);
    expect(requestSignal.aborted).toBe(false);
    subscription.unsubscribe();
    expect(requestSignal.aborted).toBe(true);
    await jest.advanceTimersByTimeAsync(0);
    expect(broadcastAlert).toHaveBeenCalledWith(expect.objectContaining({ deliveryStatus: 'cancelled' }));
    expect(setState).not.toHaveBeenCalled();
  });

  test('uses the authenticated factory and persisted configuration for a test message', async () => {
    const { route } = workflowRoutes.stack.find(layer => layer.route?.path === '/:id/nodes/:nodeId/test');
    expect(route.methods.post).toBe(true);
    const handler = route.stack[0].handle;
    const session = jest.spyOn(auth.models[1], 'findOne').mockReturnValue({ lean: async () => ({ factoryId }) });
    const saved = jest.spyOn(Workflow, 'findOne').mockResolvedValue(null);
    const send = async (signedIn, body) => {
      const headers = { origin: 'http://localhost:5173', 'x-nexus-request': '1' };
      if (signedIn) headers.cookie = `nexus_session=${'a'.repeat(64)}`;
      const req = {
        method: 'POST', path: `/${workflowId}/nodes/test-node/test`, headers, body,
        params: { id: workflowId, nodeId: 'test-node' },
        get: key => headers[key.toLowerCase()],
      };
      return new Promise((resolve, reject) => {
        const res = {
          statusCode: 200,
          status(code) { this.statusCode = code; return this; },
          json() { resolve(this.statusCode); },
        };
        auth.protectWrites(req, res, () => auth.guard(req, res, err => err ? reject(err) : handler(req, res)));
      });
    };

    expect(await send(false)).toBe(401);
    expect(session).not.toHaveBeenCalled();
    expect(await send(true)).toBe(404);
    expect(saved).toHaveBeenCalledWith({ _id: workflowId, factoryId });
    expect(fetchMock).not.toHaveBeenCalled();
    saved.mockResolvedValue({
      _id: workflowId, nodes: [{ id: 'test-node', type: 'notification-dispatcher', data: { provider: 'discord' } }],
    });
    expect(await send(true, { provider: 'telegram' })).toBe(200);
    expect(fetchMock.mock.calls[0][0]).toContain('discord.com');
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ alertType: 'notification-test', nodeId: 'test-node' }));
    expect(await send(true)).toBe(429);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
