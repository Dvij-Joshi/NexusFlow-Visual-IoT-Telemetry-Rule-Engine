# Adding a node

Add new definitions in nodes/<category>/<type>.js and append each to the registry in nodes/index.js. Keep legacy definitions in their existing order. The compiler routes each edge to its target port. A regular compile function receives the upstream observable, saved node data and context. A multi-input function receives connections with targetHandle and stream$ instead of one observable. Allocate timers and mutable state per subscription and release them on teardown.

Declare the input/output handle IDs, configuration keys, and canvas component
key described in `nodes/contract.js`. The existing machines share PlantMachine.
For new behavior, wire its artwork, sidebar defaults, inspector controls,
validation and browser simulation in the frontend. Keep saved type and field
names stable for deployment and JSON round trips.

The shared Payload and WebSocketMessageType describe the common vocabulary.
Existing pipelines still accept their original field-based telemetry records.

## Multi-port and state rules

- Multi-input logic nodes such as `and-or-gate` accept two to four distinct target handles named `in-1` through `in-4`. Both `workflowValidator.js` and `graphParser.js` reject duplicate or out-of-range gate handles.
- `StreamCompiler` deduplicates consecutive identical `node-state` payloads per node ID and emits `edge-pulse` events only along traversed branches.
