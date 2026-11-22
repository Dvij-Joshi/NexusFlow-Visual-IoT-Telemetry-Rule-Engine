# NexusFlow Industrial IoT Telemetry Pipeline Guide

## 1. High-Throughput Ingestion Overview
NexusFlow processes continuous streams of industrial telemetry originating from PLCs, edge gateways, and physical field sensors. To simultaneously guarantee low-latency real-time alerting (<50ms) and durable historical analytics, NexusFlow employs a **Dual-Path Ingestion Architecture**:

1. **The Hot Reactive Path (Stream Processing):** Telemetry flows through in-memory RxJS pipeline observables for zero-disk-latency condition checks, windowed averaging, and real-time dashboard WebSocket broadcasting.
2. **The Warm Analytical Path (Database Ingestion):** Telemetry is batched and bulk-written into MongoDB Time-Series Collections for audit logging and historical trend analysis.

```text
[Field Sensor] --(MQTT/HTTP)--> [Ingestion Gateway]
                                        |
                 +----------------------+----------------------+
                 |                                             |
                 v (Hot Path: in-memory)                       v (Warm Path: batched)
         [RxJS Rule Engine]                           [Bulk Write Buffer]
                 |                                             |
                 v                                             v
     [Real-Time Alerts & WS]                       [MongoDB Time-Series DB]
```

---

## 2. Ingestion Protocols & Format Standards

### 2.1 Supported Transport Layer Formats
Field devices emit telemetry to NexusFlow via two primary interfaces:
- **HTTP/REST Endpoint:** `POST /api/telemetry` for edge gateways sending batch or periodic bursts.
- **WebSocket Gateway:** Full-duplex streaming over Socket.IO for low-overhead sensor multiplexing.

### 2.2 Telemetry Ingestion Payload Schema
```json
{
  "deviceId": "TURBINE_01",
  "timestamp": "2026-11-22T12:00:00.000Z",
  "metrics": {
    "temperature": 78.45,
    "pressure": 112.8,
    "vibration": 3.82,
    "rpm": 3600
  },
  "metadata": {
    "firmwareVersion": "v2.1.4",
    "facility": "Sector-4B",
    "gatewayId": "GW_NORTH_01"
  }
}
```

---

## 3. Buffering, Batching & Backpressure Management

### 3.1 Why Buffering is Critical in Industrial IoT
Individual database write operations per sensor reading ($O(1)$ disk I/O per packet) will exhaust database connection pools when handling 10,000+ metrics/sec. 

NexusFlow employs a dual-trigger buffering strategy:
- **Time Threshold ($T_{max}$):** Flush buffer every 1,000ms.
- **Size Threshold ($S_{max}$):** Flush immediately if buffer reaches 500 packets.

$$\text{Flush Trigger} = (t_{elapsed} \ge 1000\text{ms}) \lor (|Buffer| \ge 500)$$

### 3.2 RxJS Buffer Time Implementation
```javascript
import { bufferTime, filter } from 'rxjs/operators';

telemetrySubject$.pipe(
  bufferTime(1000, null, 500),
  filter(batch => batch.length > 0)
).subscribe(async (batch) => {
  try {
    await TelemetryModel.insertMany(batch, { ordered: false });
  } catch (err) {
    logger.error('Bulk telemetry insert error:', err);
  }
});
```

---

## 4. MongoDB Time-Series Optimization

### 4.1 Time-Series Collection Configuration
NexusFlow leverages native MongoDB Time-Series collections configured specifically for industrial time-series access patterns:

```javascript
db.createCollection("telemetries", {
  timeseries: {
    timeField: "timestamp",
    metaField: "metadata",
    granularity: "seconds"
  }
});
```

### 4.2 Storage Compaction & Columnar Compression
- Data with identical `metadata.deviceId` is automatically bucketed on disk into compressed columnar blocks.
- B-Tree indexes are maintained on `{ "metadata.deviceId": 1, "timestamp": -1 }`, enabling sub-millisecond lookups for device history queries.

---

## 5. Failure Recovery & Sensor Disconnection Handling

### 5.1 Heartbeat & Staleness Detection
Industrial gateways may lose network connectivity unexpectedly. The rule engine tracks the last seen timestamp of each active device:
- **Stale Warning:** Emitted if no telemetry packet is received for $> 30\text{ seconds}$.
- **Offline Fault:** Dispatched if silent for $> 120\text{ seconds}$.

### 5.2 Out-of-Order Timestamp Reordering
In networks with variable packet latency (e.g. cellular LTE gateways), readings may arrive out of chronological order. The sliding window buffer sorts items within a 2-second jitter window before dispatching to downstream threshold checkers.
