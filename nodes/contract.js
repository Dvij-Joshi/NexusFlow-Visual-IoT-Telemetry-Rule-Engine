/**
 * @typedef {{deviceId: string, metric: string, value: number|string|boolean|object, unit?: string,
 *   ts: string|number, meta?: Record<string, unknown>}} Payload
 * @typedef {'telemetry'|'edge-pulse'|'node-state'|'alert'|'device-status'} WebSocketMessageType
 *
 * @typedef {Object} NodeDefinition
 * @property {string} type Persisted workflow type.
 * @property {'source'|'processor'|'sink'} kind
 * @property {string} category
 * @property {string} label
 * @property {string} description
 * @property {string[]} inputs Target handle IDs.
 * @property {string[]} outputs Source handle IDs.
 * @property {string[]} configFields Keys in persisted node.data.
 * @property {function(stream, config, context): Object} compile Returns an RxJS observable.
 * @property {(function(inputs, config, context): Object)|null} compileMulti Receives an array of {targetHandle, stream$} ports.
 * @property {string} component Key in the canvas component map.
 */
const messageTypes = Object.freeze(['telemetry', 'edge-pulse', 'node-state', 'alert', 'device-status']);
module.exports = { messageTypes };
