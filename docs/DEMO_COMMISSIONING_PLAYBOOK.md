# Live Logic Commissioning Demo Playbook

This playbook describes how to demonstrate the **Live Logic Commissioning** template (`commissioning-logic-demo`) end-to-end across a 3-person team.

## Circuit Topology

1. **`Simulated turbine`** (`sensor`, `TURBINE_01`, `temperature`)
2. **`Convert °C to °F`** (`gearbox`, `mode: "c-to-f"`)
3. **Parallel Branches from Gearbox**:
   - **`Live turbine temperature`** (`pressure-gauge`, `50–240 °F`, `warning: 158`, `critical: 176`)
   - **`Overheat at 176 °F`** (`threshold`, `> 176`) → `in-1` of **`AND / OR gate`**
   - **`Interlock at 158 °F`** (`threshold`, `> 158`) → `in-2` of **`AND / OR gate`**
4. **`AND / OR gate`** (`mode: "AND"`, `maxAgeMs: 5000`) → **`Relief valve`** (`cooldown`, `1000 ms`)
5. **Parallel Actuators**:
   - **`Relay`** (`DEMO_RELAY`, `onWhen: "truthy"`, `latch: false`)
   - **`Notification dispatcher`** (`provider: "telegram"`)

## Three-Stage Telemetry Walkthrough

| Stage | Input (`TURBINE_01`) | Converted Output | Gauge Zone | Gate & Relay State |
| :--- | :--- | :--- | :--- | :--- |
| **1. Normal** | `60 °C` | `140 °F` | `normal` (green) | `in-1` closed, `in-2` closed → `Gate closed`, `Relay OFF` |
| **2. Warning** | `75 °C` | `167 °F` | `warning` (amber) | `in-2` passes (`167 > 158`), `in-1` blocks → `Gate closed` |
| **3. Critical** | `90 °C` | `194 °F` | `critical` (red) | Both pass → `Gate open`, `Cooldown · 1.0 s`, `Relay ON` (`DEMO_RELAY` persisted in MongoDB) |
| **4. Expiry (after 5s)** | *(no new spike)* | — | — | `5000 ms` gate freshness expires → `Gate closed`, `Relay OFF` |

## 3-Person Presentation Split

- **Backend & Stream Engine**: Express routes, `factoryId` isolation, `graphParser.js` + `streamCompiler.js` RxJS compilation, `relayService.js`, `notificationService.js`, Socket.IO broadcasts, and Jest/integration tests.
- **Factory Floor & Visual Nodes**: `FlowCanvas.jsx` (`@xyflow/react`), `PlantMachine.jsx`, `FactoryEquipment.jsx` (`PressureDial`, `ConveyorEdge`), `NodeSidebar.jsx`, `NodeConfigPanel.jsx`, `workflowValidator.js` (DAG cycle check & gate port validation), and shared `nodes/index.js` contract.
- **Auth, Monitoring & Demo Driver**: `FactoryAccess.jsx`, `App.jsx`, `DeviceTrends.jsx`, `AlertsFeed.jsx`, `CheckSimulation.jsx`, and driving the live `60 → 75 → 90 °C` test sequence.
