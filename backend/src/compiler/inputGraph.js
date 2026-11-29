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
        {...fields,type,workflowId:base.workflowId,graphId:base.workflowId,nodeId:node.id,ts:Date.now()});
      let lastState;
      const setState = state => {
        const serialized = JSON.stringify(state);
        if (serialized === lastState) return;
        lastState = serialized;
        broadcast('node-state', state);
      };
      const ctx = {...base,rx,broadcast,setState,mqtt:url=>require('../services/mqttPool').acquire(url,base.factoryId),
        async readFeed(name, signal) {
          const feeds = JSON.parse(process.env.HTTP_SOURCE_FEEDS || '{}');
          if (!Object.hasOwn(feeds, name)) throw Error('Unknown feed');
          const url = new URL(feeds[name]);
          if (!['http:', 'https:'].includes(url.protocol)) throw Error('Invalid feed protocol');
          const response = await fetch(url, {signal, redirect:'error'});
          if (!response.ok) throw Error('Feed unavailable');
          return response.json();
        },
        recordStatus:p=>require('mongoose').connection.db?.collection('devices').updateOne(
          {factoryId:base.factoryId,deviceId:p.deviceId},
          {$set:{status:p.value,lastSeen:new Date(p.meta.lastSeen)}},{upsert:true}
        ).catch(err=>console.error('[Heartbeat]',err.message)) ?? Promise.resolve(),
        spike:device=>spikes.get(JSON.stringify([base.factoryId,device]))?.magnitude || 0};
      const parents = node.incoming.map(edge=>{
        const source = streams.get(edge.sourceId);
        const parent = resolveNode(parsed.nodeMap.get(edge.sourceId).type);
        const filtered = parent?.outputs.length>1 && edge.sourceHandle
          ? source.pipe(rx.filter(p=>p.metric===edge.sourceHandle)) : source;
        return {
          targetHandle: edge.targetHandle || 'in',
          stream$: filtered.pipe(rx.tap(()=>broadcast('edge-pulse',{edgeId:edge.id})))
        };
      });
      const input = parents.length ? rx.merge(...parents.map(p=>p.stream$)) : ingress;
      // Adapt metric readings only at a legacy machine boundary. Its existing
      // operators read the configured measurement field directly.
      const field=config.field || 'temperature';
      const adapt = stream$ => def?.component==='PlantMachine' ? stream$.pipe(rx.map(p=>
        p.metric===field && typeof p.value==='number' ? {...p,[field]:p.value} : p)) : stream$;
      let output = def?.compileMulti
        ? def.compileMulti(parents.map(p=>({...p,stream$:adapt(p.stream$)})),config,ctx)
        : def ? def.compile(adapt(input),config,ctx) : input;
      if (def?.type === 'sensor') {
        output = output.pipe(rx.map(row => ({
          ...row, metric: row.metric || row.additionalData?.metric || field,
          value: row.value ?? row[field] ?? row.additionalData?.value ?? row.additionalData?.[field],
          ts: new Date(row.ts ?? row.timestamp ?? Date.now()).getTime()
        })));
      }
      if (def?.type === 'movingAverage') {
        output = output.pipe(rx.map(row => ({ ...row, value: row[row._evaluatedField] ?? row.value })));
      }
      if (['sensor','threshold','movingAverage','alert'].includes(def?.type)) {
        output = output.pipe(rx.tap(row => setState({
          value: row[row._evaluatedField || config.field || row.metric] ?? row.value
        })));
      }
      lifetime.add(output.subscribe({
        next(p){
          if(def?.component==='InputMachine') broadcast('node-state',{value:p.value,unit:p.unit});
          streams.get(node.id).next(['sensor','movingAverage','threshold','alert'].includes(def?.type) && p.metric===field && typeof p[field]==='number'
            ? {...p,value:p[field]} : p);
        },
        error(err){broadcast('node-state',{state:'error'});console.error('[Input graph]',node.id,err.message);}
      }));
    }
    return lifetime;
  } catch(err) { lifetime.unsubscribe();throw err; }
}
module.exports={compileInputs,anomaly};
