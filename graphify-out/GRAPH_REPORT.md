# Graph Report - NexusFlow-Visual-IoT-Telemetry-Rule-Engine  (2026-11-29)

## Corpus Check
- 123 files · ~50,331 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: .css 3, (none) 2, .example 1)

## Summary
- 787 nodes · 1258 edges · 51 communities (45 shown, 6 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 71 edges (avg confidence: 0.87)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `6fc398d9`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Frontend Dependencies
- api.js
- Backend Dependencies
- Workflow & Database Layer
- api.test.js
- StreamCompiler
- telemetryRoutes.js
- Telemetry APIs
- NexusFlow Database Schema
- react
- useWorkflowState.js
- mockGenerator.js
- seed.js
- server.js
- e2e-pipeline.test.js
- deviceRoutes.js
- auth.js
- Alert.js
- Workflow.js
- NexusFlow
- PlantMachine.jsx
- input-deploy.integration.cjs
- Change record
- NexusFlow Rule Engine: Operator & Stream Processing Guide
- logic-nodes.test.js
- logic-workflow.integration.cjs
- PlantMachine.jsx
- benchmark.js
- FlowCanvas.jsx
- App.jsx
- inputDefinition.js
- 2. Supported Node Types & Data Contracts
- action-nodes.test.js
- NexusFlow Database Setup Guide
- socketServer.js
- mongo
- NexusFlow Industrial IoT Telemetry Pipeline Guide
- FactoryAccess.jsx
- CircuitTest.jsx
- notificationService.js
- README.md
- Project instructions for agents
- 3. Workflows Collection
- Testing deployed factory logic
- relay.js
- graphParser.js
- 4. Alerts Collection
- 3. Buffering, Batching & Backpressure Management
- NODE_CONTRACT.md

## God Nodes (most connected - your core abstractions)
1. `react` - 29 edges
2. `NexusFlow` - 21 edges
3. `Change record` - 18 edges
4. `mongoose` - 16 edges
5. `lucide-react` - 16 edges
6. `FlowCanvasInner()` - 16 edges
7. `App()` - 15 edges
8. `@xyflow/react` - 14 edges
9. `express` - 12 edges
10. `NexusFlow project context` - 12 edges

## Surprising Connections (you probably didn't know these)
- `Three-step checks in the studio` --references--> `ingest()`  [INFERRED]
  README.md → backend/src/services/metricIngest.js
- `5. Integrating with `NodeConfigPanel`` --references--> `FlowCanvas()`  [INFERRED]
  docs/NODE_DEVELOPMENT_KIT.md → frontend/src/components/GraphEditor/FlowCanvas.jsx
- `5. Integrating with `NodeConfigPanel`` --references--> `NodeConfigPanel()`  [INFERRED]
  docs/NODE_DEVELOPMENT_KIT.md → frontend/src/components/GraphEditor/NodeConfigPanel.jsx
- `6. Testing & Validation Checklist` --references--> `isValidConnection()`  [INFERRED]
  docs/NODE_DEVELOPMENT_KIT.md → frontend/src/utils/workflowValidator.js
- `3. Graph Validation Rules` --references--> `sensor()`  [INFERRED]
  docs/WORKFLOW_BUILDER_SPEC.md → nodes/operators.js

## Import Cycles
- None detected.

## Communities (51 total, 6 thin omitted)

### Community 0 - "Frontend Dependencies"
Cohesion: 0.05
Nodes (46): dependencies, axios@^1.7.9, clsx@^2.1.1, lucide-react@^0.475.0, react@^18.3.1, react-dom@^18.3.1, recharts@^2.15.1, socket.io-client@^4.8.1 (+38 more)

### Community 1 - "api.js"
Cohesion: 0.16
Nodes (6): DeviceBar(), SimulatorPanel(), createDevice(), getDevices(), ingestBatchTelemetry(), ingestTelemetry()

### Community 2 - "Backend Dependencies"
Cohesion: 0.07
Nodes (29): author, mqtt@^5.16.1, socket.io@^4.8.1, description, devDependencies, aedes@^1.2.0, jest@^29.7.0, nodemon@^3.1.9 (+21 more)

### Community 3 - "Workflow & Database Layer"
Cohesion: 0.33
Nodes (8): createWorkflow(), deleteWorkflow(), getAllWorkflows(), getWorkflowById(), mongoose, testWorkflowNode(), updateWorkflow(), express

### Community 4 - "api.test.js"
Cohesion: 0.17
Nodes (10): errorHandler(), router, router, app, cors, dotenv, express, mongoose (+2 more)

### Community 6 - "telemetryRoutes.js"
Cohesion: 0.18
Nodes (12): getLatestTelemetry(), getRecentTelemetry(), getTelemetryHistory(), getTelemetryStats(), ingestBatchTelemetry(), ingestTelemetry(), mongoose, Telemetry (+4 more)

### Community 7 - "Telemetry APIs"
Cohesion: 0.07
Nodes (28): Alert APIs, DELETE /api/devices/:deviceId, DELETE /api/workflows/:id, Device APIs, GET /api/alerts/:alertId, GET /api/alerts — List Alerts (Paginated), GET /api/devices/:deviceId, GET /api/devices — List Devices (+20 more)

### Community 10 - "NexusFlow Database Schema"
Cohesion: 0.18
Nodes (10): 1. Devices Collection, 2. Telemetry Collection (Time-Series), Collection Relationships, Example Document, Example Document, Indexes, Indexes, NexusFlow Database Schema (+2 more)

### Community 11 - "react"
Cohesion: 0.18
Nodes (5): AccountProfile(), ProcessYard(), lucide-react, react, @xyflow/react

### Community 12 - "useWorkflowState.js"
Cohesion: 0.13
Nodes (21): 1. Overview, 2. Node Anatomy & Core Contracts, 3.1 Handle Positioning & Semantics, 3. Handle Architecture & Connection Rules, 4. Design System Guidelines (`ui-ux-pro-max`), 5. Integrating with `NodeConfigPanel`, 6. Testing & Validation Checklist, NexusFlow Node Development Kit (NDK): Canvas Extensibility Manual (+13 more)

### Community 13 - "mockGenerator.js"
Cohesion: 0.12
Nodes (7): devices, dotenv, generateReading(), http, path, run(), sendReading()

### Community 14 - "seed.js"
Cohesion: 0.21
Nodes (10): connectDB(), mongoose, setupListeners(), dotenv, mongoose, path, sampleAlerts, sampleDevices (+2 more)

### Community 15 - "server.js"
Cohesion: 0.14
Nodes (16): dependencies, cors@^2.8.5, dotenv@^16.4.7, express@^4.21.2, mongoose@^8.9.5, app, cors, dotenv (+8 more)

### Community 16 - "e2e-pipeline.test.js"
Cohesion: 0.25
Nodes (7): app, cors, dotenv, express, mongoose, path, request

### Community 17 - "deviceRoutes.js"
Cohesion: 0.39
Nodes (7): createDevice(), deleteDevice(), getAllDevices(), getDeviceById(), getDeviceMetrics(), updateDevice(), express

### Community 18 - "auth.js"
Cohesion: 0.13
Nodes (24): allowedOrigin(), Attempt, authRouter(), cookieOptions, crypto, digest(), express, guard (+16 more)

### Community 19 - "Alert.js"
Cohesion: 0.18
Nodes (5): Alert, alertSchema, mongoose, express, router

### Community 20 - "Workflow.js"
Cohesion: 0.33
Nodes (5): edgeSchema, mongoose, nodeSchema, Workflow, workflowSchema

### Community 21 - "NexusFlow"
Cohesion: 0.04
Nodes (47): 1. Clone the Repository, 1. Telemetry Collection, 1. Visual Workflow Builder, 2. Backend Setup, 2. Dynamic Stream Compiler, 2. Workflows Collection, 3. Frontend Setup, 3. Time-Series Data Storage (+39 more)

### Community 22 - "PlantMachine.jsx"
Cohesion: 0.42
Nodes (11): beacon(), bolt(), disk(), drums(), finish(), gauge(), draw(), plate() (+3 more)

### Community 23 - "input-deploy.integration.cjs"
Cohesion: 0.07
Nodes (24): rxjs@^7.8.1, compileInputs(), rx, spikes, getIO(), assert, { MongoClient }, mqtt (+16 more)

### Community 24 - "Change record"
Cohesion: 0.07
Nodes (29): 2026-11-29 — Agent responsibilities, 2026-11-29 — Input infrastructure, 2026-11-29 — Logic-factory & input-infrastructure integration, 2026-11-29 — Project context, Git workflow instructions, and graph update, 2026-11-29 — Shared node contract, API surface, Application structure, Authentication and security behavior (+21 more)

### Community 25 - "NexusFlow Rule Engine: Operator & Stream Processing Guide"
Cohesion: 0.07
Nodes (28): 1. Purpose & Incident Scope, 2. Severity Classification Matrix, 3. Incident Lifecycle & Resolution Flow, 4.1 Resolution Request, 4.2 Resolution Response, 4. Operator Acknowledgment & Resolution API, 5.1 Symptom: Live Telemetry Stalls on Dashboard, 5.2 Symptom: Alerts Not Triggering Despite High Sensor Readings (+20 more)

### Community 26 - "logic-nodes.test.js"
Cohesion: 0.08
Nodes (18): rx, defaults, choices, comparators, compileMulti(), condition(), defaults, inputs (+10 more)

### Community 27 - "logic-workflow.integration.cjs"
Cohesion: 0.11
Nodes (15): initSocketServer(), assert, crypto, express, http, mongoose, {once}, {test} (+7 more)

### Community 28 - "PlantMachine.jsx"
Cohesion: 0.19
Nodes (15): equipment, Gauge(), MachineArt(), MachineNode, PressureDial(), InputMachine(), NodeSidebar(), brass (+7 more)

### Community 29 - "benchmark.js"
Cohesion: 0.16
Nodes (14): startServer(), ensureMetricCollection(), options, createBuffer(), flush(), schedule(), enqueue, ingest() (+6 more)

### Community 30 - "FlowCanvas.jsx"
Cohesion: 0.20
Nodes (13): ConveyorEdge(), FlowCanvasInner(), choiceLabels, fieldLabels, NodeConfigPanel(), NotificationTest(), STANDARD_FIELDS, WorkflowToolbar() (+5 more)

### Community 31 - "App.jsx"
Cohesion: 0.22
Nodes (10): App(), merge(), AlertsFeed(), LiveTelemetryChart(), SimulatorControls(), FlowCanvas(), getAlerts(), getHealth() (+2 more)

### Community 33 - "2. Supported Node Types & Data Contracts"
Cohesion: 0.14
Nodes (11): 1. Overview, 2.1 Sensor Node (`type: 'sensor'`), 2.2 Moving Average Node (`type: 'movingAverage'`), 2.3 Threshold Check Node (`type: 'thresholdCheck'` / `'threshold'`), 2.4 Alert Node (`type: 'alert'`), 2. Supported Node Types & Data Contracts, 3. Graph Validation Rules, 4. JSON Serialization Format (+3 more)

### Community 34 - "action-nodes.test.js"
Cohesion: 0.18
Nodes (8): Device, deviceSchema, mongoose, router, writes, context, payload, rx

### Community 35 - "NexusFlow Database Setup Guide"
Cohesion: 0.15
Nodes (13): 1. MongoDB Setup, 2. Environment Configuration, 3. Install Dependencies, 4. Seed the Database, 5. Start the Server, 6. Mock Data Generator, 7. Run Tests, 8. Collections Overview (+5 more)

### Community 36 - "socketServer.js"
Cohesion: 0.27
Nodes (6): { filter, map }, rx, AlertService, broadcastAlert(), broadcastGraphEvent(), { Server }

### Community 37 - "mongo"
Cohesion: 0.17
Nodes (11): image, ports, volumes, image, ports, volumes, services, mongo (+3 more)

### Community 38 - "NexusFlow Industrial IoT Telemetry Pipeline Guide"
Cohesion: 0.17
Nodes (11): 1. High-Throughput Ingestion Overview, 2.1 Supported Transport Layer Formats, 2.2 Telemetry Ingestion Payload Schema, 2. Ingestion Protocols & Format Standards, 4.1 Time-Series Collection Configuration, 4.2 Storage Compaction & Columnar Compression, 4. MongoDB Time-Series Optimization, 5.1 Heartbeat & Staleness Detection (+3 more)

### Community 39 - "FactoryAccess.jsx"
Cohesion: 0.20
Nodes (3): FactoryAccess(), api, socket

### Community 40 - "CircuitTest.jsx"
Cohesion: 0.29
Nodes (7): CircuitTest(), comparisons, Instrument(), instruments, TestBench(), makeEngine(), usePlantSound()

### Community 41 - "notificationService.js"
Cohesion: 0.28
Nodes (5): cooldowns, dispatch(), providerRequest(), { randomUUID }, defaults

### Community 42 - "README.md"
Cohesion: 0.33
Nodes (3): Local MongoDB ingestion benchmark, Local input services, Three-step checks in the studio

### Community 43 - "Project instructions for agents"
Cohesion: 0.33
Nodes (5): Before committing and pushing, Before pulling, Maintaining context, Model delegation, Project instructions for agents

### Community 44 - "3. Workflows Collection"
Cohesion: 0.50
Nodes (4): 3. Workflows Collection, Edge Sub-Schema, Example Document, Node Sub-Schema

### Community 45 - "Testing deployed factory logic"
Cohesion: 0.50
Nodes (3): Notification delivery, Simulator integration, Testing deployed factory logic

### Community 46 - "relay.js"
Cohesion: 0.50
Nodes (3): compile(), switchRelay(), defaults

### Community 48 - "4. Alerts Collection"
Cohesion: 0.67
Nodes (3): 4. Alerts Collection, Example Document, Indexes

### Community 49 - "3. Buffering, Batching & Backpressure Management"
Cohesion: 0.67
Nodes (3): 3.1 Why Buffering is Critical in Industrial IoT, 3.2 RxJS Buffer Time Implementation, 3. Buffering, Batching & Backpressure Management

## Knowledge Gaps
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `mongoose` connect `server.js` to `Backend Dependencies`, `Workflow & Database Layer`, `action-nodes.test.js`, `api.test.js`, `telemetryRoutes.js`, `seed.js`, `e2e-pipeline.test.js`, `auth.js`, `Alert.js`, `Workflow.js`, `logic-workflow.integration.cjs`, `benchmark.js`?**
  _High betweenness centrality (0.199) - this node is a cross-community bridge._
- **Should `Frontend Dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.050072568940493466 - nodes in this community are weakly interconnected._
- **Why does `ingest()` connect `benchmark.js` to `README.md`?**
  _High betweenness centrality (0.144) - this node is a cross-community bridge._
- **Should `Backend Dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.06818181818181818 - nodes in this community are weakly interconnected._
- **Why does `Three-step checks in the studio` connect `README.md` to `benchmark.js`?**
  _High betweenness centrality (0.143) - this node is a cross-community bridge._
- **Should `Telemetry APIs` be split into smaller, more focused modules?**
  _Cohesion score 0.07142857142857142 - nodes in this community are weakly interconnected._
- **Should `useWorkflowState.js` be split into smaller, more focused modules?**
  _Cohesion score 0.1282051282051282 - nodes in this community are weakly interconnected._