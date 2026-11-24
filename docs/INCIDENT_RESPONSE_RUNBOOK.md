# NexusFlow Industrial Incident Response & Alert Runbook

## 1. Purpose & Incident Scope
This runbook defines operational guidelines for responding to anomalous conditions detected by NexusFlow's real-time IoT rule engine. It provides plant operators, system administrators, and site reliability engineers with triage protocols, acknowledgment workflows, and root cause diagnosis procedures.

---

## 2. Severity Classification Matrix

| Severity Level | Color Code | Response SLA | System Action | Operator Protocol |
|---|---|---|---|---|
| **Critical** | Rose Red (`#f43f5e`) | Immediate (< 5 min) | Automatic audio-visual dashboard alarm; optional PLC interlock trigger | Halt affected machinery line if safety envelope breached; dispatch onsite technician. |
| **High** | Orange/Amber (`#f59e0b`) | < 15 min | Persistent red alert banner; WebSocket push to mobile operators | Inspect live telemetry stream; verify cooling/lubrication systems. |
| **Warning / Medium**| Yellow (`#eab308`) | < 60 min | Alert queued in dashboard feed; logged to audit history | Monitor rate of change; check predictive wear trends. |
| **Info / Low** | Cyan (`#06b6d4`) | Non-urgent | Logged to database for shift handover report | Informational log for batch maintenance tracking. |

---

## 3. Incident Lifecycle & Resolution Flow

```text
[Stream Engine Threshold Breach]
               |
               v
  [1. Incident Raised & Alert Broadcast via WS]
               |
               v
  [2. Operator Triage in AlertsFeed UI]
               |
               v
  [3. Investigation & Machine Setpoint Adjustment]
               |
               v
  [4. Resolution with Operator Note (PATCH /api/alerts/:id/resolve)]
               |
               v
  [5. Archival in Historical Audit Log]
```

---

## 4. Operator Acknowledgment & Resolution API

When an operator reviews and remedies a physical condition, they must resolve the alert with a descriptive `resolveNote` for industrial compliance (ISO 9001 / OSHA):

### 4.1 Resolution Request
- **Endpoint:** `PATCH /api/alerts/:id/resolve`
- **Headers:** `Content-Type: application/json`
- **Payload:**
  ```json
  {
    "resolveNote": "Replaced thermal sensor coupling on Turbine 01. Operating temperature stabilized at 72°C."
  }
  ```

### 4.2 Resolution Response
```json
{
  "success": true,
  "data": {
    "_id": "673f1a2b8e3c4a0012345678",
    "deviceId": "TURBINE_01",
    "severity": "High",
    "isResolved": true,
    "resolvedAt": "2026-11-24T16:45:00.000Z",
    "resolveNote": "Replaced thermal sensor coupling on Turbine 01. Operating temperature stabilized at 72°C."
  }
}
```

---

## 5. Troubleshooting Streaming & Pipeline Anomalies

### 5.1 Symptom: Live Telemetry Stalls on Dashboard
1. **Check WebSocket Connection:** Verify the top navbar status pill shows `WebSocket Live`. If disconnected, verify port 5000 is reachable and CORS origin allows the frontend host.
2. **Verify Simulator Process:** If in development or staging, check that the simulator is generating readings (`POST /api/simulator/start`).
3. **Database Health:** Check MongoDB connection status with `GET /api/health`.

### 5.2 Symptom: Alerts Not Triggering Despite High Sensor Readings
1. **Rule Setpoint Check:** Open the Visual Rule Builder tab, click the `Threshold Check` node, and verify the comparison operator and setpoint value.
2. **Device ID Matching:** Ensure the `SensorNode` device ID matches the exact uppercase device identifier emitting telemetry (e.g., `TURBINE_01`).
3. **Pipeline Active Flag:** Verify that the workflow has `isActive: true` saved to MongoDB.

### 5.3 Symptom: Moving Average Lagging Behind Sudden Spike
- By design, a Simple Moving Average of window size $N$ dampens spikes. If immediate surge detection is required, connect the `SensorNode` output directly to the `Threshold Check` node, or configure a parallel branch with zero window filtering.
