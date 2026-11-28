import React from 'react';

const instruments = [
  ['temperature', 'Temperature', '°C', 110],
  ['pressure', 'Pressure', 'psi', 150],
  ['vibration', 'Vibration', 'mm/s', 25],
];

function Instrument({ channel, label, unit, scale, samples }) {
  const latest = samples.at(-1)?.[channel];
  const points = samples.map((sample, i) => {
    const x = 120 - (samples.length - i - 1) * 2;
    const y = 29 - Math.min(1, sample[channel] / scale) * 26;
    return `${x},${y}`;
  }).join(' ');
  return <div className="bay-instrument">
    <svg className="bench-dial" viewBox="0 0 84 50" aria-hidden="true">
      <path d="M8 43a34 34 0 0 1 68 0" fill="none" stroke="#b3baa7" strokeWidth="5" strokeDasharray="1 4"/>
      <path d="M65 18q9 10 11 23" fill="none" stroke="#b96d47" strokeWidth="3"/>
      <g transform={`rotate(${-85+170*Math.min(1,(latest||0)/scale)} 42 42)`}><path d="m40 43 2-30 2 30z" fill="#f5b35a"/></g>
      <circle cx="42" cy="42" r="3" fill="#ced4c2"/>
    </svg><span>{label}</span><output>{latest?.toFixed(1) ?? '—'} <small>{unit}</small></output>
    <svg viewBox="0 0 120 32" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 8h120M0 16h120M0 24h120" stroke="#324b40" fill="none"/>
      <polyline points={points} stroke="#a8e5ae" strokeWidth="1.8" fill="none"/>
    </svg>
  </div>;
}

export default function TestBench({running,samples,load,setLoad,valid,toggle,plantState,fault,setFault,latched,reset,volume,setVolume,sound,setSound}) {
  const sample = samples.at(-1);
  return <section className="bay-console" aria-label="Test bench controls">
    <div className="bay-command">
      <div className="bench-status"><i className={running?'on':''}/>{plantState} · Local simulation</div>
      <button disabled={(!valid && !running)||fault==='Power cut'} onClick={toggle}>{running?'■  Stop test':'▶  Start test'}</button>
      <label className="plant-drive" style={{"--dial": (load * 2.7 - 135) + "deg"}}>Drive load <strong>{load}%</strong>
        <input aria-label="Drive load" type="range" min="0" max="100" value={load} onChange={e=>setLoad(Number(e.target.value))}/>
      </label>
      {!valid && <span>Check circuit validation on the factory floor.</span>}
    </div>
    <div className="plant-switches">
      <label>Fault injector<select value={fault} onChange={e=>setFault(e.target.value)}>
        <option value="">Normal operation</option>{['Pressure spike','Vibration fault','Clogged filter','Power cut'].map(f=><option key={f}>{f}</option>)}
      </select></label>
      {fault && <button onClick={()=>setFault('')}>{fault==='Clogged filter'?'Clear filter':fault==='Power cut'?'Restore power':'Clear fault'}</button>}
      <button aria-pressed={sound} onClick={()=>setSound(!sound)}>{sound?'Mute plant':'Enable sound'}</button>
      <input aria-label="Master volume" type="range" min="0" max="100" value={volume} onChange={e=>setVolume(Number(e.target.value))}/>
    </div>
    <div className="bay-instruments">{instruments.map(([channel,label,unit,scale]) =>
      <Instrument key={channel} {...{channel,label,unit,scale,samples}}/>)}</div>
    <div className={'bay-annunciator '+(latched?'tripped':'')}>
      <small>ALARM RELAY</small><strong role="status">{latched ? 'TRIPPED' : 'STANDBY'}</strong>
      <span>{latched || (sample ? 'Sample '+sample.tick : 'Awaiting first sample')}</span>
      <button disabled={!latched || Boolean(fault) || Boolean(running && sample?.alarm)} onClick={reset}>Reset relay</button>
    </div>
  </section>;
}
