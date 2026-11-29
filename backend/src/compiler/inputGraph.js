const rx = require('rxjs');
const { resolveNode } = require('../../../nodes');
const { getIO } = require('../sockets/socketServer');
const spikes = new Map();
function anomaly(factory, device, magnitude, duration) {
  const key = JSON.stringify([factory,device]);
  clearTimeout(spikes.get(key)?.timer);
  spikes.set(key,{magnitude,timer:setTimeout(()=>spikes.delete(key),duration).unref()});
}

function compileInputs(parsed, ingress, base) {
  const lifetime = new rx.Subscription();
  const streams = new Map(parsed.nodes.map(n=>[n.id,new rx.Subject()]));
  try {
    for (const node of [...parsed.nodes].reverse()) {
      const def = resolveNode(node.type);
      const config = {...def?.defaults,...node.data};
      const broadcast = (type, fields) => getIO()?.to('factory:'+base.factoryId).emit(type,
        {...fields,type,graphId:base.workflowId,nodeId:node.id});
      const ctx = {...base,rx,broadcast,mqtt:url=>require('../services/mqttPool').acquire(url,base.factoryId),
        async readFeed(name, signal) {
          const feeds = JSON.parse(process.env.HTTP_SOURCE_FEEDS || '{}');
          if (!Object.hasOwn(feeds, name)) throw Error('Unknown feed');
          const url = new URL(feeds[name]);
          if (!['http:', 'https:'].includes(url.protocol)) throw Error('Invalid feed protocol');
          const response = await fetch(url, {signal, redirect:'error'});
          if (!response.ok) throw Error('Feed unavailable');
          return response.json();
        },
        recordStatus:p=>require('mongoose').connection.db.collection('devices').updateOne(
          {factoryId:base.factoryId,deviceId:p.deviceId},
          {$set:{status:p.value,lastSeen:new Date(p.meta.lastSeen)}},{upsert:true}
        ).catch(err=>console.error('[Heartbeat]',err.message)),
        spike:device=>spikes.get(JSON.stringify([base.factoryId,device]))?.magnitude || 0};
      const parents = node.incoming.map(edge=>{
        const source = streams.get(edge.sourceId);
        const parent = resolveNode(parsed.nodeMap.get(edge.sourceId).type);
        return parent?.outputs.length>1 && edge.sourceHandle
          ? source.pipe(rx.filter(p=>p.metric===edge.sourceHandle)) : source;
      });
      const input = parents.length ? rx.merge(...parents) : ingress;
      // Adapt metric readings only at a legacy machine boundary. Its existing
      // operators read the configured measurement field directly.
      const field=config.field || 'temperature';
      const source=def?.component==='PlantMachine' ? input.pipe(rx.map(p=>
        p.metric===field && typeof p.value==='number' ? {...p,[field]:p.value} : p)) : input;
      const output = def ? def.compile(source,config,ctx) : source;
      lifetime.add(output.subscribe({
        next(p){
          if(def?.component==='InputMachine') broadcast('node-state',{value:p.value,unit:p.unit});
          streams.get(node.id).next(def?.component==='PlantMachine' && p.metric===field && typeof p[field]==='number'
            ? {...p,value:p[field]} : p);
        },
        error(err){broadcast('node-state',{state:'error'});console.error('[Input graph]',node.id,err.message);}
      }));
    }
    return lifetime;
  } catch(err) { lifetime.unsubscribe();throw err; }
}
module.exports={compileInputs,anomaly};
