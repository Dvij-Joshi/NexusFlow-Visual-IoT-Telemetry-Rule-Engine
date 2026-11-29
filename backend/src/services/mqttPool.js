const mqtt = require('mqtt');
const clients = new Map();
function matches(pattern, topic) {
  const levels=topic.split('/'), filters=pattern.split('/');
  for(const [i,part] of filters.entries()){
    if(part==='#') return true;
    if(i>=levels.length || (part!=='+' && part!==levels[i]))return false;
  }
  return levels.length===filters.length;
}
function acquire(url,factoryId) {
  const allowed=(process.env.MQTT_BROKER_URLS || 'mqtt://127.0.0.1:1883').split(',').map(x=>x.trim());
  if(!factoryId || !allowed.includes(url) || !/^mqtts?:\/\//.test(url) || new URL(url).username || new URL(url).password)
    throw Error('MQTT broker unavailable for this factory');
  let entry=clients.get(url);
  if(!entry){
    const client=mqtt.connect(url,{username:process.env.MQTT_USERNAME,password:process.env.MQTT_PASSWORD});
    entry={client,refs:0,topics:new Map()};clients.set(url,entry);
    client.on('error',err=>console.warn('[MQTT]',err.message));
  }
  entry.refs++;
  const prefix='factories/'+factoryId+'/';
  function topicName(topic,subscribe){
    if(typeof topic!=='string'||!topic||topic.includes('\0')||topic.split('/').some((p,i,parts)=>
      /[+#]/.test(p) && !(subscribe && (p==='+' || (p==='#' && i===parts.length-1))))) throw Error('Invalid MQTT topic');
    return prefix+topic;
  }
  const client=entry.client;
  return {
    subscribe(topic,qos,receive){
      const name=topicName(topic,true);
      const listeners=entry.topics.get(name)||new Map();
      const handler=(actual,bytes)=>{if(matches(name,actual))receive(actual.slice(prefix.length),bytes.toString());};
      const previous=Math.max(-1,...listeners.values());
      listeners.set(handler,qos);entry.topics.set(name,listeners);
      client.on('message',handler);
      if(qos>previous)client.subscribe(name,{qos});
      return ()=>{
        client.off('message',handler);listeners.delete(handler);
        if(!listeners.size){entry.topics.delete(name);client.unsubscribe(name);}
        else if(qos>Math.max(...listeners.values()))client.subscribe(name,{qos:Math.max(...listeners.values())});
      };
    },
    publish(topic,body,options){client.publish(topicName(topic,false),body,options);},
    state(fn){
      const online=()=>fn('connected'),offline=()=>fn('disconnected');
      client.on('connect',online);client.on('offline',offline);
      fn(client.connected?'connected':'connecting');
      return ()=>{client.off('connect',online);client.off('offline',offline);};
    },
    release(){if(--entry.refs===0){clients.delete(url);client.end(true);}},
  };
}
module.exports={acquire,matches};
