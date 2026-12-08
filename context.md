# NexusFlow project context

Last updated on 2026-12-08.

## Required contributor workflow

Read this file at task start and before pulling commits. Inspect local changes, fetch the intended branch, and compare incoming context and code changes before integrating them. Read this file again after pulling.

Before committing and pushing, update this file to describe the changes, affected files, checks performed, and remaining issues. Include the update with the implementation commit. Check that it covers all outgoing commits before pushing. Follow the full procedure in root `AGENTS.md`.

## Purpose and product

NexusFlow is a visual IoT telemetry and rule engine. Users create private factory accounts, build connected processing circuits on a 2D factory floor, simulate the circuit, and monitor connected device telemetry and alerts.

The default example connects a turbine temperature sensor to a five-sample moving average, an overheat threshold above 80 degrees Celsius, and an alert action. The browser circuit and the backend workflow compiler have separate execution paths.

## Application structure

| Location | Responsibility |
| --- | --- |
| `frontend/index.html`, `frontend/src/landing.js`, `frontend/src/landing.css` | Public landing page and responsive navigation |
| `frontend/studio/index.html`, `frontend/src/main.jsx` | React studio entry point |
| `frontend/src/FactoryAccess.jsx`, `frontend/src/auth.css` | Session lookup, registration, login, confirmation password, and authentication styling |
| `frontend/src/AccountProfile.jsx` | Profile dialog with account email, private workspace, and sign-out |
| `frontend/src/App.jsx` | Studio header, factory/test navigation, telemetry sources, alerts, and notifications |
| `frontend/src/components/GraphEditor/` | Factory canvas, equipment, configuration, simulation, sound, and JSON export |
| `frontend/src/components/CustomNodes/` | Sensor, moving average, transform, threshold, and alert node presentations |
| `frontend/src/hooks/useWorkflowState.js` | Graph editing state and local draft persistence |
| `frontend/src/utils/` | Workflow validation and serialization |
| `frontend/src/components/Dashboard/` | Device selection, telemetry charts, alerts, and simulator controls |
| `frontend/src/services/` | Axios API client and Socket.IO client |
| `backend/src/server.js` | Express middleware, authentication, routes, database startup, and active pipeline restoration |
| `backend/src/routes/`, `backend/src/controllers/` | Devices, telemetry, workflows, and alerts API handling |
| `backend/src/compiler/` | Graph parsing and RxJS stream compilation |
| `backend/src/services/` | Authentication, telemetry ingestion, and alert lifecycle |
| `backend/src/models/` | Workflow, device, telemetry, and alert MongoDB models |
| `backend/src/sockets/socketServer.js` | Authenticated socket connections and scoped broadcasts |
| `backend/src/scripts/` | Seed data and mock telemetry generator |
| `backend/tests/`, `frontend/src/utils/__tests__/` | Backend integration/pipeline checks and frontend workflow checks |
| `graphify-out/` | Generated project graph and analysis output, which may need regeneration after code changes |

## Technology and execution

- Frontend uses React 18, Vite 6, React Flow through `@xyflow/react`, Recharts, Lucide, Axios, Socket.IO client, and Tailwind tooling.
- Backend uses Node.js CommonJS, Express 4, Mongoose 8, RxJS 7, and Socket.IO 4.
- MongoDB stores account/session data, devices, workflows, telemetry, and alerts.
- Frontend is a Vite multi-page build with public `/` and protected `/studio/` entry points.
- Dependency versions and commands are defined separately in `frontend/package.json` and `backend/package.json`. Both directories have npm lockfiles.

## User experience and constraints

- Landing and account pages use warm cream, yellow, and burgundy styling. Studio uses industrial green, cream, and amber styling.
- Factory floor is the circuit editing workspace. Equipment represents processing nodes with visible connections.
- Test and monitor runs the circuit created on the factory floor. Preserve the distinction between circuit editing and testing.
- Keep the factory environment bounded to the useful work area. Avoid unnecessary repeating scenery outside it.
- `ProcessYard.jsx`, `PlantMachine.jsx`, `FactoryEquipment.jsx`, and the GraphEditor SVG assets provide the industrial environment and models.
- `CircuitTest.jsx` handles browser test behavior. `usePlantSound.js` handles synthesized equipment and alarm audio. Audio should track running state and readings, and stop when testing stops or the component is disposed.
- Monitoring exposes circuit readings and connected device readings. Circuit simulation data originates in the browser. Connected device data originates in backend ingestion and socket events. Preserve source labels and selection behavior.
- Profile links appear for authenticated users in landing navigation, including the mobile menu, and in the studio header. The landing link opens `/studio/#profile`. The studio dialog uses the authenticated email and supports closing with Escape and signing out.
- User preferences include using 21st.dev Magic MCP first for component searches when creating UI, keeping code modular, and checking desktop, touch, responsiveness, and accessibility when affected.

