import {usePlantSound} from './usePlantSound';
import TestBench from './TestBench';
import React, { useEffect, useState } from 'react';

const comparisons = {
  '>': (a,b) => a > b, '>=': (a,b) => a >= b,
  '<': (a,b) => a < b, '<=': (a,b) => a <= b,
  '==': (a,b) => a === b, '===': (a,b) => a === b,
};

export default function CircuitTest({ monitor, nodes, edges, validation, onTrace, onAlert, onTestFeed }) {
  const [running, setRunning] = useState(false);
  const [load, setLoad] = useState(50);
  const [samples, setSamples] = useState([]);
  const equipment=React.useMemo(()=>nodes.map(node=>({
    id:node.id, type:node.type, label:node.data?.label||node.type, deviceId:node.data?.deviceId,
  })),[nodes]);
  const [fault,setFault] = useState('');
  const [latched,setLatched] = useState('');
  const [volume,setVolume] = useState(30);
  const [sound,setSound] = useState(false);
  const [plantState,setPlantState]=useState('Idle');
  useEffect(()=>{
    if(monitor) onTestFeed({equipment,samples,running,latched});
  },[monitor,onTestFeed,equipment,samples,running,latched]);
  const latchRef=React.useRef('');
  const graph=React.useRef({nodes,edges});graph.current={nodes,edges};
  const faultRef=React.useRef(fault);
  faultRef.current=fault;
  const kinds=React.useMemo(()=>nodes.map(n=>n.type),[nodes]);
  const unlockSound=usePlantSound(running && validation.isValid,load,Boolean(latched && samples.at(-1)?.alarm),volume,sound,kinds,fault);
  const startStop=()=>{if(!running && sound)unlockSound();setRunning(value=>!value);};
  const switchSound=next=>{if(next)unlockSound();setSound(next);};
  const alertRef=React.useRef(onAlert);alertRef.current=onAlert;
  const loadRef = React.useRef(load);
  loadRef.current = load;
  useEffect(() => {
    if (!running || !validation.isValid) {
      onTrace(null);
      return;
    }
    setSamples([]);
    let unsafeSamples=0;
    let tick = 0;
    let temperature = 55;
    const windows = new Map();
    function sample() {
      const {nodes,edges}=graph.current;
      const stress = loadRef.current / 100;
      const wave = Math.sin(++tick * 0.8);
      temperature += (55 + stress * 45 - temperature) * 0.26;
      const reading = { temperature: temperature + wave, pressure: 90 + stress * 40 + wave,
        vibration: 4 + stress * 15, humidity: 45 + wave, voltage: 230 - stress * 4, current: 2 + stress * 8 };
      const issue=faultRef.current;
      if(issue==='Pressure spike') reading.pressure+=35;
      if(issue==='Clogged filter') { reading.pressure+=24; reading.temperature+=8; }
      if(issue==='Vibration fault') reading.vibration+=15;
      const trace = {};
      const byId = new Map(nodes.map(node => [node.id,node]));
      const pending = nodes.filter(node => node.type === 'sensor').map(node => [node, reading]);
      while (pending.length) {
        const [node, input] = pending.shift();
        if (!node || Object.hasOwn(trace,node.id)) continue;
        const data = node.data || {};
        const field = data.field || 'temperature';
        let value = input[field];
        let next = input;
        if (node.type === 'movingAverage' || node.type === 'transform') {
          const history = windows.get(node.id) || [];
          history.push(value);
          if (history.length > Number(data.windowSize || 5)) history.shift();
          windows.set(node.id,history);
          value = history.reduce((sum,v) => sum + v, 0) / history.length;
          next = { ...input, [field]: value };
        }
        trace[node.id] = node.type === 'alert' ? data.message || 'Alert triggered' : value === undefined ? `${field} · idle` : field + ' · ' + Number(value).toFixed(1);
        if (node.type === 'threshold' && !comparisons[data.operator || '>']?.(value, Number(data.value ?? 80))) {
          trace[node.id] += ' · valve closed';
          continue;
        }
        for (const edge of edges) if (edge.source === node.id) pending.push([byId.get(edge.target),next]);
      }
      const alarm = nodes.find(node => node.type === "alert" && trace[node.id]);
      const message = alarm ? trace[alarm.id] : issue || null;
      {
        unsafeSamples=message ? unsafeSamples+1 : 0;
        if (unsafeSamples>=3 && latchRef.current!==message) {
          latchRef.current=message; setLatched(message); alertRef.current?.(message);
        }
        const state=latchRef.current?'Tripped':unsafeSamples>=2?'Overloaded':unsafeSamples || reading.temperature>76?'Warning':'Running';
        setPlantState(state);
        trace.plant={state, pressure:reading.pressure,vibration:reading.vibration,load:loadRef.current};
        for(const node of nodes){
          if(node.type==='alert' && trace[node.id] && !latchRef.current) delete trace[node.id];
          if(node.type==='alert' && latchRef.current && edges.some(e=>e.target===node.id && trace[e.source])) trace[node.id]=latchRef.current;
        }
      }
      setSamples(previous => [...previous.slice(-59), { ...reading, timestamp:new Date().toISOString(), sensorIds:nodes.filter(n=>n.type==='sensor').map(n=>n.id), tick, alarm: message }]);
      onTrace(trace);
    }
    sample();
    const timer = setInterval(sample, 800);
    return () => clearInterval(timer);
  }, [running, validation.isValid, onTrace]);
  if (monitor) return <TestBench fault={fault} setFault={next=>{setFault(next);if(next==='Power cut'){setRunning(false);setLatched('Power cut');latchRef.current='Power cut';alertRef.current?.('Power cut: test stopped. Restore power to restart.');}}}
    latched={latched} plantState={running ? plantState : samples.length?'Stopped':'Idle'} reset={()=>{setLatched('');latchRef.current='';}} volume={volume} setVolume={setVolume} sound={sound} setSound={switchSound} running={running} samples={samples} load={load} setLoad={setLoad} valid={validation.isValid} toggle={startStop} />;
  return <div className="circuit-test">
    <button type="button" disabled={(!validation.isValid && !running)||fault==='Power cut'} aria-pressed={running} onClick={startStop}>
      {running ? 'Stop machines' : 'Start test run'}
    </button>
    <button aria-pressed={sound} onClick={()=>switchSound(!sound)}>{sound?'Mute plant':'Enable sound'}</button>
    {latched && <button disabled={Boolean(fault)||Boolean(running && samples.at(-1)?.alarm)} onClick={()=>{setLatched('');latchRef.current='';}}>Reset relay</button>}
    {running && <label>Machine load · {load}%<input aria-label="Machine load" type="range" min="0" max="100" value={load} onChange={e => setLoad(Number(e.target.value))} /></label>}
  </div>;
}
