const mongoose = require('mongoose');

function normalize(input, factoryId) {
  const { deviceId, metric, value, unit, ts = Date.now(), meta = {} } = input || {};
  if (!factoryId || ![deviceId, metric].every(x => typeof x === 'string' && x.trim() && x.length <= 128)
      || !Number.isSafeInteger(ts) || !Number.isFinite(new Date(ts).getTime())
      || value == null || !['number','string','boolean','object'].includes(typeof value)
      || (typeof value === 'number' && !Number.isFinite(value))
      || (unit !== undefined && typeof unit !== 'string') || !meta || typeof meta !== 'object' || Array.isArray(meta)) {
    throw Object.assign(new Error('Invalid metric payload'), { status: 400 });
  }
  return { factoryId, deviceId, metric, value, ...(unit === undefined ? {} : {unit}), ts: new Date(ts), meta: {...meta, deviceId, metric} };
}

function createBuffer(write, { maxDocs = 500, intervalMs = 20 } = {}) {
  let pending = [], timer, writing = false;
  async function flush() {
    if (writing || !pending.length) return;
    clearTimeout(timer);
    timer = undefined;
    writing = true;
    const batch = pending.splice(0, maxDocs);
    try {
      await write(batch.map(item => item.doc));
      batch.forEach(item => item.resolve());
    } catch (err) {
      batch.forEach(item => item.reject(err));
    } finally {
      writing = false;
      schedule();
    }
  }
  function schedule() {
    if (writing || !pending.length) return;
    if (pending.length >= maxDocs) void flush();
    else if (!timer) timer = setTimeout(flush, intervalMs);
  }
  return doc => new Promise((resolve, reject) => {
    if (pending.length >= 20000) return reject(Object.assign(new Error('Ingestion queue full'), {status:503}));
    pending.push({doc, resolve, reject});
    schedule();
  });
}

const enqueue = createBuffer(docs => mongoose.connection.db.collection('telemetry').insertMany(docs));
async function ingest(input, factoryId) {
  const doc = normalize(input, factoryId);
  await enqueue(doc);
  const reading = {...doc, ts:doc.ts.getTime()};
  require('../compiler/streamCompiler').processTelemetry(reading);
  require('../sockets/socketServer').broadcastTelemetry(reading);
}
module.exports = { createBuffer, normalize, ingest };
