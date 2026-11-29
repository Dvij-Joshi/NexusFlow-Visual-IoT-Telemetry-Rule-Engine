# Local MongoDB ingestion benchmark

Measured on 2026-11-29 with `node scripts/benchmark.js` against local MongoDB.
Each collection received the same 50,000 readings from 100 devices through the
application's validation and insert buffer. Latency runs from enqueue to Mongo
acknowledgment. This measures the storage path and excludes HTTP, authentication,
and socket fanout. Storage is collStats.storageSize after a checkpoint, excluding indexes.

| Collection | Writes | Writes/s | p95 ack (ms) | Storage bytes |
|---|---:|---:|---:|---:|
| telemetry | 50000 | 46987 | 20.1 | 24576 |
| normal | 50000 | 110564 | 8.9 | 1572864 |
