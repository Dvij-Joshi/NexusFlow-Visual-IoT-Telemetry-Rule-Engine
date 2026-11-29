const define=require('../inputDefinition');
module.exports=define('heartbeat-detector','device-mgmt','Heartbeat relay','Detects a silent device and its return.',{
  timeoutMs:{default:30000,min:1},
},(stream,c,ctx)=>stream.pipe(
  ctx.rx.groupBy(p=>p.deviceId),
  ctx.rx.mergeMap(group=>group.pipe(ctx.rx.switchMap(()=>{
    const seen=Date.now();
    function update(value){
      const p={deviceId:group.key,metric:'device-status',value,ts:Date.now(),meta:{lastSeen:seen}};
      ctx.recordStatus(p);
      return p;
    }
    return ctx.rx.concat(ctx.rx.of(update('online')),ctx.rx.timer(Math.max(1,c.timeoutMs)).pipe(ctx.map(()=>update('offline'))));
  }),ctx.rx.distinctUntilChanged((a,b)=>a.value===b.value))),
  ctx.rx.tap(p=>ctx.broadcast('device-status',p)),
),{inputs:['in']});
