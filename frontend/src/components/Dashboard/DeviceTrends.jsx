import React from 'react';
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

const knownFields = ['temperature','pressure','vibration','humidity'];
const clock = ts => new Date(ts).toLocaleTimeString();
const colors = ['#f1ca71','#78d8c4','#aaa3ff','#fb956b'];

// Charts show raw sensor units. Walk upstream to translate a deployed limit
// back into those units when the circuit contains a gearbox.
function rawLimit(node, graph, device) {
  let value = Number(node.data.value);
  const seen = new Set();
  let current = node;
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    if (current.type === 'sensor') {
      if (device && current.data.deviceId && current.data.deviceId !== device) return null;
      return Number.isFinite(value) ? value : null;
    }
    const incoming = graph.edges.filter(edge => edge.target === current.id);
    if (incoming.length !== 1) return null;
    current = graph.nodes.find(item => item.id === incoming[0].source);
    if (current?.type === 'gearbox') {
      const config = current.data;
      const conversions = {
        'c-to-f':[9/5,32], 'f-to-c':[5/9,-32*5/9],
        'bar-to-psi':[14.5037738,0], 'mps-to-kmh':[3.6,0]
      };
      const [scale,offset] = conversions[config.mode] || [config.scale ?? 1, config.offset ?? 0];
      value = (value-offset)/scale;
    }
  }
  return null;
}

export default function DeviceTrends({rows,device,graph,now}) {
  const metrics = new Map();
  for (const row of rows) {
    if (device && row.deviceId !== device) continue;
    const time = new Date(row.timestamp ?? row.ts).getTime();
    if (time < now-60000 || time > now) continue;
    const fields = row.metric ? [[row.metric,row.value]] : knownFields.map(field=>[field,row[field]]);
    for (const [field,value] of fields) {
      if (!Number.isFinite(value)) continue;
      if (!metrics.has(field)) metrics.set(field,new Map());
      const series = metrics.get(field);
      if (!series.has(row.deviceId)) series.set(row.deviceId,[]);
      series.get(row.deviceId).push({time,value});
    }
  }
  return <section className="monitor-instrument"><h3>Live readings · last 60 seconds</h3>
    {!metrics.size && <p>Waiting for a device reading in this window.</p>}
    {[...metrics].map(([metric,series])=><figure key={metric}><figcaption>{metric}</figcaption>
      <ResponsiveContainer width="100%" height={175}><LineChart margin={{top:18,right:28,bottom:5,left:0}}>
        <CartesianGrid stroke="#445850" strokeDasharray="3 3"/><XAxis type="number" dataKey="time" domain={[now-60000,now]} tickFormatter={clock}/>
        <YAxis domain={['auto','auto']}/><Tooltip labelFormatter={clock}/>
        {graph?.nodes.filter(n=>n.type==='threshold' && (n.data.field || 'temperature')===metric).map(node=>({node,limit:rawLimit(node,graph,device)})).filter(({limit})=>limit!==null).map(({node,limit})=>
          <ReferenceLine key={node.id} y={limit} stroke="#f7a36c" strokeDasharray="5 4" ifOverflow="extendDomain" label={node.data.label || 'Threshold'}/>)}
        {[...series].map(([id,data],i)=><Line key={id} name={id} data={data} dataKey="value" stroke={colors[i%colors.length]} dot={data.length===1} isAnimationActive={false}/>)}
      </LineChart></ResponsiveContainer></figure>)}</section>;
}