## Data and processing flow

1. The user edits nodes and edges in `FlowCanvas.jsx`. `useWorkflowState.js` manages draft state and local storage.
2. Workflow utilities validate connections and serialize the graph for API persistence.
3. Workflow controllers save graphs and the backend compiler builds executable RxJS pipelines.
4. Telemetry ingestion persists readings and feeds processing streams. Rules can produce persisted alerts and socket notifications.
5. The dashboard retrieves history through Axios and receives live telemetry and alert events through Socket.IO.
6. Local circuit tests publish their equipment and samples into App state for test monitoring.

## Authentication and security behavior

- Public email/password registration creates a private factory account. Registration requires a password of at least 15 characters and matching confirmation in the UI.
- `backend/src/services/auth.js` defines member, session, and authentication-attempt models. Passwords use Node crypto scrypt with per-account salts. Random session tokens are stored as SHA-256 digests.
- Sessions last eight hours. Cookies use HttpOnly, SameSite Strict, and root path. Production adds Secure and uses the `__Host-nexus_session` cookie name.
- Authentication attempts are rate limited using MongoDB records. Session expiry is checked during lookup as well as represented by a TTL index.
- API writes require the expected origin and `X-Nexus-Request` header, with a dedicated bearer-token ingestion path. The Axios client supplies credentials and the request header.
- Protected API operations and socket traffic use factory scope. Keep factory isolation when changing queries, pipelines, ingestion, or socket rooms.
- Logout revokes the session and disconnects its sockets. The frontend handles expired sessions by returning to authentication.
- Account-specific ingestion keys can be issued through `POST /api/auth/ingestion-key`. Treat the returned key as a secret.
- This section records mechanisms present in code. Security behavior needs targeted verification whenever authentication or authorization changes.

## API surface

- `/api/auth/session`, `/api/auth/register`, `/api/auth/login`, `/api/auth/logout`, and `/api/auth/ingestion-key` handle account sessions and ingestion credentials.
- `/api/health` reports backend status for an authenticated account.
- `/api/devices` supports device management and metrics.
- `/api/telemetry` supports ingestion, batch ingestion, recent readings, latest readings, history, and statistics.
- `/api/workflows` supports graph CRUD and compilation.
- `/api/alerts` supports alert listing, lookup, and resolution.
- Consult route files for exact methods and parameters before modifying callers.

## Local setup and commands

Install dependencies with `npm ci` in both `backend` and `frontend`. Create a local `backend/.env` from `backend/.env.example` and configure a reachable MongoDB instance.

