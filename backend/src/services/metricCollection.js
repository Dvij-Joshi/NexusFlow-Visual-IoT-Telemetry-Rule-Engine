const options = { timeField: 'ts', metaField: 'meta', granularity: 'seconds' };

async function ensureMetricCollection(db) {
  try {
    await db.createCollection('telemetry', { timeseries: options });
  } catch (err) {
    if (err.code !== 48) throw err;
    const collection = await db.listCollections({ name: 'telemetry' }).next();
    if (!Object.entries(options).every(([key, value]) => collection?.options?.timeseries?.[key] === value)) {
      throw new Error('Existing telemetry collection has incompatible time-series options');
    }
  }
  return db.collection('telemetry');
}

module.exports = { ensureMetricCollection };
