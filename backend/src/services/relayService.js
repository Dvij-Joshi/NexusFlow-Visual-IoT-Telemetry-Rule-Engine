const Device = require('../models/Device');

const writes = new Map();

async function setState({ factoryId, deviceId, on }) {
  if (!factoryId || !deviceId) throw new Error('A factory and relay device are required');
  const key = JSON.stringify([factoryId, deviceId]);
  const previous = writes.get(key) || Promise.resolve();
  const write = previous.catch(() => {}).then(async () => {
    await Device.updateOne(
      { factoryId, deviceId, deviceType: 'relay' },
      { $set: { relayOn: on, status: 'online', lastSeen: new Date() }, $setOnInsert: { deviceName: deviceId, unit: '' } },
      { upsert: true, runValidators: true },
    );
  });
  writes.set(key, write);
  try {
    await write;
  } finally {
    if (writes.get(key) === write) writes.delete(key);
  }
}

module.exports = { setState };
