const define = require('../inputDefinition');
module.exports = define('simulated-sensor','source','Signal generator','Generates a configurable sensor waveform.',{
  waveform:{default:'sine',options:['sine','random-walk','step','constant']},
  min:{default:0}, max:{default:100}, intervalMs:{default:1000,min:20},
  deviceId:{default:'SIM_01'}, metric:{default:'temperature'}, unit:{default:'°C'},
}, (_, c, ctx) => ctx.rx.defer(()=>{
  const middle=(c.min+c.max)/2, amplitude=(c.max-c.min)/2;
  let previous=middle;
  return ctx.rx.timer(0,Math.max(20,c.intervalMs)).pipe(ctx.map(i=>{
    let value=middle;
    if(c.waveform==='sine') value+=amplitude*Math.sin(i*Math.PI/10);
    if(c.waveform==='step') value=i%10<5?c.min:c.max;
    if(c.waveform==='random-walk') value=previous=Math.min(c.max,Math.max(c.min,previous+(Math.random()-.5)*amplitude));
    return {deviceId:c.deviceId,metric:c.metric,value:value+ctx.spike(c.deviceId),unit:c.unit,ts:Date.now()};
  }));
}));
