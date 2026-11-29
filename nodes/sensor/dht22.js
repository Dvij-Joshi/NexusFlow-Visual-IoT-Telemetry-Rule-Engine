const define = require('../inputDefinition');
module.exports = define('dht22','sensor','DHT22 probe','Measures temperature and humidity on separate ports.',{
  mode:{default:'simulated',options:['simulated','from-topic']}, deviceId:{default:'DHT_01'},intervalMs:{default:1000,min:20},
}, (stream,c,ctx)=>{
  const samples=c.mode==='from-topic'?stream:ctx.rx.timer(0,Math.max(20,c.intervalMs)).pipe(ctx.map(i=>({
    deviceId:c.deviceId,ts:Date.now(),value:{temperature:22+Math.sin(i/10),humidity:50+5*Math.cos(i/10)},
  })));
  return samples.pipe(ctx.rx.mergeMap(p=>['temperature','humidity'].flatMap(metric=>{
    const value=p.metric===metric?p.value:p.value?.[metric] ?? p[metric];
    return Number.isFinite(value)?[{deviceId:p.deviceId || c.deviceId,metric,value,unit:metric==='temperature'?'°C':'%',ts:p.ts ?? Date.now()}]:[];
  })));
},{inputs:['in'],outputs:['temperature','humidity']});
