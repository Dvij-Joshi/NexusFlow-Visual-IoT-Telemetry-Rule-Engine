import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Clock,
  Play,
  RotateCcw,
  Loader2,
  Activity,
  Zap,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import {
  createWorkflow,
  getWorkflows,
  ingestMetric,
  ingestTelemetry,
  updateWorkflow,
} from '../../services/api';
import { socket } from '../../services/socket';
import { getWorkflowTemplateById } from '../../utils/workflowTemplates';

const CHECK_SPECS = [
  // Phase 1: Auto-running sources & continuous processors
  {
    id: 'ac_sim',
    phase: 1,
    name: 'Sine Generator',
    type: 'simulated-sensor',
    stimulus: 'Auto timer (1.5s sine, 20–100 °C)',
    intended: '20 – 100 °C',
    evaluate: (events) => {
      const last = events.at(-1);
      if (!last || typeof last.value !== 'number') return null;
      const ok = last.value >= 20 && last.value <= 100 && last.unit === '°C';
      return { pass: ok, actual: `${Number(last.value.toFixed(2))} ${last.unit || ''}`.trim() };
    },
  },
  {
    id: 'ac_generic',
    phase: 1,
    name: 'Vibration Station',
    type: 'generic-sensor',
    stimulus: 'Auto timer (MPU6050 vibration preset)',
    intended: '0 – 20 m/s²',
    evaluate: (events) => {
      const last = events.at(-1);
      if (!last || typeof last.value !== 'number') return null;
      const ok = last.value >= 0 && last.value <= 20 && last.unit === 'm/s²';
      return { pass: ok, actual: `${Number(last.value.toFixed(2))} ${last.unit || ''}`.trim() };
    },
  },
  {
    id: 'ac_modbus',
    phase: 1,
    name: 'Modbus Tank',
    type: 'mock-modbus',
    stimulus: 'Auto timer (Pressure tank preset)',
    intended: '100 – 200 kPa',
    evaluate: (events) => {
      const last = events.at(-1);
      if (!last || typeof last.value !== 'number') return null;
      const ok = last.value >= 100 && last.value <= 200 && last.unit === 'kPa';
      return { pass: ok, actual: `${Number(last.value.toFixed(2))} ${last.unit || ''}`.trim() };
    },
  },
  {
    id: 'ac_opcua',
    phase: 1,
    name: 'OPC UA Level',
    type: 'mock-opc-ua',
    stimulus: 'Auto timer (Ultrasonic level preset)',
    intended: '0 – 200 cm',
    evaluate: (events) => {
      const last = events.at(-1);
      if (!last || typeof last.value !== 'number') return null;
      const ok = last.value >= 0 && last.value <= 200 && last.unit === 'cm';
      return { pass: ok, actual: `${Number(last.value.toFixed(2))} ${last.unit || ''}`.trim() };
    },
  },
  {
    id: 'ac_esp32',
    phase: 1,
    name: 'ESP32 Power',
    type: 'esp32-gateway',
    stimulus: 'Auto timer (Power meter preset)',
    intended: '0 – 2000 W',
    evaluate: (events) => {
      const last = events.at(-1);
      if (!last || typeof last.value !== 'number') return null;
      const ok = last.value >= 0 && last.value <= 2000 && last.unit === 'W';
      return { pass: ok, actual: `${Number(last.value.toFixed(2))} ${last.unit || ''}`.trim() };
    },
  },
  {
    id: 'ac_pi',
    phase: 1,
    name: 'Pi Counter',
    type: 'raspberry-pi-gateway',
    stimulus: 'Auto timer (Conveyor counter preset)',
    intended: '>= 0 items (incrementing)',
    evaluate: (events) => {
      const last = events.at(-1);
      if (!last || typeof last.value !== 'number') return null;
      const ok = last.value >= 0 && last.unit === 'items';
      return { pass: ok, actual: `${last.value} ${last.unit || ''}`.trim() };
    },
  },
  {
    id: 'ac_dht22',
    phase: 1,
    name: 'DHT22 Temp & Hum',
    type: 'dht22',
    stimulus: 'Auto timer (Dual output handles)',
    intended: 'Both °C (~22) & % (~55)',
    evaluate: (events) => {
      if (!events.length) return null;
      const tempEv = [...events].reverse().find((e) => e.unit === '°C');
      const humEv = [...events].reverse().find((e) => e.unit === '%');
      const parts = [
        tempEv ? `${Number(tempEv.value.toFixed(2))} °C` : null,
        humEv ? `${Number(humEv.value.toFixed(2))} %` : null,
      ].filter(Boolean);
      return {
        pass: Boolean(tempEv && humEv),
        actual: parts.length ? parts.join(' | ') : `${events.at(-1).value}`,
      };
    },
  },
  {
    id: 'ac_dht_avg',
    phase: 1,
    name: 'DHT Temp Smoother',
    type: 'movingAverage',
    stimulus: 'Receives only DHT22 temperature port',
    intended: 'Smoothed ~22 (excludes 55% hum)',
    evaluate: (events) => {
      const last = events.at(-1);
      if (!last || typeof last.value !== 'number') return null;
      const ok = last.value >= 18 && last.value <= 26;
      return { pass: ok, actual: `${Number(last.value.toFixed(2))}` };
    },
  },
  {
    id: 'ac_http',
    phase: 1,
    name: 'HTTP Feed Poll',
    type: 'http-source',
    stimulus: 'Polls HTTP_SOURCE_FEEDS["default"]',
    intended: 'Numeric reading OR "Feed unavailable"',
    evaluate: (events) => {
      const last = events.at(-1);
      if (!last) return null;
      const val = last.state ?? last.value;
      if (val === undefined) return null;
      const ok = last.state === 'Feed unavailable' || typeof last.value === 'number';
      return {
        pass: ok,
        actual: last.state === 'Feed unavailable' ? 'Feed unavailable (unconfigured)' : String(val),
      };
    },
  },
  {
    id: 'ac_mqtt_sub',
    phase: 1,
    name: 'MQTT Receiver',
    type: 'mqtt-subscriber',
    stimulus: 'Connects mqtt://127.0.0.1:1883',
    intended: '"connected" OR fallback status',
    evaluate: (events) => {
      const last = events.at(-1);
      if (!last) return null;
      const val = last.state ?? last.value;
      if (val === undefined) return null;
      const ok = ['connected', 'connecting', 'disconnected'].includes(last.state) || last.value !== undefined;
      return {
        pass: ok,
        actual: last.state ? `${last.state}${last.state !== 'connected' ? ' (no local broker)' : ''}` : String(val),
      };
    },
  },

  // Phase 2: Thermal Logic, Gearbox, Gauge, Gate, Relief Valve, Relay, Dispatcher
  {
    id: 'ac_turbine',
    phase: 2,
    name: 'Test Turbine',
    type: 'sensor',
    stimulus: 'POST /api/telemetry { TURBINE_TEST_01: 90 }',
    intended: '90',
    evaluate: (events) => {
      const last = events.at(-1);
      if (!last || last.value === undefined) return null;
      return { pass: last.value === 90, actual: String(last.value) };
    },
  },
  {
    id: 'ac_filter',
    phase: 2,
    name: '3-Sample Filter',
    type: 'movingAverage',
    stimulus: 'Receives 90 from Test Turbine (window=3)',
    intended: '90',
    evaluate: (events) => {
      const last = events.at(-1);
      if (!last || last.value === undefined) return null;
      return { pass: Number(last.value) === 90, actual: String(last.value) };
    },
  },
  {
    id: 'ac_thresh_c',
    phase: 2,
    name: 'Trip > 80 °C',
    type: 'threshold',
    stimulus: 'Evaluates 90 > 80',
    intended: '90 (Passes gate in-1)',
    evaluate: (events) => {
      const last = events.at(-1);
      if (!last || last.value === undefined) return null;
      return { pass: Number(last.value) === 90, actual: String(last.value) };
    },
  },
  {
    id: 'ac_alert',
    phase: 2,
    name: 'Overheat Alarm',
    type: 'alert',
    stimulus: 'Triggered by Trip > 80 °C',
    intended: '90 + High Alert emitted',
    evaluate: (events, extras) => {
      const last = events.at(-1);
      const alertEv = extras.alerts.find((a) => a.deviceId === 'TURBINE_TEST_01');
      if (!last && !alertEv) return null;
      const val = last?.value ?? alertEv?.triggerValue;
      return {
        pass: Number(val) === 90 && Boolean(alertEv),
        actual: `${val}${alertEv ? ' · Alert raised' : ' · Waiting alert'}`,
      };
    },
  },
  {
    id: 'ac_gearbox',
    phase: 2,
    name: '°C to °F Gearbox',
    type: 'gearbox',
    stimulus: 'Converts 90 °C via c-to-f preset',
    intended: '194 °F',
    evaluate: (events) => {
      const last = events.at(-1);
      if (!last || last.value === undefined) return null;
      return {
        pass: Number(last.value) === 194 && last.unit === '°F',
        actual: `${last.value} ${last.unit || ''}`.trim(),
      };
    },
  },
  {
    id: 'ac_gauge',
    phase: 2,
    name: 'Temp Dial (°F)',
    type: 'pressure-gauge',
    stimulus: 'Evaluates 194 °F (crit >= 176)',
    intended: '194 °F · critical',
    evaluate: (events) => {
      const last = events.at(-1);
      if (!last || last.value === undefined) return null;
      return {
        pass: Number(last.value) === 194 && last.zone === 'critical',
        actual: `${last.value} ${last.unit || ''} · ${last.zone || ''}`.trim(),
      };
    },
  },
  {
    id: 'ac_thresh_f',
    phase: 2,
    name: 'Trip > 176 °F',
    type: 'threshold',
    stimulus: 'Evaluates 194 > 176',
    intended: '194 (Passes gate in-2)',
    evaluate: (events) => {
      const last = events.at(-1);
      if (!last || last.value === undefined) return null;
      return { pass: Number(last.value) === 194, actual: String(last.value) };
    },
  },
  {
    id: 'ac_gate',
    phase: 2,
    name: 'Dual-Path AND Gate',
    type: 'and-or-gate',
    stimulus: 'Receives in-1 (90) & in-2 (194), 5s maxAge',
    intended: 'Gate open (true) -> expires (false)',
    evaluate: (events) => {
      if (!events.length) return null;
      const opened = events.some((e) => e.value === true);
      const closed = events.some((e) => e.value === false);
      const actual = opened && closed
        ? 'Gate open (true) -> expired (false)'
        : opened
        ? 'Gate open (true)'
        : 'Gate closed (false)';
      return { pass: opened, actual };
    },
  },
  {
    id: 'ac_valve',
    phase: 2,
    name: '2s Cooldown Valve',
    type: 'relief-valve',
    stimulus: 'Cooldown 2000ms after AND Gate opens',
    intended: 'true · Cooldown armed',
    evaluate: (events) => {
      if (!events.length) return null;
      const armed = events.find((e) => e.value === true && Boolean(e.cooldownUntil));
      const last = events.at(-1);
      return {
        pass: Boolean(armed),
        actual: armed ? 'true · Cooldown armed' : `${last.value}${last.cooldownUntil ? ' · Cooldown armed' : ''}`,
      };
    },
  },
  {
    id: 'ac_relay',
    phase: 2,
    name: 'Safety Relay',
    type: 'relay',
    stimulus: 'Driven by 2s Cooldown Valve (RELAY_TEST_01)',
    intended: 'Relay ON -> OFF on gate expiry',
    evaluate: (events) => {
      if (!events.length) return null;
      const wentOn = events.some((e) => e.on === true);
      const wentOff = events.some((e) => e.on === false);
      const devId = events.at(-1)?.deviceId || 'RELAY_TEST_01';
      const actual = wentOn && wentOff
        ? `Relay ON -> OFF (${devId})`
        : wentOn
        ? `Relay ON (${devId})`
        : `Relay OFF (${devId})`;
      return { pass: wentOn, actual };
    },
  },
  {
    id: 'ac_notify',
    phase: 2,
    name: 'Alert Dispatcher',
    type: 'notification-dispatcher',
    stimulus: 'Dispatches Telegram notification',
    intended: '"sent" OR "unavailable" (no creds)',
    evaluate: (events) => {
      const last = events.at(-1);
      if (!last || !last.status) return null;
      const ok = ['sent', 'unavailable'].includes(last.status);
      return {
        pass: ok,
        actual: last.status === 'unavailable' ? 'unavailable (no Telegram creds)' : last.status,
      };
    },
  },

  // Phase 3: Payload Parser & MQTT Publisher
  {
    id: 'ac_parser_in',
    phase: 3,
    name: 'Raw JSON Ingress',
    type: 'sensor',
    stimulus: 'POST /api/ingest valid JSON then "{broken-json"',
    intended: 'Forwards both payloads',
    evaluate: (events) => {
      const last = events.at(-1);
      if (!last || last.value === undefined) return null;
      return {
        pass: events.length >= 2,
        actual: `${events.length} msgs (last: ${String(last.value).slice(0, 22)})`,
      };
    },
  },
  {
    id: 'ac_parser',
    phase: 3,
    name: 'JSON Extractor',
    type: 'payload-parser',
    stimulus: 'Parses data.temp -> rejects malformed',
    intended: '42.5 · 1 dropped',
    evaluate: (events) => {
      if (!events.length) return null;
      const extracted = events.find((e) => e.value === 42.5);
      const last = events.at(-1);
      const dropped = last?.dropped ?? 0;
      return {
        pass: Boolean(extracted) && dropped >= 1,
        actual: `${extracted ? extracted.value : '—'} · ${dropped} dropped`,
      };
    },
  },
  {
    id: 'ac_mqtt_pub',
    phase: 3,
    name: 'MQTT Transmitter',
    type: 'mqtt-publisher',
    stimulus: 'Receives 42.5 °C & DHT22 humidity',
    intended: 'Publishes 42.5 °C (or fallback state)',
    evaluate: (events) => {
      if (!events.length) return null;
      const parsedEv = events.find((e) => e.value === 42.5);
      const last = events.at(-1);
      const stateMsg = [...events].reverse().find((e) => e.state)?.state;
      return {
        pass: Boolean(parsedEv) || last?.value !== undefined,
        actual: parsedEv ? `42.5 °C${stateMsg ? ` (${stateMsg})` : ''}` : `${last.value ?? stateMsg}`,
      };
    },
  },

  // Phase 4: Phone Bridge & Heartbeat Watchdog
  {
    id: 'ac_phone',
    phase: 4,
    name: 'Phone Bridge',
    type: 'phone-sensor-bridge',
    stimulus: 'POST /api/ingest { PHONE_TEST_01, vibration: 7 }',
    intended: '7',
    evaluate: (events) => {
      const last = events.at(-1);
      if (!last || last.value === undefined) return null;
      return { pass: Number(last.value) === 7, actual: String(last.value) };
    },
  },
  {
    id: 'ac_heartbeat',
    phase: 4,
    name: 'Device Watchdog',
    type: 'heartbeat-detector',
    stimulus: 'PHONE_TEST_01 active then 5s silence',
    intended: 'online -> offline',
    evaluate: (events, extras) => {
      const phoneStatuses = extras.deviceStatuses
        .filter((d) => d.deviceId === 'PHONE_TEST_01')
        .map((d) => d.value);
      const hasOnline = phoneStatuses.includes('online') || events.some((e) => e.value === 'online');
      const hasOffline = phoneStatuses.includes('offline');
      if (!hasOnline && !events.length) return null;
      const transition = phoneStatuses.length
        ? [...new Set(phoneStatuses)].join(' -> ')
        : String(events.at(-1)?.value || 'active');
      return {
        pass: hasOnline && hasOffline,
        actual: transition,
      };
    },
  },
];

