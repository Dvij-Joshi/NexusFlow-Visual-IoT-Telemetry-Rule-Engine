import React,{useState,useEffect,useRef,useCallback} from 'react';
import {Activity,Factory,Radio,ShieldCheck,X} from 'lucide-react';
import AccountProfile from './AccountProfile';
import FlowCanvas from './components/GraphEditor/FlowCanvas';
import DeviceBar from './components/Dashboard/DeviceBar';
import DeviceTrends from './components/Dashboard/DeviceTrends';
import SimulatorControls from './components/Dashboard/SimulatorControls';
import AlertsFeed from './components/Dashboard/AlertsFeed';
import LiveTelemetryChart from './components/Dashboard/LiveTelemetryChart';
import CheckSimulation from './components/Dashboard/CheckSimulation';
import {socket} from './services/socket';
import {getAlerts,getHealth,getRecentTelemetry,getWorkflowById} from './services/api';

function merge(rows,existing){
  const unique=new Map();
  for(const row of [...rows,...existing]) unique.set(String(row._id || [row.deviceId,row.timestamp ?? row.ts,row.metric].join('/')),row);
  return [...unique.values()].sort((a,b)=>new Date(a.timestamp ?? a.ts)-new Date(b.timestamp ?? b.ts)).filter(row=>new Date(row.timestamp ?? row.ts).getTime()>=Date.now()-60000).slice(-10000);
}

