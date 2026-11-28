import {useEffect,useRef} from 'react';
import {useViewport} from '@xyflow/react';

export function usePlantSound(running,load,alarm,volume,enabled,kinds){
  const audio=useRef(null);
  const {zoom}=useViewport();
  useEffect(()=>{
    if(!enabled||!running||!window.AudioContext)return;
    const ctx=new AudioContext(),master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);
    const voices=[['sine',44,.22],['triangle',150,.09],['sine',83,.14],['triangle',490,.09],['triangle',98,.04]].map(([type,freq,level])=>{
      const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type=type;osc.frequency.value=freq;gain.gain.value=level;
      osc.connect(gain).connect(master);osc.start();return {osc,gain};
    });
    audio.current={ctx,master,voices};ctx.resume().catch(()=>{});
    return()=>{audio.current=null;master.gain.setTargetAtTime(0,ctx.currentTime,.012);setTimeout(()=>ctx.close().catch(()=>{}),65);};
  },[running,enabled]);
  useEffect(()=>{
    const a=audio.current;if(!a)return;
    const t=a.ctx.currentTime,level=(n,v)=>a.voices[n].gain.gain.setTargetAtTime(v,t,.08);
    a.master.gain.setTargetAtTime(volume/100*Math.min(1,zoom+.2)*.38,t,.08);
    a.voices[1].osc.frequency.setTargetAtTime(105+load*3,t,.2);
    level(1,kinds.includes('sensor')?.1:0);level(2,kinds.some(k=>k==='movingAverage'||k==='transform')?.12:0);level(4,kinds.includes('threshold')?.04:0);
    level(3,alarm?.22:0);if(!alarm)return;
    let high=false;const id=setInterval(()=>{high=!high;a.voices[3].osc.frequency.setTargetAtTime(high?640:440,a.ctx.currentTime,.09);},370);
    return()=>clearInterval(id);
  },[running,load,alarm,volume,enabled,zoom,kinds]);
}
