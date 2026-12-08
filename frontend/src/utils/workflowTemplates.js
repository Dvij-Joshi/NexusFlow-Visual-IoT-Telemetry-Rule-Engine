/**
 * Industrial IoT Predefined Workflow Templates
 * Standard pre-configured rule topologies for common industrial telemetry monitoring scenarios.
 */

export const WORKFLOW_TEMPLATES = [
  {
    id: 'turbine-thermal-guard',
    name: 'Turbine Thermal Safety Guard',
    description: 'Ingests turbine temperature, applies a 5-sample smoothing moving average, evaluates against an 80°C threshold, and triggers a high-severity alert.',
    nodes: [
      {
        id: 'sensor_turbine',
        type: 'sensor',
        position: { x: 100, y: 140 },
        data: {
          label: 'Turbine Temp Sensor',
          deviceId: 'TURBINE_01',
          field: 'temperature',
        },
      },
      {
        id: 'avg_turbine',
        type: 'movingAverage',
        position: { x: 420, y: 140 },
        data: {
          label: 'Thermal Moving Average',
          windowSize: 5,
          operation: 'SMA',
        },
      },
      {
        id: 'thresh_turbine',
        type: 'threshold',
        position: { x: 740, y: 140 },
        data: {
          label: 'Critical Temp Threshold',
          field: 'temperature',
          operator: '>',
          value: 80,
        },
      },
      {
        id: 'alert_turbine',
        type: 'alert',
        position: { x: 1060, y: 140 },
        data: {
          label: 'Thermal Emergency Alert',
          severity: 'High',
          message: 'EMERGENCY: Turbine 01 smoothed temperature exceeded critical safety limit (80°C)',
        },
      },
    ],
    edges: [
      {
        id: 'e_sensor_to_avg',
        source: 'sensor_turbine',
        target: 'avg_turbine',
        type: 'smoothstep',
        animated: true,
        style: { stroke: '#38bdf8', strokeWidth: 2 },
      },
      {
        id: 'e_avg_to_thresh',
        source: 'avg_turbine',
        target: 'thresh_turbine',
        type: 'smoothstep',
        animated: true,
        style: { stroke: '#818cf8', strokeWidth: 2 },
      },
      {
        id: 'e_thresh_to_alert',
        source: 'thresh_turbine',
        target: 'alert_turbine',
        type: 'smoothstep',
        animated: true,
        style: { stroke: '#fbbf24', strokeWidth: 2 },
      },
    ],
  },
  {
    id: 'pump-vibration-monitor',
    name: 'Pump Vibration Anomaly Detector',
    description: 'Monitors pump velocity vibration with a 10-sample rolling average to filter mechanical transients and detect bearing wear above 4.5 mm/s.',
    nodes: [
      {
        id: 'sensor_pump',
        type: 'sensor',
        position: { x: 100, y: 140 },
        data: {
          label: 'Pump Vibration Ingress',
          deviceId: 'PUMP_01',
          field: 'vibration',
        },
      },
      {
        id: 'avg_pump',
        type: 'movingAverage',
        position: { x: 420, y: 140 },
        data: {
          label: 'Shock Filter Window',
          windowSize: 10,
          operation: 'SMA',
        },
      },
      {
        id: 'thresh_pump',
        type: 'threshold',
        position: { x: 740, y: 140 },
        data: {
          label: 'ISO 10816 Limit',
          field: 'vibration',
          operator: '>=',
          value: 4.5,
        },
      },
      {
        id: 'alert_pump',
        type: 'alert',
        position: { x: 1060, y: 140 },
        data: {
          label: 'Pump Bearing Alert',
          severity: 'Medium',
          message: 'WARNING: Pump 01 sustained vibration indicates potential bearing degradation (>= 4.5 mm/s)',
        },
      },
    ],
    edges: [
      {
        id: 'e_pump_sensor_to_avg',
        source: 'sensor_pump',
        target: 'avg_pump',
        type: 'smoothstep',
        animated: true,
        style: { stroke: '#38bdf8', strokeWidth: 2 },
      },
      {
        id: 'e_pump_avg_to_thresh',
        source: 'avg_pump',
        target: 'thresh_pump',
        type: 'smoothstep',
        animated: true,
        style: { stroke: '#818cf8', strokeWidth: 2 },
      },
      {
        id: 'e_pump_thresh_to_alert',
        source: 'thresh_pump',
        target: 'alert_pump',
        type: 'smoothstep',
        animated: true,
        style: { stroke: '#fbbf24', strokeWidth: 2 },
      },
    ],
  },
  {
    id: 'compressor-pressure-guard',
    name: 'Compressor Pressure Surge Guard',
    description: 'Fast direct threshold evaluation for immediate pressure vessel surge protection without smoothing delay.',
    nodes: [
      {
        id: 'sensor_press',
        type: 'sensor',
        position: { x: 120, y: 160 },
        data: {
          label: 'Compressor Pressure Sensor',
          deviceId: 'COMPRESSOR_01',
          field: 'pressure',
        },
      },
      {
        id: 'thresh_press',
        type: 'threshold',
        position: { x: 500, y: 160 },
        data: {
          label: 'Pressure Overlimit Check',
          field: 'pressure',
          operator: '>',
          value: 95,
        },
      },
      {
        id: 'alert_press',
        type: 'alert',
        position: { x: 880, y: 160 },
        data: {
          label: 'Pressure Relief Emergency',
          severity: 'High',
          message: 'CRITICAL: Compressor pressure vessel exceeded 95 PSI maximum rating',
        },
      },
    ],
    edges: [
      {
        id: 'e_press_s_to_t',
        source: 'sensor_press',
        target: 'thresh_press',
        type: 'smoothstep',
        animated: true,
        style: { stroke: '#38bdf8', strokeWidth: 2 },
      },
      {
        id: 'e_press_t_to_a',
        source: 'thresh_press',
        target: 'alert_press',
        type: 'smoothstep',
        animated: true,
        style: { stroke: '#fbbf24', strokeWidth: 2 },
      },
    ],
  },
  {
    id: 'commissioning-logic-demo',
    name: 'Live Logic Commissioning',
    description: 'Converts live turbine temperatures to Fahrenheit, displays them on a gauge, and drives a virtual relay and dispatcher when both trip valves pass.',
    nodes: [
      ['demo_sensor', 'sensor', 0, 260, { label: 'Simulated turbine', deviceId: 'TURBINE_01', field: 'temperature' }],
      ['demo_gearbox', 'gearbox', 260, 260, { label: 'Convert °C to °F', mode: 'c-to-f' }],
      ['demo_threshold', 'threshold', 520, 0, { label: 'Overheat at 176 °F', field: 'temperature', operator: '>', value: 176 }],
      ['demo_interlock', 'threshold', 520, 220, { label: 'Interlock at 158 °F', field: 'temperature', operator: '>', value: 158 }],
      ['demo_gate', 'and-or-gate', 780, 110, { mode: 'AND', maxAgeMs: 5000 }],
      ['demo_cooldown', 'relief-valve', 1040, 110, { mode: 'cooldown', durationMs: 1000 }],
      ['demo_dispatch', 'notification-dispatcher', 1300, 0, { provider: 'telegram' }],
      ['demo_relay', 'relay', 1300, 220, { deviceId: 'DEMO_RELAY', onWhen: 'truthy' }],
      ['demo_gauge', 'pressure-gauge', 520, 440, { label: 'Live turbine temperature', min: 50, max: 240, warning: 158, critical: 176 }],
    ].map(([id, type, x, y, data]) => ({ id, type, position: { x, y }, data })),
    edges: [
      ['demo_sensor', 'demo_gearbox'],
      ['demo_gearbox', 'demo_threshold'],
      ['demo_gearbox', 'demo_interlock'],
      ['demo_gearbox', 'demo_gauge'],
      ['demo_threshold', 'demo_gate', 'in-1'],
      ['demo_interlock', 'demo_gate', 'in-2'],
      ['demo_gate', 'demo_cooldown'],
      ['demo_cooldown', 'demo_dispatch'],
      ['demo_cooldown', 'demo_relay'],
    ].map(([source, target, targetHandle = 'in']) => ({
      id: `e_${source}_${target}`, source, target, sourceHandle: 'out', targetHandle,
    })),
  },
  {
    id: 'all-components-system-test',
    name: 'All-Components System Test',
    description: 'Comprehensive diagnostic circuit wiring all 23 NexusFlow node types across thermal logic, simulated field buses, dual-output probes, payload parsing, heartbeats, and output dispatchers.',
    nodes: [
      ['ac_turbine', 'sensor', 0, 110, { label: 'Test Turbine', deviceId: 'TURBINE_TEST_01', field: 'temperature' }],
      ['ac_filter', 'movingAverage', 320, 0, { label: '3-Sample Filter', field: 'temperature', windowSize: 3 }],
      ['ac_thresh_c', 'threshold', 640, 0, { label: 'Trip > 80 °C', field: 'temperature', operator: '>', value: 80 }],
      ['ac_alert', 'alert', 960, 0, { label: 'Overheat Alarm', severity: 'High', message: 'ALL-COMPONENTS TEST: Turbine smoothed temperature exceeded 80 °C' }],
      ['ac_gearbox', 'gearbox', 320, 220, { label: '°C to °F Gearbox', mode: 'c-to-f' }],
      ['ac_gauge', 'pressure-gauge', 640, 220, { label: 'Temp Dial (°F)', min: 32, warning: 158, critical: 176, max: 250 }],
      ['ac_thresh_f', 'threshold', 960, 220, { label: 'Trip > 176 °F', field: 'temperature', operator: '>', value: 176 }],
      ['ac_gate', 'and-or-gate', 1280, 110, { label: 'Dual-Path AND Gate', mode: 'AND', maxAgeMs: 5000, input1Op: 'truthy', input2Op: 'truthy' }],
      ['ac_valve', 'relief-valve', 1600, 110, { label: '2s Cooldown Valve', mode: 'cooldown', durationMs: 2000 }],
      ['ac_relay', 'relay', 1920, 0, { label: 'Safety Relay', deviceId: 'RELAY_TEST_01', onWhen: 'truthy', latch: false }],
      ['ac_notify', 'notification-dispatcher', 1920, 220, { label: 'Alert Dispatcher', provider: 'telegram', rateLimitMs: 5000 }],

      ['ac_sim', 'simulated-sensor', 0, 460, { label: 'Sine Generator', waveform: 'sine', min: 20, max: 100, intervalMs: 1500, deviceId: 'SIM_TEST_01', metric: 'temperature', unit: '°C' }],
      ['ac_generic', 'generic-sensor', 0, 660, { label: 'Vibration Station', preset: 'MPU6050 vibration', deviceId: 'SENSOR_TEST_01', intervalMs: 1500 }],
      ['ac_modbus', 'mock-modbus', 0, 860, { label: 'Modbus Tank', preset: 'Pressure tank', deviceId: 'MODBUS_TEST_01', intervalMs: 1500 }],
      ['ac_opcua', 'mock-opc-ua', 0, 1060, { label: 'OPC UA Level', preset: 'Ultrasonic level', deviceId: 'OPCUA_TEST_01', intervalMs: 1500 }],
      ['ac_esp32', 'esp32-gateway', 0, 1260, { label: 'ESP32 Power', preset: 'Power meter', deviceId: 'ESP32_TEST_01', intervalMs: 1500 }],
      ['ac_pi', 'raspberry-pi-gateway', 0, 1460, { label: 'Pi Counter', preset: 'Conveyor counter', deviceId: 'PI_TEST_01', intervalMs: 1500 }],
      ['ac_phone', 'phone-sensor-bridge', 0, 1660, { label: 'Phone Bridge', deviceId: 'PHONE_TEST_01' }],
      ['ac_http', 'http-source', 0, 1860, { label: 'HTTP Feed Poll', feed: 'default', intervalMs: 5000, deviceId: 'HTTP_TEST_01', metric: 'reading', unit: '' }],
      ['ac_heartbeat', 'heartbeat-detector', 440, 1160, { label: 'Device Watchdog', timeoutMs: 5000 }],

      ['ac_dht22', 'dht22', 920, 560, { label: 'DHT22 Temp & Hum', mode: 'simulated', deviceId: 'DHT_TEST_01', intervalMs: 1500 }],
      ['ac_dht_avg', 'movingAverage', 1280, 480, { label: 'DHT Temp Smoother', field: 'temperature', windowSize: 3 }],
      ['ac_parser_in', 'sensor', 920, 820, { label: 'Raw JSON Ingress', deviceId: 'PARSER_TEST_01', field: 'raw' }],
      ['ac_mqtt_sub', 'mqtt-subscriber', 920, 1040, { label: 'MQTT Receiver', brokerUrl: 'mqtt://127.0.0.1:1883', topic: 'factory/+/raw', qos: 0, parseAs: 'text', valuePath: '' }],
      ['ac_parser', 'payload-parser', 1280, 920, { label: 'JSON Extractor', parseAs: 'json', fieldPath: 'data.temp', outputMetric: 'temperature', unit: '°C' }],
      ['ac_mqtt_pub', 'mqtt-publisher', 1640, 740, { label: 'MQTT Transmitter', brokerUrl: 'mqtt://127.0.0.1:1883', topic: 'factory/test/output', qos: 0, retain: false, payloadTemplate: '{{deviceId}}:{{value}}' }],
    ].map(([id, type, x, y, data]) => ({ id, type, position: { x, y }, data })),
    edges: [
      ['ac_turbine', 'ac_filter'],
      ['ac_filter', 'ac_thresh_c'],
      ['ac_thresh_c', 'ac_alert'],
      ['ac_thresh_c', 'ac_gate', 'out', 'in-1'],
      ['ac_turbine', 'ac_gearbox'],
      ['ac_gearbox', 'ac_gauge'],
      ['ac_gauge', 'ac_thresh_f'],
      ['ac_thresh_f', 'ac_gate', 'out', 'in-2'],
      ['ac_gate', 'ac_valve'],
      ['ac_valve', 'ac_relay'],
      ['ac_valve', 'ac_notify'],

      ['ac_sim', 'ac_heartbeat'],
      ['ac_generic', 'ac_heartbeat'],
      ['ac_modbus', 'ac_heartbeat'],
      ['ac_opcua', 'ac_heartbeat'],
      ['ac_esp32', 'ac_heartbeat'],
      ['ac_pi', 'ac_heartbeat'],
      ['ac_phone', 'ac_heartbeat'],
      ['ac_http', 'ac_heartbeat'],

      ['ac_dht22', 'ac_dht_avg', 'temperature', 'in'],
      ['ac_dht22', 'ac_mqtt_pub', 'humidity', 'in'],
      ['ac_parser_in', 'ac_parser'],
      ['ac_mqtt_sub', 'ac_parser'],
      ['ac_parser', 'ac_mqtt_pub'],
    ].map(([source, target, sourceHandle = 'out', targetHandle = 'in']) => ({
      id: `e_${source}_${target}_${sourceHandle}_${targetHandle}`,
      source,
      target,
      sourceHandle,
      targetHandle,
    })),
  },
];

export function getWorkflowTemplateById(templateId) {
  return WORKFLOW_TEMPLATES.find((tpl) => tpl.id === templateId) || null;
}
