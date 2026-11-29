const define = require('../inputDefinition');
module.exports = define('phone-sensor-bridge','sensor','Phone accelerometer','Streams vibration from a paired phone.',{
  deviceId:{default:'PHONE_01'},
}, (stream,c,ctx)=>stream.pipe(ctx.filter(p=>p.deviceId===c.deviceId && p.metric==='vibration')));
