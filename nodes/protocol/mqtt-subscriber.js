const define=require('../inputDefinition');
module.exports=define('mqtt-subscriber','protocol','MQTT receiver','Reads matching broker topics.',{
  brokerUrl:{default:'mqtt://127.0.0.1:1883'},topic:{default:'factory/+/temp'},qos:{default:0,min:0,max:2},
  parseAs:{default:'number',options:['number','json','text']},valuePath:{default:''},
},(_,c,ctx)=>new ctx.rx.Observable(sub=>{
  const broker=ctx.mqtt(c.brokerUrl);
  const cleanup=new ctx.rx.Subscription();
  sub.add(()=>{try{cleanup.unsubscribe();}finally{broker.release();}});
  cleanup.add(broker.state(state=>ctx.broadcast('node-state',{state})));
  cleanup.add(broker.subscribe(c.topic,c.qos,(topic,text)=>{
    let packet,value;
    if(c.parseAs==='json'){
      try{packet=JSON.parse(text);}catch{return;}
      value=c.valuePath?c.valuePath.split('.').reduce((v,k)=>v!=null && Object.hasOwn(v,k)?v[k]:undefined,packet):packet?.value ?? packet;
    }else value=c.parseAs==='text'?text:text.trim()?Number(text):NaN;
    if(value==null || (typeof value==='number'&&!Number.isFinite(value)))return;
    const parts=topic.split('/');
    const idIndex=c.topic.split('/').indexOf('+');
    sub.next({deviceId:packet?.deviceId || parts[idIndex] || parts.at(-2) || parts[0],
      metric:packet?.metric || parts.at(-1),value,unit:packet?.unit,ts:Date.now()});
  }));
}));