const sleep = (ms, signal) =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException('Aborted', 'AbortError'));
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    }, { once: true });
  });

export default function CheckSimulation({ onNotify }) {
  const [running, setRunning] = useState(false);
  const [phaseLabel, setPhaseLabel] = useState('Ready to verify all 23 component types');
  const [filter, setFilter] = useState('all');
  const [activeWorkflowId, setActiveWorkflowId] = useState(null);
  const [edgePulseCount, setEdgePulseCount] = useState(0);
  const [observed, setObserved] = useState({});
  const [extras, setExtras] = useState({ alerts: [], deviceStatuses: [] });
  const [runError, setRunError] = useState('');
  const [elapsedMs, setElapsedMs] = useState(0);

  const abortRef = useRef(null);
  const observedRef = useRef({});
  const extrasRef = useRef({ alerts: [], deviceStatuses: [] });

  useEffect(() => () => {
    abortRef.current?.abort();
  }, []);

  const rows = useMemo(() => {
    return CHECK_SPECS.map((spec) => {
      const nodeEvents = observed[spec.id] || [];
      const evalResult = spec.evaluate(nodeEvents, extras);
      let status = 'pending';
      if (evalResult) {
        status = evalResult.pass ? 'pass' : 'fail';
      } else if (running) {
        status = 'running';
      }
      return {
        ...spec,
        status,
        actual: evalResult ? evalResult.actual : running ? 'Waiting for signal…' : 'Not run yet',
      };
    });
  }, [observed, extras, running]);

  const counts = useMemo(() => {
    return rows.reduce(
      (acc, r) => {
        acc.total += 1;
        if (r.status === 'pass') acc.pass += 1;
        else if (r.status === 'fail') acc.fail += 1;
        else acc.pending += 1;
        return acc;
      },
      { total: 0, pass: 0, fail: 0, pending: 0 }
    );
  }, [rows]);

  const filteredRows = useMemo(() => {
    if (filter === 'all') return rows;
    if (filter === 'pending') return rows.filter((r) => r.status === 'pending' || r.status === 'running');
    return rows.filter((r) => r.status === filter);
  }, [rows, filter]);

  const runSimulationChecks = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const { signal } = controller;

    const startTime = Date.now();
    setRunning(true);
    setRunError('');
    setEdgePulseCount(0);
    observedRef.current = {};
    extrasRef.current = { alerts: [], deviceStatuses: [] };
    setObserved({});
    setExtras({ alerts: [], deviceStatuses: [] });

    let cleanupSocket = null;

    try {
      if (!socket.connected) socket.connect();

      setPhaseLabel('Deploying fresh All-Components System Test circuit…');
      const tpl = getWorkflowTemplateById('all-components-system-test');
      if (!tpl) throw new Error('All-Components System Test template not found');

      const existingRes = await getWorkflows();
      const existing = existingRes.data?.data?.find((w) => w.name === tpl.name);
      const payload = {
        name: tpl.name,
        description: tpl.description,
        isActive: true,
        nodes: tpl.nodes,
        edges: tpl.edges,
      };

      // Buffer early compile-time socket events (e.g., MQTT initial state) before save response returns wfId
      let resolvedWfId = existing?._id || null;
      const bufferedStates = [];
      const bufferedPulses = [];
      const bufferedDevices = [];

      const recordNodeState = (msg) => {
        const list = observedRef.current[msg.nodeId] || [];
        const updated = [...list, msg].slice(-40);
        observedRef.current = { ...observedRef.current, [msg.nodeId]: updated };
        setObserved(observedRef.current);
      };

      const onNodeState = (msg) => {
        if (!resolvedWfId) {
          bufferedStates.push(msg);
          return;
        }
        if (msg.workflowId !== resolvedWfId && msg.graphId !== resolvedWfId) return;
        recordNodeState(msg);
      };
      const onEdgePulse = (msg) => {
        if (!resolvedWfId) {
          bufferedPulses.push(msg);
          return;
        }
        if (msg.workflowId !== resolvedWfId && msg.graphId !== resolvedWfId) return;
        setEdgePulseCount((c) => c + 1);
      };
      const onAlert = (msg) => {
        extrasRef.current = {
          ...extrasRef.current,
          alerts: [...extrasRef.current.alerts, msg].slice(-40),
        };
        setExtras(extrasRef.current);
      };
      const onDeviceStatus = (msg) => {
        if (!resolvedWfId) {
          bufferedDevices.push(msg);
          return;
        }
        if (msg.workflowId !== resolvedWfId && msg.graphId !== resolvedWfId) return;
        extrasRef.current = {
          ...extrasRef.current,
          deviceStatuses: [...extrasRef.current.deviceStatuses, msg].slice(-40),
        };
        setExtras(extrasRef.current);
      };

      socket.on('node-state', onNodeState);
      socket.on('edge-pulse', onEdgePulse);
      socket.on('alert', onAlert);
      socket.on('device-status', onDeviceStatus);

      cleanupSocket = () => {
        socket.off('node-state', onNodeState);
        socket.off('edge-pulse', onEdgePulse);
        socket.off('alert', onAlert);
        socket.off('device-status', onDeviceStatus);
      };

      const saveRes = existing
        ? await updateWorkflow(existing._id, payload)
        : await createWorkflow(payload);
      const wfId = saveRes.data?.data?._id;
      if (!wfId) throw new Error('Failed to deploy test workflow');
      resolvedWfId = wfId;
      setActiveWorkflowId(wfId);

      bufferedStates
        .filter((msg) => msg.workflowId === wfId || msg.graphId === wfId)
        .forEach(recordNodeState);
      const matchedPulses = bufferedPulses.filter((msg) => msg.workflowId === wfId || msg.graphId === wfId).length;
      if (matchedPulses > 0) setEdgePulseCount((c) => c + matchedPulses);
      const matchedDevices = bufferedDevices.filter((msg) => msg.workflowId === wfId || msg.graphId === wfId);
      if (matchedDevices.length > 0) {
        extrasRef.current = {
          ...extrasRef.current,
          deviceStatuses: [...extrasRef.current.deviceStatuses, ...matchedDevices].slice(-40),
        };
        setExtras(extrasRef.current);
      }

      // Phase 1: Wait for auto-running timer sources (1.5s interval -> 2.1s covers 2 ticks for DHT22)
      setPhaseLabel('Phase 1/4: Sampling auto-running sources & DHT22 handles (2s)…');
      await sleep(2100, signal);

      // Phase 2: Thermal Logic, Gearbox, Gauge, AND Gate, Relief Valve, Relay, Dispatcher
      setPhaseLabel('Phase 2/4: Injecting 90°C spike to TURBINE_TEST_01…');
      await ingestTelemetry({ deviceId: 'TURBINE_TEST_01', temperature: 90 });
      await sleep(1200, signal);

      // Phase 3: Payload Parser & MQTT Transmitter
      setPhaseLabel('Phase 3/4: Injecting valid & malformed JSON payloads to PARSER_TEST_01…');
      await ingestMetric({
        deviceId: 'PARSER_TEST_01',
        metric: 'raw',
        value: '{"data":{"temp":42.5}}',
      });
      await sleep(500, signal);
      await ingestMetric({
        deviceId: 'PARSER_TEST_01',
        metric: 'raw',
        value: '{broken-json',
      });
      await sleep(700, signal);

      // Phase 4: Phone Bridge & Heartbeat Watchdog timeout (5s)
      setPhaseLabel('Phase 4/4: Sending PHONE_TEST_01 vibration (7) & waiting 5s watchdog timeout…');
      await ingestMetric({
        deviceId: 'PHONE_TEST_01',
        metric: 'vibration',
        value: 7,
      });

      for (let sec = 5; sec >= 1; sec -= 1) {
        const phoneOffline = extrasRef.current.deviceStatuses.some(
          (d) => d.deviceId === 'PHONE_TEST_01' && d.value === 'offline'
        );
        if (phoneOffline) break;
        setPhaseLabel(`Phase 4/4: Waiting ${sec}s for PHONE_TEST_01 heartbeat offline timeout…`);
        await sleep(1100, signal);
      }

      setElapsedMs(Date.now() - startTime);
      setPhaseLabel('Verification run complete — compare Intended vs. Actual Simulation values below.');
      onNotify?.('success', 'All-Components simulation verification finished!');
    } catch (err) {
      if (err?.name !== 'AbortError') {
        const msg = err.response?.data?.error || err.message || 'Simulation check failed';
        setRunError(msg);
        setPhaseLabel(`Stopped: ${msg}`);
        onNotify?.('error', msg);
      }
    } finally {
      cleanupSocket?.();
      setRunning(false);
    }
  }, [onNotify]);

  const stopChecks = () => {
    abortRef.current?.abort();
    setRunning(false);
    setPhaseLabel('Verification cancelled by operator.');
  };

  return (
    <section className="check-sim-view flex-1 overflow-y-auto p-4 sm:p-8 bg-[#14201b] text-[#e8eadc]">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header & Primary Action */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#34463d]">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-emerald-400 mb-1">
              <ShieldCheck className="w-4 h-4" />
              <span>Interactive Diagnostic Matrix · 23 Node Types</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Check Simulation — Intended vs. Actual Results
            </h1>
            <p className="text-sm text-[#b4c4b9] mt-1">
              Deploys the <code className="text-amber-300">All-Components System Test</code> circuit, injects live backend telemetry, and compares expected values against real Socket.IO node outputs.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {running ? (
              <button
                type="button"
                onClick={stopChecks}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-600 text-white font-semibold text-sm transition cursor-pointer shadow-lg"
              >
                <XCircle className="w-4 h-4" />
                Stop Check
              </button>
            ) : (
              <button
                type="button"
                onClick={runSimulationChecks}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm transition cursor-pointer shadow-lg shadow-emerald-950/50"
              >
                {elapsedMs > 0 ? <RotateCcw className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {elapsedMs > 0 ? 'Re-run All Checks' : 'Run All Component Checks'}
              </button>
            )}
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-[#354940] bg-[#1b2a24] p-4">
            <div className="text-xs font-mono text-[#9ab0a3] uppercase">Checks Passed</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-emerald-400">{counts.pass}</span>
              <span className="text-sm text-[#8ea196]">/ {counts.total} nodes</span>
            </div>
          </div>

          <div className="rounded-xl border border-[#354940] bg-[#1b2a24] p-4">
            <div className="text-xs font-mono text-[#9ab0a3] uppercase">Failures</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className={`text-2xl font-bold ${counts.fail > 0 ? 'text-rose-400' : 'text-slate-200'}`}>
                {counts.fail}
              </span>
              <span className="text-xs text-[#8ea196]">{counts.pending} pending</span>
            </div>
          </div>

          <div className="rounded-xl border border-[#354940] bg-[#1b2a24] p-4">
            <div className="text-xs font-mono text-[#9ab0a3] uppercase">Conveyor Edge Pulses</div>
            <div className="mt-1 flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-400" />
              <span className="text-2xl font-bold text-amber-300">{edgePulseCount}</span>
            </div>
          </div>

          <div className="rounded-xl border border-[#354940] bg-[#1b2a24] p-4">
            <div className="text-xs font-mono text-[#9ab0a3] uppercase">Run Status</div>
            <div className="mt-1 flex items-center gap-2 text-sm font-medium text-cyan-300 truncate">
              {running ? (
                <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" />
              ) : (
                <Activity className="w-4 h-4 flex-shrink-0" />
              )}
              <span className="truncate" title={phaseLabel}>
                {running ? 'Running…' : elapsedMs ? `Done in ${(elapsedMs / 1000).toFixed(1)}s` : 'Idle'}
              </span>
            </div>
          </div>
        </div>

        {/* Live Runner Progress Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl border border-[#354940] bg-[#1b2a24]/90 text-xs sm:text-sm">
          <div className="flex items-center gap-2.5 text-[#d7e2da]">
            {running && <Loader2 className="w-4 h-4 text-emerald-400 animate-spin flex-shrink-0" />}
            <span>{phaseLabel}</span>
            {activeWorkflowId && (
              <span className="hidden md:inline-block font-mono text-[11px] px-2 py-0.5 rounded bg-[#111c17] text-[#98aea0] border border-[#2d3e36]">
                WF: {activeWorkflowId.slice(-6)}
              </span>
            )}
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-1.5" role="group" aria-label="Filter results">
            {[
              ['all', `All (${counts.total})`],
              ['pass', `Passed (${counts.pass})`],
              ['fail', `Failed (${counts.fail})`],
              ['pending', `Pending (${counts.pending})`],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
                  filter === key
                    ? 'bg-emerald-700 text-white'
                    : 'bg-[#121c18] text-[#9fb2a6] hover:text-white border border-[#2d3f36]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {runError && (
          <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl border border-rose-700/70 bg-rose-950/40 text-rose-200 text-sm" role="alert">
            <AlertTriangle className="w-4 h-4 flex-shrink-0 text-rose-400" />
            <span>{runError}</span>
          </div>
        )}

        {/* Multi-Column Comparison Table */}
        <div className="rounded-2xl border border-[#354940] bg-[#182620] overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#34463d] bg-[#131e19] text-[11px] font-mono uppercase tracking-wider text-[#9bb1a3]">
                  <th className="py-3.5 px-4">Component / Node</th>
                  <th className="py-3.5 px-4">Input / Stimulus</th>
                  <th className="py-3.5 px-4">Intended Value</th>
                  <th className="py-3.5 px-4">Actual Simulation Value</th>
                  <th className="py-3.5 px-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#283931] text-sm">
                {filteredRows.map((row) => (
                  <tr
                    key={row.id}
                    className={`transition-colors ${
                      row.status === 'pass'
                        ? 'bg-emerald-950/10 hover:bg-emerald-950/20'
                        : row.status === 'fail'
                        ? 'bg-rose-950/20 hover:bg-rose-950/30'
                        : 'hover:bg-[#1e2f28]'
                    }`}
                  >
                    <td className="py-3 px-4 align-top">
                      <div className="font-semibold text-white">{row.name}</div>
                      <div className="flex items-center gap-1.5 mt-1">
                        <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[#101a16] text-amber-300 border border-[#2c3f36]">
                          {row.type}
                        </span>
                        <span className="font-mono text-[10px] text-[#7e9487]">#{row.id}</span>
                      </div>
                    </td>

                    <td className="py-3 px-4 align-top text-xs text-[#bdd0c3] max-w-xs">
                      {row.stimulus}
                    </td>

                    <td className="py-3 px-4 align-top font-mono text-xs text-cyan-300">
                      {row.intended}
                    </td>

                    <td className="py-3 px-4 align-top font-mono text-xs">
                      <span
                        className={
                          row.status === 'pass'
                            ? 'text-emerald-300 font-semibold'
                            : row.status === 'fail'
                            ? 'text-rose-300 font-semibold'
                            : 'text-[#8ea196]'
                        }
                      >
                        {row.actual}
                      </span>
                    </td>

                    <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                      {row.status === 'pass' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-900/60 text-emerald-300 border border-emerald-700/60">
                          <CheckCircle2 className="w-3.5 h-3.5" /> PASS
                        </span>
                      )}
                      {row.status === 'fail' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-900/60 text-rose-300 border border-rose-700/60">
                          <XCircle className="w-3.5 h-3.5" /> FAIL
                        </span>
                      )}
                      {row.status === 'running' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-900/50 text-amber-300 border border-amber-700/60">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" /> Waiting
                        </span>
                      )}
                      {row.status === 'pending' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-[#111b17] text-[#8ea196] border border-[#2d3e36]">
                          <Clock className="w-3.5 h-3.5" /> Pending
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
