import React,{useEffect,useRef,useState} from 'react';
import {Handle,Position} from '@xyflow/react';
import {equipment, MachineArt} from './FactoryEquipment';
import registry from 'nexusflow-nodes';

const steel=['#22292b','#707d7e','#dee4db','#9ca6a1','#555e5b','#303836','#717b74'];
const paint=['#242f30','#455c5d','#83978d','#506961','#384b46','#263733'];
const brass=['#3c3525','#958064','#f2d99c','#978454','#55492f'];
function finish(c,x,y,w,h,colors){
  const g=c.createLinearGradient(x,y,x+w,y+h);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
}
function plate(c,x,y,w,h,colors=steel,r=3,vertical=false){
  c.fillStyle=finish(c,x,y,vertical?w:0,vertical?0:h,colors);
  c.beginPath();c.roundRect(x,y,w,h,r);c.fill();c.strokeStyle='#27302ec9';c.lineWidth=.8;c.stroke();
}
function disk(c,x,y,r,colors=steel){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=finish(c,x-r,y-r,r*1.3,r*2,colors);c.fill();
  c.strokeStyle='#222b29';c.lineWidth=1;c.stroke();
}
function bolt(c,x,y){disk(c,x,y,2.3);c.fillStyle='#454940';c.fillRect(x-1.2,y-.4,2.4,.8);}
function ring(c,x,y,r,n=12){for(let i=0;i<n;i++){const a=i*Math.PI*2/n;bolt(c,x+r*Math.cos(a),y+r*Math.sin(a));}}
function gauge(c,x,y,v){
  disk(c,x,y,14);disk(c,x,y,11.5,['#a39473','#eee4be','#c4c2a7']);
  c.save();c.translate(x,y);
  for(let i=0;i<11;i++){c.save();c.rotate(-2+i*.4);c.fillStyle=i>8?'#b83821':'#4a504b';c.fillRect(-.55,-10,1.1,2.5);c.restore();}
  c.rotate(-2+Math.min(1,Math.max(0,v/110))*4);c.fillStyle='#793323';c.fillRect(-.8,-9,1.6,11);c.restore();
  disk(c,x,y,1.7);c.fillStyle='#ffffff52';c.beginPath();c.ellipse(x-3,y-5,6,2,-.4,0,7);c.fill();
}
// Overhead sprites share a concrete plinth, hard southeast shadows and inked edges.
function turbine(c,t,v){
  plate(c,29,39,131,79,paint,12);plate(c,111,47,52,63,steel,6);
  for(let x=116;x<159;x+=6)plate(c,x,51,3,56,paint,1);
  disk(c,76,78,42,['#293337','#d29556','#d9a36a','#755b43']);ring(c,76,78,37);
  disk(c,76,78,31,['#202b29','#4a514c','#152323']);
  c.save();c.translate(76,78);c.rotate(t);
  for(let i=0;i<9;i++){c.rotate(Math.PI*2/9);c.beginPath();c.moveTo(5,-3);c.quadraticCurveTo(20,-22,28,-11);c.lineTo(26,-5);c.quadraticCurveTo(14,-7,6,5);c.fillStyle=finish(c,4,-16,22,19,steel);c.fill();c.stroke();}
  c.restore();disk(c,76,78,9,brass);gauge(c,148,45,v);
}
function drums(c,t,v){
  plate(c,29,40,143,75,paint,6);
  for(const x of [64,135]){
    disk(c,x+3,81,31,['#313d3a','#394944']);disk(c,x,77,30,steel);ring(c,x,77,26,8);
    disk(c,x,77,21,['#697d77','#adb8a6','#728779']);disk(c,x,77,7,brass);
    c.save();c.translate(x,77);c.rotate(t*.14);c.fillStyle='#46574e';c.fillRect(-16,-2,32,4);c.restore();
  }gauge(c,100,108,v);
}
function valve(c,t,v){
  plate(c,10,67,180,24,steel);for(const x of [27,157])plate(c,x,58,12,43,brass);
  disk(c,100,78,34,paint);ring(c,100,78,28,8);
  c.save();c.translate(100,76);c.rotate(t);
  for(let i=0;i<5;i++){c.rotate(Math.PI*2/5);plate(c,-2,-28,5,28,['#663f30','#db8955'],1);}
  c.lineWidth=7;c.strokeStyle='#423c31';c.beginPath();c.arc(0,1,28,0,Math.PI*2);c.stroke();
  c.lineWidth=5;c.strokeStyle='#df864f';c.beginPath();c.arc(0,-1,28,0,Math.PI*2);c.stroke();
  c.restore();disk(c,100,76,6,brass);gauge(c,145,48,v);
}
function beacon(c,t,v,lit){
  plate(c,39,43,123,73,paint,5);
  for(let y=53;y<106;y+=6)plate(c,48,y,34,3,steel,1);
  disk(c,120,79,29,steel);ring(c,120,79,25,8);
  disk(c,120,79,21,lit?['#8e3523','#ff9b48','#fb5331']:['#4b2524','#aa5c46','#6b3730']);
  c.save();c.translate(120,79);c.rotate(t);c.fillStyle=lit?'#ffdd98':'#cb967a';c.fillRect(-14,-3,28,6);
  if(lit){const g=c.createRadialGradient(0,0,3,0,0,54);g.addColorStop(0,'#ffb55cd4');g.addColorStop(1,'#ff582300');c.fillStyle=g;c.beginPath();c.moveTo(0,0);c.arc(0,0,54,-.5,.5);c.fill();}
  c.restore();
}
const renderers={sensor:turbine,movingAverage:drums,transform:drums,threshold:valve,alert:beacon};
function LegacyMachine({type,data,isConnectable}){
  const ref=useRef(null),read=useRef(data);read.current=data;
  useEffect(()=>{const canvas=ref.current,c=canvas.getContext('2d');let frame,angle=0,last=0,opening=0,previous=null;
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
    function draw(now){const d=read.current,active=d.testReading && d.testReading!=='Waiting for signal',v=parseFloat(d.testReading?.split(' · ')[1])||0;
      const dt=Math.min(.05,(now-last)/1000);last=now;if(active&&!motion.matches)angle+=dt*(type==='threshold'?1:3+(d.plant?.load??40)*.12);
      if((!active || motion.matches) && previous===d){frame=requestAnimationFrame(draw);return;}
      previous=d;
      opening+=( (d.plant?.state==='Tripped'?1:0)-opening)*Math.min(1,dt*5);
      c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,200,150);
      c.fillStyle='#1e29265e';c.fillRect(19,37,169,102);
      plate(c,11,27,169,102,['#b4b5a4','#929b8e','#7b877d'],3);
      plate(c,17,33,157,89,['#56695e','#63786b','#405348'],2);
      for(const x of [22,168])for(const y of [38,117])bolt(c,x,y);
      for(const x of [0,175])plate(c,x,71,25,12,steel,1);
      c.save();if(active&&type==='sensor'&&!motion.matches)c.translate(Math.sin(angle*7)*.45,0);
      renderers[type](c,type==='threshold'?opening*2.4:angle,v,active);c.restore();
      if(active && d.plant?.pressure>130 && (type==='sensor'||type==='movingAverage')){
        for(let i=0;i<7;i++){const age=(angle*.12+i/7)%1;
          const x=128+age*20+Math.sin(age*7+i)*4,y=42-age*39,r=2+age*9;
          const mist=c.createRadialGradient(x,y,0,x,y,r);mist.addColorStop(0,'rgba(219,230,225,'+(.42*(1-age))+')');mist.addColorStop(1,'transparent');
          c.fillStyle=mist;c.fillRect(x-r,y-r,r*2,r*2);}
      }
      frame=requestAnimationFrame(draw);}
    frame=requestAnimationFrame(draw);return()=>cancelAnimationFrame(frame);
  },[type]);
  return <div className="floor-machine plant-machine" style={{width:(data.displayWidth||288)*.78}}>
    {type!=='sensor'&&<Handle id="in" type="target" position={Position.Left} isConnectable={isConnectable}/>}
    <canvas ref={ref} width="400" height="300" aria-label={data.label}/>
    <div className="plant-tag">{equipment[type==='transform'?'movingAverage':type][0]}<small>{data.label}</small></div>
    {data.testReading&&<output className="floor-output">{data.testReading}</output>}
    {type!=='alert'&&<Handle id="out" type="source" position={Position.Right} isConnectable={isConnectable}/>}
  </div>;
}

