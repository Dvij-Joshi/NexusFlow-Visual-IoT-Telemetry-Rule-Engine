const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once, on } = require('node:events');
const { randomUUID } = require('node:crypto');
const http = require('node:http');
const express = require('express');
const mongoose = require('mongoose');
const { io: connect } = require('../../frontend/node_modules/socket.io-client');
const { initSocketServer } = require('../src/sockets/socketServer');
const auth = require('../src/services/auth');
const compiler = require('../src/compiler/streamCompiler');

require('dotenv').config();

async function waitFor(socket, type, matches = () => true) {
  for await (const [event] of on(socket, type, { signal: AbortSignal.timeout(8000) })) {
    if (matches(event)) return event;
  }
}

test('deployed commissioning workflow processes persisted readings and broadcasts scoped updates', { timeout: 40000 }, async () => {
  const dbName = 'nexus_logic_test_' + randomUUID().replaceAll('-', '');
  assert.ok(process.env.MONGODB_URI, 'Set MONGODB_URI to a test MongoDB instance');
  await mongoose.connect(process.env.MONGODB_URI, { dbName, serverSelectionTimeoutMS: 5000 });

  const app = express();
  const server = http.createServer(app);
  const io = initSocketServer(server);
  let socket;
  let otherSocket;
  const nativeFetch = global.fetch;
  try {
    await Promise.all(auth.models.map(model => model.init()));
    app.use('/api', auth.protectWrites);
    app.use(express.json());
    app.use('/api/auth', auth.authRouter(() => {}));
    app.use('/api', auth.guard);
    app.use('/api/devices', require('../src/routes/deviceRoutes'));
    app.use('/api/workflows', require('../src/routes/workflowRoutes'));
    app.use('/api/telemetry', require('../src/routes/telemetryRoutes'));
    app.use('/api/alerts', require('../src/routes/alertRoutes'));
    app.use(require('../src/middleware/errorHandler'));
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const url = 'http://127.0.0.1:' + server.address().port;
    const defaults = { 'Content-Type': 'application/json', Origin: 'http://localhost:5173', 'X-Nexus-Request': '1' };
    const request = (route, method, payload, headers = defaults) => nativeFetch(url + '/api/' + route, {
      method, headers, body: payload === undefined ? undefined : JSON.stringify(payload), signal: AbortSignal.timeout(8000),
    });
    const enroll = async email => {
      const result = await request('auth/register', 'POST', { email, password: 'temporary integration passphrase' });
      assert.equal(result.status, 200);
      return { ...defaults, Cookie: result.headers.get('set-cookie').split(';')[0] };
    };
    const connectFactory = async headers => {
      const client = connect(url, { autoConnect: false, transports: ['websocket'], extraHeaders: headers, reconnection: false });
      const connected = once(client, 'connect', { signal: AbortSignal.timeout(8000) });
      client.connect();
      try {
        await connected;
        return client;
      } catch (error) {
        client.close();
        throw error;
      }
    };

    const headers = await enroll('logic-operator@example.test');
    const otherHeaders = await enroll('separate-factory@example.test');
    socket = await connectFactory(headers);
    otherSocket = await connectFactory(otherHeaders);
    const otherEvents = [];
    otherSocket.onAny(type => otherEvents.push(type));
    const providerRequests = [];
    process.env.NEXUS_NOTIFICATION_FACTORY_ID = (await auth.lookup({ cookie: headers.Cookie })).factoryId;
    process.env.TELEGRAM_BOT_TOKEN = '123:test-stub';
    process.env.TELEGRAM_CHAT_ID = '123';
    global.fetch = async (target, options) => {
      assert.match(String(target), /^https:\/\/api\.telegram\.org\/bot123:test-stub\/sendMessage$/);
      providerRequests.push(JSON.parse(options.body));
      return new Response('{"ok":true}');
    };

    const { WORKFLOW_TEMPLATES } = await import('../../frontend/src/utils/workflowTemplates.js');
    const demo = WORKFLOW_TEMPLATES.find(template => template.id === 'commissioning-logic-demo');
    assert.ok(demo, 'Commissioning workflow template exists');
    const { name, nodes, edges } = demo;
    const gate = nodes.find(node => node.type === 'and-or-gate');
    const gauge = nodes.find(node => node.type === 'pressure-gauge');
    const relay = nodes.find(node => node.type === 'relay');
    const notification = nodes.find(node => node.type === 'notification-dispatcher');
    const relayDevice = relay.data.deviceId;
    const sensorId = nodes.find(node => node.type === 'sensor').data.deviceId;

    for (const handle of ['unknown', 'in-2']) {
      const malformedEdges = edges.map(edge => edge.target === gate.id && edge.targetHandle === 'in-1' ? { ...edge, targetHandle: handle } : edge);
      const rejected = await request('workflows', 'POST', { name, nodes, edges: malformedEdges }, headers);
      assert.equal(rejected.status, 400, `Expected invalid gate handle ${handle} to be rejected`);
    }
    const initialWorkflows = await (await request('workflows', 'GET', undefined, headers)).json();
    assert.equal(initialWorkflows.count, 0);

    const deployed = await request('workflows', 'POST', { name, nodes, edges, isActive: true }, headers);
    assert.equal(deployed.status, 201);
    const { data: workflow } = await deployed.json();
    const id = workflow._id;
    assert.deepEqual(workflow.edges.map(({ id, targetHandle }) => [id, targetHandle]), edges.map(({ id, targetHandle }) => [id, targetHandle]));
    assert.deepEqual(workflow.nodes.find(node => node.id === gauge.id).data, gauge.data);

    const pulses = [];
    socket.on('edge-pulse', event => pulses.push(event));
    const expected = Promise.all([
      waitFor(socket, 'telemetry', event => event.deviceId === sensorId),
      waitFor(socket, 'node-state', event => event.nodeId === gate.id && event.value === true),
      waitFor(socket, 'node-state', event => event.nodeId === gauge.id && event.value === 194),
      waitFor(socket, 'node-state', event => event.nodeId === relay.id && event.on === true),
      waitFor(socket, 'alert', event => event.nodeId === notification.id && event.deliveryStatus === 'sent'),
    ]);
    const ingested = await request('telemetry', 'POST', { deviceId: sensorId, temperature: 90 }, headers);
    assert.equal(ingested.status, 201);
    const [telemetry, gateState, gaugeState, relayState, alert] = await expected;
    assert.equal(telemetry.temperature, 90);
    assert.equal(gaugeState.unit, '°F');
    [gateState, gaugeState, relayState, alert].forEach(event => assert.equal(event.workflowId, id));
    assert.deepEqual(pulses.map(event => event.edgeId).sort(), edges.map(edge => edge.id).sort());
    assert.ok(pulses.every(event => event.workflowId === id && Number.isFinite(event.ts)));
    assert.equal(providerRequests.length, 1);

    const devices = await (await request('devices', 'GET', undefined, headers)).json();
    assert.equal(devices.data.find(device => device.deviceId === relayDevice)?.relayOn, true);
    const history = await (await request('alerts', 'GET', undefined, headers)).json();
    assert.equal(history.data.find(entry => entry.alertId === alert.alertId)?.deliveryStatus, 'sent');
    const acknowledged = waitFor(socket, 'alert', event => event.alertId === alert.alertId && event.acknowledgedAt);
    const ack = await request(`alerts/${alert.alertId}/acknowledge`, 'PATCH', undefined, headers);
    assert.equal(ack.status, 200);
    await acknowledged;
    assert.deepEqual(otherEvents, []);

    const oldPipeline = compiler.activePipelines.get(id);
    const redeployed = await request(`workflows/${id}`, 'PUT', { name, nodes, edges, isActive: true }, headers);
    assert.equal(redeployed.status, 200);
    assert.equal(oldPipeline.subscription.closed, true);
    assert.equal(oldPipeline.ingress$.observed, false);
    assert.notEqual(compiler.activePipelines.get(id), oldPipeline);
  } finally {
    global.fetch = nativeFetch;
    for (const id of compiler.activePipelines.keys()) compiler.stopWorkflow(id);
    socket?.close();
    otherSocket?.close();
    server.closeAllConnections();
    await io.close();
    if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
