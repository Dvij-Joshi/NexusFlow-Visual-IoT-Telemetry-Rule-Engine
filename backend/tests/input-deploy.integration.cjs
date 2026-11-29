const { test }=require('node:test');
const assert=require('node:assert/strict');
const net=require('node:net');
const { once }=require('node:events');
const { spawn }=require('node:child_process');
const { randomUUID }=require('node:crypto');
const { MongoClient }=require('mongodb');
const { io }=require('../../frontend/node_modules/socket.io-client');
const mqtt=require('mqtt');
const {definitions}=require('../../nodes');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<200;i++){const result=await fn();if(result)return result;await wait(30);}throw Error('Timed out: '+fn);}

test('deploy, ingest, route both handles, publish, detect silence and redeploy',async()=>{
  const broker=await (await import('aedes')).Aedes.createBroker();
  const tcp=net.createServer(broker.handle).listen(0,'127.0.0.1');await once(tcp,'listening');
  const brokerUrl='mqtt://127.0.0.1:'+tcp.address().port;
  const feed=require('node:http').createServer((_,res)=>res.end('{"value":17}')).listen(0,'127.0.0.1');
  await once(feed,'listening');
  const uri='mongodb://127.0.0.1:'+(process.env.INPUT_TEST_MONGO_PORT || 27017),dbName='input_test_'+randomUUID().replaceAll('-','');
  const dbClient=await MongoClient.connect(uri),db=dbClient.db(dbName);
  const backend=spawn(process.execPath,[require.resolve('../src/server')],{env:{...process.env,
    PORT:'0',MONGODB_URI:uri+'/'+dbName,MONGODB_LOCAL_URI:uri+'/'+dbName,MQTT_BROKER_URLS:brokerUrl,
    HTTP_SOURCE_FEEDS:JSON.stringify({default:'http://127.0.0.1:'+feed.address().port})},stdio:['ignore','pipe','inherit']});
  let socket,external;
  try {
    let log='';backend.stdout.on('data',chunk=>log+=chunk);
    const port=await until(()=>log.match(/Server running on http:\/\/localhost:(\d+)/)?.[1]);
    const base='http://127.0.0.1:'+port;
    const headers={'Content-Type':'application/json',Origin:'http://localhost:5173','X-Nexus-Request':'1'};
    async function api(path,body,method='POST'){
      const res=await fetch(base+'/api/'+path,{method,headers,body:JSON.stringify(body)});
      assert.ok(res.ok,path+' '+res.status);return res;
    }
    const reg=await api('auth/register',{email:'input@example.test',password:randomUUID()});
    headers.Cookie=reg.headers.get('set-cookie').split(';')[0];
    socket=io(base,{autoConnect:false,transports:['websocket'],extraHeaders:headers});
    const connected=once(socket,'connect');socket.connect();await connected;
    const events=[];socket.on('node-state',e=>events.push(e));
    const node=(type,data={})=>({id:type,type,data:{...definitions.find(d=>d.type===type).defaults,...data}});
    const nodes=[node('simulated-sensor',{waveform:'constant',intervalMs:50}),node('phone-sensor-bridge'),
      node('heartbeat-detector',{timeoutMs:150}),node('dht22',{mode:'from-topic'}),
      node('mqtt-subscriber',{brokerUrl,parseAs:'json'}),node('mqtt-publisher',{brokerUrl})];
    const edge=(source,target,sourceHandle='out')=>({source,target,id:source+target,sourceHandle,targetHandle:'in'});
    const wf={name:'Input deployment',nodes,edges:[edge('phone-sensor-bridge','heartbeat-detector'),
      edge('mqtt-subscriber','dht22'),edge('dht22','mqtt-publisher','humidity')]};
    const presets=['generic-sensor','mock-modbus','mock-opc-ua','esp32-gateway','raspberry-pi-gateway'];
    nodes.push(node('http-source',{intervalMs:250}),...presets.map(type=>node(type,{intervalMs:50})));
    const {data:graph}=await (await api('workflows',wf)).json();
    const prefix='factories/'+graph.factoryId+'/';
    external=await mqtt.connectAsync(brokerUrl);await external.subscribeAsync(prefix+'factory/output');
    const outputs=[];external.on('message',(topic,b)=>outputs.push(b.toString()));
    await until(()=>events.some(e=>e.nodeId==='simulated-sensor' && e.value===50));
    await until(()=>events.some(e=>e.nodeId==='http-source' && e.value===17));
    await until(()=>presets.every(id=>events.some(e=>e.nodeId===id)));
    await api('sim/SIM_01/anomaly',{magnitude:12,durationMs:500});await until(()=>events.some(e=>e.value===62));
    await until(()=>events.some(e=>e.nodeId==='mqtt-subscriber'&&e.state==='connected'));
    await external.publishAsync(prefix+'factory/pump/temp','{"temperature":24,"humidity":68}',{qos:1});
    await until(()=>outputs.includes('68'));assert.ok(!outputs.includes('24'));
    const reading={deviceId:'PHONE_01',metric:'vibration',value:7};
    assert.ok((await socket.timeout(2000).emitWithAck('ingest',reading)).ok);
    await until(()=>events.some(e=>e.nodeId==='heartbeat-detector'&&e.value==='offline'));
    await api('ingest',reading);
    await until(()=>db.collection('devices').findOne({factoryId:graph.factoryId,status:'online'}));
    assert.equal(await db.collection('telemetry').countDocuments({factoryId:graph.factoryId}),2);
    await api('workflows/'+graph._id,{...wf,isActive:false},'PUT');
    await wait(200);const before=events.length;await wait(200);assert.equal(events.length,before);
    assert.equal((await fetch(base+'/phone')).status,200);
  }finally{
    socket?.close();if(external)await external.endAsync(true);backend.kill();
    feed.close();await db.dropDatabase();await dbClient.close();await new Promise(r=>broker.close(r));tcp.close();
  }
});