export default function App({account,onLogout,sessionError}){
  const [view,setView]=useState('floor');
  const monitor=view==='monitor';
  const [source,setSource]=useState('circuit');
  const [sensor,setSensor]=useState('');
  const [testFeed,setTestFeed]=useState({equipment:[],samples:[],running:false,latched:''});
  const sensors=testFeed.equipment.filter(n=>n.type==='sensor');
  const selected=sensors.some(n=>n.id===sensor)?sensor:'';
  const testRows=testFeed.samples.filter(row=>selected?row.sensorIds.includes(selected):row.sensorIds.length>0);
  const [device,setDevice]=useState(null);
  const [rows,setRows]=useState([]),[alerts,setAlerts]=useState([]);
  const [connected,setConnected]=useState(socket.connected),[db,setDb]=useState('Checking');
  const [toast,setToast]=useState(null),[feedError,setFeedError]=useState('');
  const [retry,setRetry]=useState(0);
  const timer=useRef(null),editor=useRef(null);
  const notify=useCallback((type,message)=>{
    clearTimeout(timer.current);setToast({type,message});
    timer.current=setTimeout(()=>setToast(null),type==='alert'?9000:4000);
  },[]);
  const health=useCallback(()=>getHealth().then(res=>setDb(res.data?.success===false?'Offline':'Connected')).catch(()=>setDb('Offline')),[]);
  useEffect(()=>{
    health();const poll=setInterval(health,15000);
    const online=()=>setConnected(true),offline=()=>setConnected(false);
    const reading=row=>setRows(prev=>merge([row],prev));
    const alarm=a=>{setAlerts(prev=>[a,...prev.filter(item=>item.alertId!==a.alertId)].slice(0,100));if (!a.acknowledgedAt) notify('alert',[a.deviceId,a.message].filter(Boolean).join(' · ')||'Device alarm');};
    socket.on('connect',online);socket.on('disconnect',offline);socket.on('telemetry',reading);socket.on('alert',alarm);
    return ()=>{clearInterval(poll);clearTimeout(timer.current);socket.off('connect',online);socket.off('disconnect',offline);socket.off('telemetry',reading);socket.off('alert',alarm);};
  },[health,notify]);
  useEffect(()=>{
    if(!monitor)return;
    let current=true;setFeedError('');
    Promise.allSettled([getRecentTelemetry(device,50),getAlerts({limit:50})]).then(([history,events])=>{
      if(!current)return;
      const saved=history.value?.data?.data, incidents=events.value?.data?.data;
      if(Array.isArray(saved))setRows(prev=>merge(saved,prev));
      if(Array.isArray(incidents))setAlerts(prev=>[...prev,...incidents.filter(a=>!prev.some(b=>a.alertId===b.alertId))].slice(0,100));
      if(!Array.isArray(saved)||!Array.isArray(incidents))setFeedError('Could not load all device history.');
    });return ()=>{current=false;};
  },[monitor,device,retry]);
  const [now,setNow]=useState(Date.now);
  const [graph,setGraph]=useState(null);
  const graphRequest=useRef(0);
  const deployed=useCallback(async id=>{
    health();
    const request=++graphRequest.current;
    setGraph(null);
    if (!id) return;
    try {
      const {data}=await getWorkflowById(id);
      if (request===graphRequest.current && data.data?.isActive) setGraph(data.data);
    } catch { /* A graph can be deleted while the studio is open. */ }
  },[health]);
  useEffect(()=>{
    if (!monitor) return;
    const tick=setInterval(()=>{setNow(Date.now());setRows(prev=>merge([],prev));},1000);
    return ()=>clearInterval(tick);
  },[monitor]);
  const updateAlert = row => setAlerts(prev=>[row,...prev.filter(a=>a.alertId!==row.alertId)].slice(0,100));
  const register=useCallback(value=>{editor.current=value;},[]);
  const enterTest=()=>{setView('monitor');if(editor.current?.isDirty)editor.current.handleSave(false);};
  return <div className="h-screen flex flex-col overflow-hidden bg-slate-950 text-slate-100">
    <header className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b border-slate-800">
      <a href="/" className="flex items-center gap-2 font-bold"><Radio size={19}/>NexusFlow</a>
      <nav className="flex gap-1 bg-slate-950 p-1">
        <button aria-pressed={view==='floor'} onClick={()=>setView('floor')} className="px-3 py-1 flex items-center gap-2"><Factory size={16}/>Factory floor</button>
        <button aria-pressed={view==='monitor'} onClick={enterTest} className="px-3 py-1 flex items-center gap-2"><Activity size={16}/>Test &amp; monitor</button>
        <button aria-pressed={view==='check'} onClick={()=>setView('check')} className="px-3 py-1 flex items-center gap-2"><ShieldCheck size={16}/>Check simulation</button>
      </nav><small className="font-mono">MongoDB {db} · WebSocket {connected?'live':'offline'}</small>
      <AccountProfile account={account} onLogout={onLogout} error={sessionError}/>
    </header>
    {sessionError && <p role="alert">{sessionError}</p>}
    {toast && <div className="plant-popup" role={toast.type==='alert'||toast.type==='error'?'alert':'status'}><div><strong>{toast.type==='alert'?'Alarm triggered':toast.type==='error'?'Connection notice':'Workflow update'}</strong><p>{toast.message}</p></div><button aria-label="Dismiss notification" onClick={()=>setToast(null)}><X size={16}/></button></div>}
    <main className={'flex flex-1 min-h-0 flex-col relative '+(monitor?'monitor-page':'overflow-hidden')}>
      {view==='check' ? <CheckSimulation onNotify={notify}/> : <>
      <FlowCanvas onTestFeed={setTestFeed} account={account} monitor={monitor} onNotify={notify} onActiveWorkflowsUpdated={deployed} onRegisterSaveHandler={register}/>
      {monitor && <section className="reading-room"><header><h2>Connected devices &amp; live readings</h2><span>{source==='circuit'?(testFeed.running?'Test running':testFeed.samples.length?'Test stopped':'Test ready'):(connected?'Live connection online':'Live connection offline')}</span>
        <p>Choose the circuit test or inspect telemetry from registered hardware.</p></header>
        <nav className="feed-source" aria-label="Reading source">{[['circuit','Circuit test'],['hardware','Connected hardware']].map(([id,label])=><button key={id} aria-pressed={source===id} onClick={()=>setSource(id)}>{label}</button>)}</nav>
        {source==='circuit' ? <div>
          <section className="test-equipment"><h3>Circuit equipment · {testFeed.equipment.length}</h3>
            {testFeed.equipment.length ? <ul>{testFeed.equipment.map(n=><li key={n.id}><strong>{n.label}</strong><small>{n.deviceId || ({movingAverage:'Rolling average',transform:'Transform',threshold:'Threshold',alert:'Alarm'})[n.type] || n.type}</small></li>)}</ul> : <p>Add a sensor on the factory floor to collect test readings.</p>}
            {sensors.length>1 && <label>Sensor <select value={selected} onChange={e=>setSensor(e.target.value)}><option value="">All circuit sensors</option>{sensors.map(n=><option key={n.id} value={n.id}>{n.label} · {n.deviceId}</option>)}</select></label>}
          </section>
          <LiveTelemetryChart telemetryData={testRows} simulated/>
          <section className="test-relay"><h3>Test alarm relay</h3><strong>{testFeed.latched?'Tripped':'Standby'}</strong><p>{testFeed.latched || 'No latched test alarm.'}</p></section>
        </div> : <>
        {feedError && <p className="feed-error">{feedError} <button onClick={()=>setRetry(v=>v+1)}>Retry</button></p>}
        <div><DeviceBar selectedDeviceId={device} onSelectDevice={setDevice} onNotify={notify}/>
        <DeviceTrends rows={rows} device={device} graph={graph} now={now}/>
        <SimulatorControls/>
        <AlertsFeed onUpdate={updateAlert} alerts={device?alerts.filter(a=>a.deviceId===device):alerts}/></div></>}
      </section>}
      </>}
    </main>
  </div>;
}
