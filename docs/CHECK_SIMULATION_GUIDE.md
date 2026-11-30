# Check Simulation & All-Components Verification Guide

`CheckSimulation.jsx` provides an automated diagnostic matrix inside the NexusFlow Studio (`Check simulation` tab) that deploys the `All-Components System Test` template (`all-components-system-test`) and compares **Intended Value** against live **Actual Simulation Value** across all 26 nodes (covering all 23 registered node definitions in `nodes/index.js`).

## Architecture Overview

1. **Workflow Deployment**:
   - Reads `all-components-system-test` from `frontend/src/utils/workflowTemplates.js`.
   - Creates or updates the active workflow via `/api/workflows`, compiling both `InputMachine` sources and `PlantMachine` logic operators in `backend/src/compiler/inputGraph.js`.
2. **Real-Time Socket Observation**:
   - Buffers early `node-state`, `edge-pulse`, and `device-status` events during workflow creation so compile-time status emissions (such as `mqtt-subscriber` initial connection state) are never dropped.
   - Tracks `alert` events per `deviceId` to verify downstream alarm creation.

## Four-Phase Verification Sequence

| Phase | Stimulus | Verified Nodes | Expected Result |
| :--- | :--- | :--- | :--- |
| **Phase 1 (2.1s)** | Auto-running source timers (`1.5s` interval) & `dht22` | `simulated-sensor`, `generic-sensor`, `mock-modbus`, `mock-opc-ua`, `esp32-gateway`, `raspberry-pi-gateway`, `dht22`, `movingAverage`, `http-source`, `mqtt-subscriber` | Numeric ranges + units match presets; `dht22` emits both `°C` and `%`; `dht_avg` smooths only temperature. |
| **Phase 2 (1.2s)** | `POST /api/telemetry` `{ deviceId: "TURBINE_TEST_01", temperature: 90 }` | `sensor`, `movingAverage`, `threshold` (`°C` & `°F`), `alert`, `gearbox`, `pressure-gauge`, `and-or-gate`, `relief-valve`, `relay`, `notification-dispatcher` | `90 °C` converts to `194 °F` (`critical` zone), both thresholds pass, `and-or-gate` opens (`true`), `relief-valve` arms cooldown, `relay` switches `ON`, alert raised. |
| **Phase 3 (1.2s)** | `POST /api/ingest` valid JSON `{"data":{"temp":42.5}}` then malformed `{broken-json` | `sensor` (`Raw JSON Ingress`), `payload-parser`, `mqtt-publisher` | Valid payload extracts `42.5 °C`; malformed payload increments drop count to `1 dropped`. |
| **Phase 4 (5.5s)** | `POST /api/ingest` `{ deviceId: "PHONE_TEST_01", metric: "vibration", value: 7 }` + silence wait | `phone-sensor-bridge`, `heartbeat-detector` | `Phone Bridge` reports `7`; `Device Watchdog` transitions `online -> offline` after `5000 ms` of silence. |

## Expected Fallback States in Local Development

- **`http-source`**: Reports `Feed unavailable` unless `HTTP_SOURCE_FEEDS` is configured on the backend.
- **`mqtt-subscriber` / `mqtt-publisher`**: Reports `connecting` or `disconnected` when no local Mosquitto broker is listening on `mqtt://127.0.0.1:1883`.
- **`notification-dispatcher`**: Reports `unavailable` unless `NEXUS_NOTIFICATION_FACTORY_ID` and Telegram/Discord credentials are configured in `backend/.env`.
