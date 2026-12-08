const define=require('../inputDefinition');
module.exports=define('mqtt-publisher','output','MQTT transmitter','Publishes each reading to a broker topic.',{
  brokerUrl:{default:'mqtt://127.0.0.1:1883'},topic:{default:'factory/output'},qos:{default:0,min:0,max:2},
  retain:{default:false},payloadTemplate:{default:'{{value}}'},
},(stream,c,ctx)=>ctx.rx.defer(()=>{
  const broker=ctx.mqtt(c.brokerUrl);
  const disconnect=broker.state(state=>ctx.broadcast('node-state',{state}));
  return stream.pipe(ctx.rx.tap(p=>{
    const body=c.payloadTemplate.replace(/{{(value|deviceId|ts)}}/g,(_,key)=>
      typeof p[key]==='object'?JSON.stringify(p[key]):String(p[key]));
    broker.publish(c.topic,body,{qos:c.qos,retain:c.retain});
  }),ctx.rx.finalize(()=>{disconnect();broker.release();}));
}),{inputs:['in'],outputs:[]});
