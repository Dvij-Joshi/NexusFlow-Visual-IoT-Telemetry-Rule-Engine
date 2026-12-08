const operators = require('./operators');

function define(type, kind, category, label, description, fields) {
  return {
    type, kind, category, label, description,
    inputs: kind === 'source' ? [] : ['in'],
    outputs: kind === 'sink' ? [] : ['out'],
    configFields: ['label', 'displayWidth', ...fields],
    compile: operators[type], compileMulti: null, component: 'PlantMachine',
  };
}

/** @type {import('./contract').NodeDefinition[]} */
const definitions = [
  define('sensor', 'source', 'Ingress', 'Turbine', 'Turbine sensor', ['deviceId', 'field', 'channel']),
  define('movingAverage', 'processor', 'Transform', 'Filter drum', 'Rolling average', ['field', 'windowSize']),
  define('threshold', 'processor', 'Condition', 'Trip valve', 'Threshold switch', ['field', 'operator', 'value']),
  define('alert', 'sink', 'Action', 'Alarm tower', 'Alert beacon', ['message', 'severity']),
  require('./source/simulated-sensor'),
  require('./source/phone-sensor-bridge'),
  require('./sensor/dht22'),
  require('./protocol/mqtt-subscriber'),
  require('./protocol/mqtt-publisher'),
  require('./device-mgmt/heartbeat-detector'),
  require('./sensor/generic-sensor'),
  require('./source/http-source'),
  require('./protocol/mock-modbus'),
  require('./protocol/mock-opc-ua'),
  require('./protocol/esp32-gateway'),
  require('./protocol/raspberry-pi-gateway'),
  require('./processor/gearbox'),
  require('./processor/payload-parser'),
  require('./logic/and-or-gate'),
  require('./logic/relief-valve'),
  require('./actuator/relay'),
  require('./output/notification-dispatcher'),
  require('./display/pressure-gauge'),
];

const byType = new Map(definitions.map(node => [node.type, node]));
// Preserve the compiler's case-insensitive substring matches for saved workflows.
const legacyTypes = [
  ['sensor', 'sensor'], ['movingaverage', 'movingAverage'], ['moving_avg', 'movingAverage'],
  ['transform', 'movingAverage'], ['threshold', 'threshold'], ['condition', 'threshold'],
  ['alert', 'alert'], ['action', 'alert'],
];
function resolveNode(type) {
  if (byType.has(type)) return byType.get(type);
  const lower = type.toLowerCase();
  const match = legacyTypes.find(([fragment]) => lower.includes(fragment));
  return match && byType.get(match[1]);
}

module.exports = { definitions, resolveNode };
