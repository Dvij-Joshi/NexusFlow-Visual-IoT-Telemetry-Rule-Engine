# Graph Report - NexusFlow-Visual-IoT-Telemetry-Rule-Engine  (2026-11-29)

## Corpus Check
- 71 files · ~31,352 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: .css 3, (none) 2, .example 1)

## Summary
- 487 nodes · 816 edges · 23 communities (21 shown, 2 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 41 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `f2962403`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Frontend Dependencies
- React UI Components
- Backend Dependencies
- Workflow & Database Layer
- api.test.js
- streamCompiler.js
- telemetryRoutes.js
- Telemetry APIs
- NexusFlow Database Schema
- FlowCanvas.jsx
- useWorkflowState.js
- mockGenerator.js
- seed.js
- server.js
- e2e-pipeline.test.js
- deviceRoutes.js
- auth.js
- alertRoutes.js
- Workflow.js
- NexusFlow
- PlantMachine.jsx

## God Nodes (most connected - your core abstractions)
1. `react` - 26 edges
2. `NexusFlow` - 20 edges
3. `lucide-react` - 17 edges
4. `FlowCanvasInner()` - 14 edges
5. `@xyflow/react` - 13 edges
6. `mongoose` - 13 edges
7. `App()` - 12 edges
8. `NexusFlow Database Setup Guide` - 11 edges
9. `express` - 11 edges
10. `authRouter()` - 10 edges

## Surprising Connections (you probably didn't know these)
- `FlowCanvasInner()` --indirect_call--> `PlantMachine()`  [INFERRED]
  frontend/src/components/GraphEditor/FlowCanvas.jsx → frontend/src/components/GraphEditor/PlantMachine.jsx
- `FlowCanvasInner()` --indirect_call--> `ConveyorEdge()`  [INFERRED]
  frontend/src/components/GraphEditor/FlowCanvas.jsx → frontend/src/components/GraphEditor/FactoryEquipment.jsx
- `FlowCanvasInner()` --calls--> `JsonExportModal()`  [EXTRACTED]
  frontend/src/components/GraphEditor/FlowCanvas.jsx → frontend/src/components/GraphEditor/JsonExportModal.jsx
- `FlowCanvasInner()` --calls--> `useWorkflowState()`  [EXTRACTED]
  frontend/src/components/GraphEditor/FlowCanvas.jsx → frontend/src/hooks/useWorkflowState.js
- `NodeConfigPanel()` --calls--> `getDevices()`  [EXTRACTED]
  frontend/src/components/GraphEditor/NodeConfigPanel.jsx → frontend/src/services/api.js

## Import Cycles
- None detected.

## Communities (23 total, 2 thin omitted)

### Community 0 - "Frontend Dependencies"
Cohesion: 0.07
Nodes (38): dependencies, axios@^1.7.9, clsx@^2.1.1, lucide-react@^0.475.0, react@^18.3.1, react-dom@^18.3.1, recharts@^2.15.1, tailwind-merge@^3.0.1 (+30 more)

### Community 1 - "React UI Components"
Cohesion: 0.07
Nodes (21): socket.io-client@^4.8.1, AccountProfile(), App(), merge(), AlertsFeed(), getSeverityStyle(), DeviceBar(), LiveTelemetryChart() (+13 more)

### Community 2 - "Backend Dependencies"
Cohesion: 0.08
Nodes (28): author, dependencies, dotenv@^16.4.7, mongoose@^8.9.5, rxjs@^7.8.1, socket.io@^4.8.1, description, devDependencies (+20 more)

### Community 3 - "Workflow & Database Layer"
Cohesion: 0.36
Nodes (7): createWorkflow(), deleteWorkflow(), getAllWorkflows(), getWorkflowById(), mongoose, updateWorkflow(), express

### Community 4 - "api.test.js"
Cohesion: 0.22
Nodes (8): router, app, cors, dotenv, express, mongoose, path, request

### Community 5 - "streamCompiler.js"
Cohesion: 0.20
Nodes (4): GraphParser, { filter, map }, StreamCompiler, { Subject }

### Community 6 - "telemetryRoutes.js"
Cohesion: 0.18
Nodes (12): getLatestTelemetry(), getRecentTelemetry(), getTelemetryHistory(), getTelemetryStats(), ingestBatchTelemetry(), ingestTelemetry(), mongoose, Telemetry (+4 more)

### Community 7 - "Telemetry APIs"
Cohesion: 0.05
Nodes (41): Alert APIs, DELETE /api/devices/:deviceId, DELETE /api/workflows/:id, Device APIs, GET /api/alerts/:alertId, GET /api/alerts — List Alerts (Paginated), GET /api/devices/:deviceId, GET /api/devices — List Devices (+33 more)

### Community 10 - "NexusFlow Database Schema"
Cohesion: 0.11
Nodes (17): 1. Devices Collection, 2. Telemetry Collection (Time-Series), 3. Workflows Collection, 4. Alerts Collection, Collection Relationships, Edge Sub-Schema, Example Document, Example Document (+9 more)

### Community 11 - "FlowCanvas.jsx"
Cohesion: 0.09
Nodes (25): CircuitTest(), comparisons, ConveyorEdge(), equipment, Gauge(), MachineArt(), MachineNode, FlowCanvasInner() (+17 more)

### Community 12 - "useWorkflowState.js"
Cohesion: 0.22
Nodes (11): JsonExportModal(), generateNodeId(), getSavedLocalDraft(), INITIAL_EDGES, INITIAL_NODES, useWorkflowState(), downloadWorkflowJson(), exportWorkflowToJsonString() (+3 more)

### Community 13 - "mockGenerator.js"
Cohesion: 0.12
Nodes (7): devices, dotenv, generateReading(), http, path, run(), sendReading()

### Community 14 - "seed.js"
Cohesion: 0.15
Nodes (13): Alert, alertSchema, mongoose, Device, deviceSchema, mongoose, dotenv, mongoose (+5 more)

### Community 15 - "server.js"
Cohesion: 0.13
Nodes (13): connectDB(), mongoose, errorHandler(), router, router, app, cors, dotenv (+5 more)

### Community 16 - "e2e-pipeline.test.js"
Cohesion: 0.20
Nodes (9): cors@^2.8.5, app, cors, dotenv, express, mongoose, path, request (+1 more)

### Community 17 - "deviceRoutes.js"
Cohesion: 0.39
Nodes (7): createDevice(), deleteDevice(), getAllDevices(), getDeviceById(), getDeviceMetrics(), updateDevice(), express

### Community 18 - "auth.js"
Cohesion: 0.07
Nodes (35): AlertService, allowedOrigin(), Attempt, authRouter(), cookieOptions, crypto, digest(), express (+27 more)

### Community 19 - "alertRoutes.js"
Cohesion: 0.31
Nodes (7): express@^4.21.2, getAlertById(), getAlerts(), resolveAlert(), express, router, express

### Community 20 - "Workflow.js"
Cohesion: 0.33
Nodes (5): edgeSchema, mongoose, nodeSchema, Workflow, workflowSchema

### Community 21 - "NexusFlow"
Cohesion: 0.05
Nodes (43): 1. Clone the Repository, 1. Telemetry Collection, 1. Visual Workflow Builder, 2. Backend Setup, 2. Dynamic Stream Compiler, 2. Workflows Collection, 3. Frontend Setup, 3. Time-Series Data Storage (+35 more)

### Community 22 - "PlantMachine.jsx"
Cohesion: 0.29
Nodes (16): beacon(), bolt(), brass, disk(), drums(), finish(), gauge(), paint (+8 more)

## Knowledge Gaps
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `FlowCanvas.jsx` to `Frontend Dependencies`, `React UI Components`, `useWorkflowState.js`, `PlantMachine.jsx`?**
  _High betweenness centrality (0.142) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `FlowCanvasInner()` (e.g. with `ConveyorEdge()` and `PlantMachine()`) actually correct?**
  _`FlowCanvasInner()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Should `Frontend Dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.06666666666666667 - nodes in this community are weakly interconnected._
- **Why does `mongoose` connect `seed.js` to `Backend Dependencies`, `Workflow & Database Layer`, `api.test.js`, `telemetryRoutes.js`, `server.js`, `e2e-pipeline.test.js`, `auth.js`, `Workflow.js`?**
  _High betweenness centrality (0.122) - this node is a cross-community bridge._
- **Should `React UI Components` be split into smaller, more focused modules?**
  _Cohesion score 0.07400555041628122 - nodes in this community are weakly interconnected._
- **Why does `express` connect `alertRoutes.js` to `Backend Dependencies`, `Workflow & Database Layer`, `api.test.js`, `telemetryRoutes.js`, `server.js`, `e2e-pipeline.test.js`, `deviceRoutes.js`, `auth.js`?**
  _High betweenness centrality (0.115) - this node is a cross-community bridge._
- **Should `Backend Dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.08374384236453201 - nodes in this community are weakly interconnected._