import {useCallback,useEffect,useRef} from 'react';
import {useViewport} from '@xyflow/react';

function makeEngine(){
  const ctx=new AudioContext();
  const master=ctx.createGain(), limiter=ctx.createDynamicsCompressor();
  master.gain.value=0;
  master.connect(limiter).connect(ctx.destination);
  const tone=(type,frequency)=>{
    const osc=ctx.createOscillator(), gain=ctx.createGain();
    osc.type=type;osc.frequency.value=frequency;gain.gain.value=0;
    osc.connect(gain).connect(master);osc.start();return {osc,gain};
  };
  const motor=tone('sine',48), rotor=tone('triangle',125), drum=tone('sine',74);
  const alarm=tone('sine',620), alarmHarmonic=tone('sine',1240);
  // Audio-clock modulation keeps the alarm cadence stable during UI and load changes.
  const cadence=ctx.createOscillator(), pulse=ctx.createGain();
  cadence.type='sine';cadence.frequency.value=1.6;pulse.gain.value=115;
  cadence.connect(pulse).connect(alarm.osc.frequency);cadence.start();
  const hiss=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), air=ctx.createGain();
  const buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
  const data=buffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
  hiss.buffer=buffer;hiss.loop=true;filter.type='bandpass';filter.Q.value=.65;air.gain.value=0;
  hiss.connect(filter).connect(air).connect(master);hiss.start();
  return {ctx,master,motor,rotor,drum,alarm,alarmHarmonic,filter,air};
}
export function usePlantSound(running,load,alarm,volume,enabled,kinds,fault){
  const engine=useRef(null);
  const {zoom}=useViewport();
  const unlock=useCallback(()=>{
    if(!window.AudioContext)return;
    if(!engine.current)engine.current=makeEngine();
    engine.current.ctx.resume().catch(()=>{});
  },[]);
  useEffect(()=>()=>{engine.current?.ctx.close().catch(()=>{});engine.current=null;},[]);
  useEffect(()=>{
    const e=engine.current;if(!e)return;
    const t=e.ctx.currentTime, power=load/100;
    const ramp=(param,value,lag=.18)=>param.setTargetAtTime(value,t,lag);
    const drive=running&&kinds.includes('sensor'), filtering=running&&kinds.some(k=>k==='movingAverage'||k==='transform');
    const sounding=enabled&&running;
    if(sounding) ramp(e.master.gain,.45*(volume/100)**1.5*Math.min(1,.55+zoom*.3),.025);
    else {e.master.gain.cancelScheduledValues(t);e.master.gain.setValueAtTime(0,t);}
    ramp(e.motor.osc.frequency,32+52*power,.55);ramp(e.rotor.osc.frequency,99+212*power,.55);
    ramp(e.motor.gain.gain,drive?.14+.13*power:0);ramp(e.rotor.gain.gain,drive?.035+.085*power:0);
    ramp(e.drum.osc.frequency,57+35*power);ramp(e.drum.gain.gain,filtering?.07+.07*power:0);
    ramp(e.filter.frequency,410+1350*power+(fault==='Pressure spike'?850:0));
    ramp(e.air.gain,running&&kinds.includes('threshold')?.035+.12*power+(fault==='Clogged filter'?.14:0):0);
    ramp(e.alarm.gain.gain,alarm?.23:0,.06);ramp(e.alarmHarmonic.gain.gain,alarm?.035:0,.06);
  },[running,load,alarm,volume,enabled,kinds,fault,zoom]);
  return unlock;
}
