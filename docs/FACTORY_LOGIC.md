# Testing deployed factory logic

Open Factory floor, connect a turbine to the machine under test, and use Save & Deploy. Match incoming telemetry to the turbine's device ID and field. The deployed graph processes readings delivered to the backend. The Test bench's local drive-load control runs the browser simulation.

| Machine and definition | 1. Configure | 2. Send a reading | 3. Inspect the result |
| --- | --- | --- | --- |
| Gearbox · `nodes/processor/gearbox.js` | Choose Celsius to Fahrenheit and connect a gauge. | Send temperature 20. | Check for 68 °F at the gauge. |
| Payload parser · `nodes/processor/payload-parser.js` | Choose JSON and field path `data.temp`. | Feed a payload value containing `{"data":{"temp":22}}`, then malformed JSON. | Check for one output of 22 and an increased drop count. |
| AND / OR gate · `nodes/logic/and-or-gate.js` | Connect two distinct inputs, select AND, and set a five-second freshness window. | Send a matching reading on each input within the window. | Watch the gate turn true, then false when the first reading expires. |
| Relief valve · `nodes/logic/relief-valve.js` | Select cooldown and enter 5000 ms. | Send two readings a second apart, then a third after five seconds. | Watch the outgoing wire pulse on the first and third readings. |
| Relay · `nodes/actuator/relay.js` | Choose a virtual device ID and an above-threshold condition of 80 with latching off. | Send 81 followed by 79. | Check for ON followed by OFF and the saved device state. |
| Notification dispatcher · `nodes/output/notification-dispatcher.js` | Configure the provider for the intended factory on the server and deploy a dispatcher. | Use Send test message with an authorized test destination. | Inspect delivery status in alert history and verify receipt at the destination. |
| Pressure gauge · `nodes/display/pressure-gauge.js` | Set a 0–100 range with warning at 60 and critical at 85. | Send 20, 70, and 90. | Watch the needle enter each zone and verify downstream values remain unchanged. |

The shared registry is in `nodes/index.js`. New definitions expose saved defaults and select choices to the factory palette and inspector. Each multi-input connection carries its saved target handle and an observable. The compiler shares each node output across outgoing edges so branching does not duplicate side effects.

## Simulator integration

The dashboard requests `POST /api/sim/spawn` with `{count}` and expects `{deviceIds: [...]}`. Anomaly requests use `POST /api/sim/:deviceId/anomaly` with numeric magnitude and durationMs. The spawn request and response are an integration assumption for Person A to confirm. Set `VITE_MOCK_SIMULATOR=true` to preview the controls locally while those endpoints are unavailable. The mock records the action in the UI.

## Notification delivery

The server reads the destination from its environment. Set `NEXUS_NOTIFICATION_FACTORY_ID` and either `TELEGRAM_BOT_TOKEN` plus `TELEGRAM_CHAT_ID`, or `DISCORD_WEBHOOK_URL`. The test button uses the saved workflow node. Supply credentials only on the server. Each actual delivery attempt creates a database alert with its delivery status.

## Processor configuration defaults

- **Gearbox (`nodes/processor/gearbox.js`)**: Defaults to `mode: 'scale-offset'`, `scale: 1`, `offset: 0`, and supports conversion presets `c-to-f`, `f-to-c`, `bar-to-psi`, and `mps-to-kmh`. When `metric` is present as a finite numeric field on the payload, both `value` and that legacy metric field are updated.
- **Payload parser (`nodes/processor/payload-parser.js`)**: Defaults to `parseAs: 'json'`, `fieldPath: 'value'`, `columnIndex: 0`, `pattern: '(.+)'`, and `outputMetric: 'parsed'`. Regex inputs are capped at 256 characters and validated by `safePattern` to restrict backtracking constructs.
