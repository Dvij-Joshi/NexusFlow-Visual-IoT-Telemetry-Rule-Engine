const define=require('../inputDefinition');
const presets={
  'MPU6050 vibration':['vibration','m/s²',0,20,'≈'],
  'Pressure tank':['pressure','kPa',100,200,'P'],
  'Ultrasonic level':['level','cm',0,200,'↕'],
  'MQ-2 gas':['gas','ppm',200,10000,'G'],
  'PIR motion':['motion','',0,1,'◉'],
  'Power meter':['power','W',0,2000,'ϟ'],
  'Conveyor counter':['count','items',0,9999,'#'],
};
function sensorPreset(type,label,preset,deviceId){
  const node=define(type,'sensor',label,'Generates readings from a sensor preset.',{
    preset:{default:preset,options:Object.keys(presets)},deviceId:{default:deviceId},intervalMs:{default:1000,min:20},
  },(_,c,ctx)=>{
    const [metric,unit,min,max,icon]=presets[c.preset] || presets[preset];
    return ctx.rx.timer(0,Math.max(20,c.intervalMs)).pipe(ctx.map(i=>{
      const value=metric==='motion'?Boolean(i%2):metric==='count'?i%(max+1):min+(1+Math.sin(i/8))*(max-min)/2;
      return {deviceId:c.deviceId,metric,value,unit,ts:Date.now(),meta:{preset:c.preset,icon}};
    }));
  });
  node.presets=presets;
  return node;
}
module.exports=sensorPreset('generic-sensor','Sensor station','MPU6050 vibration','SENSOR_01');
module.exports.sensorPreset=sensorPreset;