function Cooldown({until}) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    setNow(Date.now());
    if (!until || until <= Date.now()) return;
    const timer = setInterval(() => {
      const time = Date.now();
      setNow(time);
      if (time >= until) clearInterval(timer);
    }, 200);
    return () => clearInterval(timer);
  }, [until]);
  return until > now ? `Cooldown · ${((until - now) / 1000).toFixed(1)} s` : 'Ready';
}

function MachineOutput({type, state}) {
  if (!state) return 'Waiting for live signal';
  if (state.error) return state.error;
  if (type === 'relay') return state.on ? 'Relay ON' : 'Relay OFF';
  if (type === 'and-or-gate') return state.value ? 'Gate open' : 'Gate closed';
  if (type === 'relief-valve' && state.cooldownUntil) return <Cooldown until={state.cooldownUntil} />;
  if (type === 'notification-dispatcher') return ({ sent: 'Message sent', failed: 'Dispatch failed', unavailable: 'Provider unavailable', 'rate-limited': 'Rate limited', cancelled: 'Dispatch cancelled' })[state.status] || state.status;
  const value = typeof state.value === 'number'
    ? Number(state.value.toFixed(2)).toLocaleString()
    : state.value == null ? '—' : String(state.value);
  const reading = [value, state.unit, state.zone].filter(Boolean).join(' ');
  return type === 'payload-parser' ? `${reading} · ${state.dropped} dropped` : reading;
}

export default function PlantMachine(props) {
  const {type, data, isConnectable, selected} = props;
  if (Object.hasOwn(renderers, type)) return <LegacyMachine {...props} />;
  const definition = registry.resolveNode(type);
  const state = data.liveState;
  return (
    <div className={`floor-machine plant-machine ${selected ? 'picked' : ''}`}
      style={{width: (data.displayWidth || 288) * .78}}>
      {definition.inputs.map((port, index) => {
        const label = definition.inputs.length > 1 ? `Input ${index + 1}` : 'Input';
        const top = definition.inputs.length > 1 ? `${29 + index * 10}%` : undefined;
        return (
          <React.Fragment key={port}>
            <Handle id={port} type="target" position={Position.Left} isConnectable={isConnectable}
              style={{top}} title={label} aria-label={label} />
            {top && <span className="factory-port-number" style={{top}} aria-hidden="true">{index + 1}</span>}
          </React.Fragment>
        );
      })}
      <MachineArt type={type} config={data} state={state} reading={state?.value} active={state?.status === 'sent'} />
      <div className="plant-tag">{definition.label}{data.label !== definition.label && <small>{data.label}</small>}</div>
      <output className="floor-output" aria-live="off"><MachineOutput type={type} state={state} /></output>
      {definition.outputs.map(port => (
        <Handle key={port} id={port} type="source" position={Position.Right} isConnectable={isConnectable}
          title="Output" aria-label="Output" />
      ))}
    </div>
  );
}
