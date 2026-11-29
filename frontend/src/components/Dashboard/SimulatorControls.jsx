import React, { useState } from 'react';
import api from '../../services/api';

const mock = import.meta.env.VITE_MOCK_SIMULATOR === 'true';
export default function SimulatorControls() {
  const [count,setCount] = useState(1);
  const [devices,setDevices] = useState([]);
  const [device,setDevice] = useState('');
  const [magnitude,setMagnitude] = useState(25);
  const [duration,setDuration] = useState(5000);
  const [status,setStatus] = useState('');
  const [busy,setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    const spawn = event.nativeEvent.submitter?.value === 'spawn';
    setBusy(true);
    try {
      if (spawn) {
        const ids = mock ? Array.from({length:count},(_,i)=>'SIM_'+(devices.length+i+1))
          : (await api.post('/sim/spawn',{count:Number(count)})).data.deviceIds;
        if (!Array.isArray(ids) || !ids.length) throw Error();
        setDevices(prev=>[...new Set([...prev,...ids])]);
        setDevice(ids[0]);
        setStatus(ids.length+' virtual devices created.');
      } else {
        if (!device.trim()) return;
        if (!mock) await api.post('/sim/'+encodeURIComponent(device)+'/anomaly',{magnitude:Number(magnitude),durationMs:Number(duration)});
        setStatus(mock?'Mock anomaly accepted. The simulator preview does not produce telemetry.':'Anomaly request accepted.');
      }
    } catch { setStatus('Simulator service unavailable. Check the simulator connection.'); }
    finally { setBusy(false); }
  }
  return <section className="monitor-instrument"><h3>Simulator {mock && '· Mock preview'}</h3>
    <form onSubmit={submit}><label>Device count <input type="number" min="1" max="100" required value={count} onChange={e=>setCount(e.target.value)}/></label>
    <button disabled={busy} value="spawn">Spawn devices</button>
    <label>Target device <input list="sim-targets" value={device} onChange={e=>setDevice(e.target.value)}/></label>
    <datalist id="sim-targets">{devices.map(id=><option key={id}>{id}</option>)}</datalist>
    <label>Magnitude <input type="number" required value={magnitude} onChange={e=>setMagnitude(e.target.value)}/></label>
    <label>Duration (ms) <input type="number" min="1" required value={duration} onChange={e=>setDuration(e.target.value)}/></label>
    <button value="inject" disabled={busy || !device.trim()}>Inject anomaly</button></form><p role="status">{status}</p></section>;
}
