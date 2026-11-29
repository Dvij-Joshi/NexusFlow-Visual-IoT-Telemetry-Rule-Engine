const { MongoClient } = require(require.resolve('mongodb', {paths:[require.resolve('../backend/package.json')]}));
const { randomUUID } = require('node:crypto');
const { performance } = require('node:perf_hooks');
const { ensureMetricCollection } = require('../backend/src/services/metricCollection');
const { createBuffer, normalize } = require('../backend/src/services/metricIngest');

async function main() {
  const client = new MongoClient(process.env.BENCHMARK_MONGO_URI || 'mongodb://127.0.0.1:27017');
  await client.connect();
  const db = client.db('nexus_bench_' + randomUUID().replaceAll('-', ''));
  try {
    const collection = await ensureMetricCollection(db);
    const startTs = Date.now();
    console.log('| Collection | Writes | Writes/s | p95 ack (ms) | Storage bytes |');
    console.log('|---|---:|---:|---:|---:|');
    for (const target of [collection, db.collection('normal')]) {
      const enqueue = createBuffer(docs => target.insertMany(docs));
      const latency = [];
      const start = performance.now();
      for (let group = 0; group < 50; group++) {
        await Promise.all(Array.from({length:1000}, (_, index) => {
          const i = group * 1000 + index;
          const sent = performance.now();
          const doc = normalize({deviceId:'device-'+(i%100),metric:'temperature',value:20+i%50,ts:startTs+i}, 'bench');
          return enqueue(doc).then(() => latency.push(performance.now()-sent));
        }));
      }
      const elapsed = performance.now()-start;
      await db.admin().command({ fsync: 1 });
      const stats = await db.command({collStats:target.collectionName});
      console.log('| '+[target.collectionName,latency.length,Math.round(latency.length*1000/elapsed),
        latency.sort((a,b)=>a-b)[Math.ceil(latency.length*.95)-1].toFixed(1),stats.storageSize].join(' | ')+' |');
    }
  } finally { try { await db.dropDatabase(); } finally { await client.close(); } }
}
main().catch(err=>{console.error(err.message);process.exitCode=1;});
