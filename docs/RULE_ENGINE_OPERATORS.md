# NexusFlow Rule Engine: Operator & Stream Processing Guide

## 1. Architectural Philosophy
The NexusFlow Rule Engine compiles visual Directed Acyclic Graphs (DAGs) into composable reactive streams powered by **RxJS**. In an industrial IoT environment, sensor data arrives continuously at high frequencies (up to 1,000 samples/sec per machine). Rather than executing repetitive polling queries against the database, the engine evaluates rules *in-flight* as telemetry streams through memory.

This document serves as the formal operator manual for stream processing nodes supported and planned within the NexusFlow execution pipeline.

---

## 2. Telemetry Ingress & Stream Inception

### 2.1 The Observable Stream
Every active pipeline originates from a `SensorNode`. When a sensor telemetry packet arrives over WebSockets or HTTP Ingestion, it is dispatched to the global `Subject`:

```typescript
interface TelemetryPacket {
  deviceId: string;
  timestamp: Date;
  metrics: Record<string, number>;
}
```

The sensor node isolates a single metric channel using the RxJS `map` operator:

```javascript
const metricStream$ = telemetrySource$.pipe(
  filter(pkt => pkt.deviceId === nodeConfig.deviceId),
  map(pkt => ({
    value: pkt[nodeConfig.field],
    timestamp: pkt.timestamp,
    deviceId: pkt.deviceId
  })),
  filter(data => data.value !== undefined && !Number.isNaN(data.value))
);
```

---

## 3. Mathematical Transformation Operators

### 3.1 Simple Moving Average (SMA)
Industrial sensors frequently experience electrical noise, mechanical vibration spikes, and temporary transducer dropouts. The **Moving Average Node** dampens high-frequency jitter by calculating the arithmetic mean over a sliding FIFO window of size $N$.

$$\text{SMA}_t = \frac{1}{N} \sum_{i=0}^{N-1} x_{t-i}$$

#### Execution Semantics:
- **Buffer Size ($N$):** Configured via `windowSize` (default: 5, minimum: 1).
- **Startup Latency:** The operator can emit intermediate running averages while the buffer fills ($k < N$) or wait until a full window of $N$ samples has accumulated.
- **Memory Footprint:** $O(N)$ numeric scalar values per active device subscription.

```javascript
// RxJS sliding window implementation
function createMovingAverage(windowSize) {
  return (source$) =>
    source$.pipe(
      scan((buffer, item) => {
        const next = [...buffer, item.value];
        if (next.length > windowSize) next.shift();
        return next;
      }, []),
      map((buffer) => {
        const sum = buffer.reduce((acc, v) => acc + v, 0);
        return {
          value: Number((sum / buffer.length).toFixed(3)),
          windowSamples: buffer.length
        };
      })
    );
}
```

### 3.2 Exponential Moving Average (EMA)
For time-critical telemetry (e.g. turbine pressure drops), the Exponential Moving Average gives exponentially decreasing weight to older readings:

$$\text{EMA}_t = \alpha \cdot x_t + (1 - \alpha) \cdot \text{EMA}_{t-1}$$

Where smoothing factor $\alpha = \frac{2}{N + 1}$.

---

## 4. Conditional Rule Operators

### 4.1 Static Threshold Check
Evaluates incoming values against a scalar setpoint using standard relational comparisons:

| Operator | Mathematical Expression | Industrial Application |
|---|---|---|
| `>` | $x > T$ | High-temperature cut-off, tank overfill |
| `>=` | $x \ge T$ | Bearing vibration velocity limit (ISO 10816) |
| `<` | $x < T$ | Low lubrication oil pressure, coolant depletion |
| `<=` | $x \le T$ | Vacuum pressure limits |
| `==` | $x = T$ | Discrete machine operating state matching |

#### Stream Implementation:
```javascript
function createThresholdFilter(operator, thresholdValue) {
  return (source$) =>
    source$.pipe(
      filter(data => {
        switch (operator) {
          case '>':  return data.value > thresholdValue;
          case '>=': return data.value >= thresholdValue;
          case '<':  return data.value < thresholdValue;
          case '<=': return data.value <= thresholdValue;
          case '==': return data.value === thresholdValue;
          default:   return false;
        }
      })
    );
}
```

### 4.2 Hysteresis & Deadband Filtering
In fluctuating physical environments, a temperature hovering right around $80.0^\circ\text{C}$ ($79.9^\circ\text{C} \leftrightarrow 80.1^\circ\text{C}$) can trigger alert spamming (chattering).

NexusFlow implements a dual-boundary hysteresis band:
- **Trigger Upper Bound ($T_{high}$):** Alert activates when value rises above $T_{high}$.
- **Reset Lower Bound ($T_{low}$):** Alert deactivates only when value drops below $T_{low} = T_{high} - \Delta_{hysteresis}$.

---

## 5. Derivative & Rate-of-Change Operators

### 5.1 Velocity of Change ($\frac{\Delta x}{\Delta t}$)
Certain failures exhibit rapid rate-of-change before hitting absolute catastrophic thresholds (e.g., sudden thermal surge in compressor bearings).

$$\frac{\Delta x}{\Delta t} = \frac{x_t - x_{t-1}}{t - t-1}$$

If $\frac{\Delta x}{\Delta t} > 15^\circ\text{C}/\text{sec}$, an alert dispatches immediately even if the absolute temperature is currently only $50^\circ\text{C}$.

---

## 6. Sinks & Alert Dispatching
Once conditions pass downstream, the terminal `AlertNode` executes side effects:
1. **Database Audit Log:** Writes document to MongoDB `alerts` collection with device context, rule snapshot, and trigger value.
2. **WebSocket Broadcast:** Emits `telemetry:alert` event to connected dashboard subscribers.
3. **Cooldown Throttle:** Implements RxJS `throttleTime(cooldownMs)` to prevent flooding when a fault persists continuously over minutes.
