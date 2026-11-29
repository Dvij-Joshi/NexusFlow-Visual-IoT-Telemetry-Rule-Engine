# Adding a node

Add a compile function to `nodes/operators.js` and register its persisted type in
`nodes/index.js`. Each call receives the upstream observable, saved node data,
and compiler context. Allocate state inside the call so workflows stay isolated.
The compiler currently chains nodes in topological order and uses only `compile`.

Declare the input/output handle IDs, configuration keys, and canvas component
key described in `nodes/contract.js`. The existing machines share PlantMachine.
For new behavior, wire its artwork, sidebar defaults, inspector controls,
validation and browser simulation in the frontend. Keep saved type and field
names stable for deployment and JSON round trips.

The shared Payload and WebSocketMessageType describe the common vocabulary.
Existing pipelines still accept their original field-based telemetry records.