Backend environment examples define `PORT` (5000), `MONGODB_URI`, `CLIENT_URL` (http://localhost:5173), `NODE_ENV`, and optional `INGESTION_KEY`. Read current authentication code before relying on legacy environment comments for machine ingestion.

Frontend defaults to `/api`. `VITE_API_URL` can override the API base. Vite serves port 5173 and proxies `/api` and `/socket.io` to backend port 5000 during development. Configure production routing for both entry points, API requests, and sockets. Production session cookies require HTTPS.

| Command and working directory | Purpose |
| --- | --- |
| `npm run dev` in `backend` | Start backend with nodemon |
| `npm start` in `backend` | Start backend with Node |
| `npm run dev` in `frontend` | Start Vite |
| `npm run build` in `frontend` | Build both public and studio pages into `frontend/dist` |
| `npm run preview` in `frontend` | Preview the compiled frontend |
| `npm test` in `frontend` | Run workflow utility tests with Node test runner |
| `npm test` in `backend` | Run Jest backend tests |
| `node --test tests/auth.integration.cjs` in `backend` | Run authentication and factory-isolation integration test |
| `npm run seed` / `npm run generate` in `backend` | Seed or generate data after reviewing script targets and credentials |

Backend integration tests require MongoDB. The authentication integration test uses a randomly named test database and imports the installed frontend Socket.IO client, so install both sets of dependencies first. Read test cleanup and connection configuration before running tests against shared infrastructure.

## Verification and known limits

- The preceding profile implementation passed a production frontend build and headless Edge checks at 1440px and 390px widths with a simulated signed-in session. Checks covered landing profile access, studio dialog access, Escape, sign-out, and hiding guest profile links.
- That build reported a JavaScript chunk larger than Vite's 500 kB warning threshold.
- Those browser checks used mocked sessions. Actual database-backed authentication remains a separate integration check.
- README contains broader product descriptions and roadmap material. Confirm implementation in source before treating a README feature description as working behavior.
- Generated graph files may have unrelated local changes. Inspect Git status and preserve them during scoped work.

## Change record

### 2026-12-08 — Include dashboard utility tests in npm test

- Expanded the frontend test script to include all `src/utils/__tests__/*.test.js` files, so dashboard-data tests run with the workflow suite.
- Verification: `npm test` passed 24 tests; production build passed with the existing Vite chunk-size warning.


### 2026-12-08 — Defensive alert history rows

- AlertsFeed now renders invalid or missing event times as “Unknown time”, assigns stable fallback row keys for alerts without server IDs, and avoids sending acknowledgement requests without an alert ID.
- Added unit coverage for missing timestamps and fallback keys.
- Verification: dashboard data tests passed.


### 2026-12-08 — Telemetry chart normalization

- LiveTelemetryChart now accepts either `timestamp` or socket `ts` values, normalizes metric/value payloads into chart series, ignores invalid dates and non-numeric samples, sorts chronologically, and keeps the latest 30 points.
- Added unit tests for timestamp aliases, metric payload normalization, selected-device filtering, and chart point limits.
- Verification: dashboard data tests passed.


### 2026-12-08 — Device-list load recovery

- DeviceBar now surfaces device-list request failures as an accessible alert and offers a retry action; a new request clears the prior error. This replaces a console-only failure with a recoverable UI state.
- Verification: frontend production build passed.


### 2026-12-08 — Registered-device search

- Added case-insensitive DeviceBar search across device ID, display name, type, and physical location, with an explicit empty-result message.
- Added unit coverage for each search field and the blank-query behavior.
- Verification: dashboard data tests passed.


### 2026-12-08 — Safe device last-seen labels

- Added `frontend/src/utils/dashboardData.js` to format device timestamps without showing negative ages for future readings or `NaN` for invalid dates. DeviceBar now uses the shared formatter.
- Added deterministic unit coverage in `frontend/src/utils/__tests__/dashboardData.test.js` for missing, invalid, future, seconds, and minute timestamps.
- Verification: `node --test frontend/src/utils/__tests__/dashboardData.test.js` passed.


### 2026-11-29 — All-Components System Test template, Check Simulation view & unified compiler support

- Added `All-Components System Test` (`all-components-system-test`) to `frontend/src/utils/workflowTemplates.js` wiring all 23 registered node definitions in `nodes/index.js` across three connected lanes (thermal logic/actuation, simulated field buses & heartbeat tracking, and DHT22/JSON parser/MQTT) with clean non-crossing pipe spacing.
- Added dedicated **`Check simulation`** view (`frontend/src/components/Dashboard/CheckSimulation.jsx`) in `frontend/src/App.jsx` plus `ingestMetric` in `frontend/src/services/api.js`. It deploys `All-Components System Test`, runs a 4-phase live stimulus sequence across HTTP + Socket.IO, and renders a multi-column comparison matrix (`Component / Node`, `Input / Stimulus`, `Intended Value`, `Actual Simulation Value`, `Status`).
- Updated `backend/src/compiler/inputGraph.js` so mixed graphs containing both `InputMachine` and `PlantMachine` nodes support `compileMulti` (`and-or-gate`), `setState` live broadcasts with `workflowId` + `graphId`, `edge-pulse` events, legacy `sensor`/`movingAverage` value normalization, and optional chaining on Mongoose DB heartbeat writes.
- Updated `frontend/src/components/GraphEditor/CircuitTest.jsx` to display `idle` instead of `NaN` when a `sensor` uses a custom non-simulated field during browser test runs.
- Verified after final edit: `npm --prefix frontend test` (17/17 passed), `npm --prefix frontend run build` (clean build), `npm --prefix backend test` against local MongoDB (6 suites, 73/73 passed), and live end-to-end Playwright browser run of `Check simulation` reporting **26/26 PASS** across all 23 node types with 0 console errors.

### 2026-11-29 — Logic-factory & input-infrastructure integration

- Merged `feature/logic-factory` (`gearbox`, `payload-parser`, `and-or-gate`, `relief-valve`, `relay`, `notification-dispatcher`, `pressure-gauge`, live instrument/alert integration, and `AGENTS.md` delegation rules) with `origin/main` input-infrastructure nodes and compiler.
- Verified with `npm --prefix backend test` (6 suites, 73/73 tests passed), `npm --prefix frontend test` (3 suites, 17/17 tests passed), and `npm --prefix frontend run build` (clean build).

### 2026-11-29 — Branch-Dvij integration

- Merged origin/main's logic nodes and compiler routing into Branch-Dvij while retaining its factory-access animation commit. The input node definitions remain in their existing registry order.
- After the merge, 17 frontend tests and the production build passed. Backend unit suites passed 37 tests. The API and end-to-end suites failed 36 tests because their configured MongoDB Atlas SRV host could not be reached (ECONNREFUSED), so those integrations remain unverified in this environment.

### Input delivery verification

- The deployment integration now checks the HTTP intake against a local JSON feed and all five simulated preset machines. It passed with an isolated MongoDB process, an MQTT broker, authenticated HTTP and WebSocket ingestion. All 12 node compile tests, 17 frontend tests, production build and Edge canvas checks passed. The Edge check uses a mocked API. README includes manual checks per machine. Docker Compose and physical handset permissions were not exercised.

- Mock Raspberry Pi gateway uses the shared sensor generator and defaults to Conveyor counter. Its compile test checks device ID and metric.

- Mock ESP32 gateway uses the shared sensor generator and defaults to MPU6050 vibration. Its compile test checks device ID and metric.

- Mock OPC UA uses the shared sensor generator and defaults to Ultrasonic level. Its compile test checks device ID and metric.

- Mock Modbus uses the shared sensor generator and defaults to Pressure tank. Its compile test checks device ID and metric.

### HTTP intake

- Added named server-configured JSON feeds and a cancellable polling source in nodes/source/http-source.js. The compiler provides readFeed. The compile test covers JSON extraction and unsubscribe cancellation.

### feat: add slick animations to factory access and mode transitions

- Added smooth entrance animations to the Factory Access studio page (`/studio/`): cinematic background zoom (`access-photo-zoom`), shell entrance (`access-shell-in`), brand slide-down (`access-slide-down`), golden rule expansion (`access-rule-expand`), and staggered form element reveals (`access-fade-up`).
- Added animated segmented control with sliding pill indicator (`access-mode-indicator`) transitioning smoothly between Sign in and Register using cubic-bezier motion curves (`cubic-bezier(0.2, 0.7, 0.2, 1)`).
- Added smooth collapsible container using GPU-accelerated CSS Grid (`grid-template-rows: 0fr` to `1fr`) for the Confirm Password field and password helper note.
- Added heading crossfade swap (`access-heading-swap`) and submit button label swap with liquid fill sweep hover effect (`access-submit::before`).
- Verification: Frontend production build succeeded (`npm --prefix frontend run build`), all 17 frontend unit tests passed, all 43 backend tests passed (API, E2E, Input Nodes), and automated headless Playwright verification captured visual confirmation of both Sign in and Register states with clean transitions.

### feat: add configurable sensor presets

- Added the generic sensor, seven preset ranges, units and plate icons. Jest verified PIR values and timer teardown.

### test: exercise input nodes through deployment and canvas

- Added real HTTP/WebSocket/Mongo/MQTT deployment coverage and Edge canvas checks. All six required node compile tests, the real integration, all 17 frontend tests, production build and per-node drag/edit/export/save checks passed. MQTT broker integration uses Aedes. Also fixed MQTT cleanup order and metric conversion at existing machine boundaries.

### feat: track per-device heartbeat transitions

- Added the heartbeat relay and per-factory device status upsert/broadcast. Jest verified timeout reset, offline-to-online recovery and teardown.

### feat: publish templated MQTT readings

- Added the MQTT transmitter and README topic instructions. Jest verified template substitution, payload identity and client release.

### feat: subscribe to factory MQTT topics

- Added the mqtt.js backend pool and MQTT receiver with wildcard routing, JSON value paths, broker allowlist and factory topic prefixes. Jest verified parsing and subscription cleanup.

### feat: add dual output DHT22 probe

- DHT22 supports simulated and upstream readings and separate temperature/humidity handle IDs. Jest verified splitting an upstream object and both units.

### feat: stream phone motion into factory graphs

- Added the phone page, Vite proxy, node and tunnel instructions. Jest verified device/metric filtering. Physical phone permissions require a handset.

### feat: deploy simulated sensor sources

- Added the simulator, per-factory anomaly endpoint, edge-aware input graph execution, registry-driven input palette, inspector and live machine display. Jest verified spike application and timer teardown.

### 2026-11-29 — Input infrastructure

- Added loopback Mongo/Mosquitto Compose services, idempotent metric collection setup, bounded batched writes, authenticated HTTP and Socket.IO metric ingestion. Existing field-based readings use private_telemetry. Metric documents use telemetry with BSON Date ts and device/metric meta. Payload values now support text, boolean and JSON.
- The local storage benchmark wrote 50,000 documents per collection and measured 46,987 time-series writes/s. See docs/benchmark.md for scope and results. Compose was not run (Docker CLI unavailable).

### 2026-11-29 — Agent responsibilities

The project owner selected GPT-6.2 Astra with medium reasoning to lead tasks and GPT-6.2 Sol with medium reasoning for routine assignments. See `AGENTS.md` for delegation and review responsibilities.

### 2026-11-29 — Shared node contract

- Root `nodes/` defines node metadata, payload and socket types, and the four existing RxJS operators. The compiler resolves saved types through the registry. FlowCanvas and FactoryEquipment consume its renderer keys and labels through the Vite alias. See `docs/NODE_CONTRACT.md` for extension steps.
- Fixed the canvas-to-export-modal workflow prop so the current circuit opens as JSON.
- Verified 17 frontend tests, production build, and a compiler smoke test covering legacy type names, device filtering, smoothing, threshold and alert output. Headless Edge rendered four nodes, opened their JSON and sent the four-node, three-edge save request against a mocked API. Database persistence was not exercised.

### 2026-11-29 — Project context, Git workflow instructions, and graph update

- Added root `context.md` to document product behavior, architecture, authentication, development commands, testing, and known verification limits.
- Added root `AGENTS.md` requiring context review before pulls, review after integration, and context updates alongside changes before commits and pushes.
- Updated `graphify-out/` knowledge graph to 487 nodes / 816 edges from commit `f2962403`, reflecting all files added since the previous graph build.
- Verification: frontend tests 13/13 passed, frontend production build succeeded (known chunk-size warning). Backend tests require a running MongoDB instance and were not run.
- Git workflow compliance relies on agents following `AGENTS.md`. No Git hooks are installed.

### Logic compiler hooks

Branch-based stream routing now preserves target handles for multi-input processors. Each traversed edge publishes a factory-scoped pulse. Legacy machines publish changed readings. The graph-events Jest regression passed, including redeployment teardown.

- Added nodes/processor/gearbox.js to the shared registry. Convert readings using scale, offset, and unit presets.

- Added nodes/processor/payload-parser.js to the shared registry. Extract JSON paths, CSV columns, or regex captures and count rejected inputs.

- Added nodes/logic/and-or-gate.js to the shared registry. Combine fresh inputs on distinct handles and emit boolean transitions.

- Added nodes/logic/relief-valve.js to the shared registry. Apply cooldown, debounce, or sustained conditions and dispose pending timers.

- Added nodes/actuator/relay.js to the shared registry. Represent the virtual relay with configurable latch and timed reset.

- Added nodes/output/notification-dispatcher.js to the shared registry. Dispatch provider notifications through a server-side service.

- Added nodes/display/pressure-gauge.js to the shared registry. Report analog gauge readings and preserve downstream payloads.

### Commissioning dashboard and deployed machine integration

The Live Logic Commissioning template connects a turbine to a gearbox, two thresholds, a gate, a cooldown valve, a gauge and two sinks. Factory equipment listens for scoped edge and node events. The hardware dashboard plots a 60-second window, shows deployed thresholds, and lets operators acknowledge alerts. The simulator client supports a mock preview through VITE_MOCK_SIMULATOR while Person A supplies the service. See docs/FACTORY_LOGIC.md for the three-step machine checks and notification configuration.

Frontend workflow tests passed (17), targeted backend tests passed (25), and Vite built both pages with the existing large-chunk warning. Headless Edge dragged all seven machines onto the canvas, saved the demo, and acknowledged an alert with fixture data. Live provider delivery requires credentials for the designated factory.
The deployed demo also passed against an isolated MongoDB instance and authenticated Socket.IO clients. A 90 °C reading produced 194 °F, opened the gate, switched the stored relay ON, and recorded and acknowledged a test notification. A second factory received zero events. Redeploy closed the previous subscription. Provider HTTP delivery was mocked.
