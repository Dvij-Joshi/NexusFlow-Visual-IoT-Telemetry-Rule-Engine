import React,{useEffect,useRef} from 'react';
import {Handle,Position} from '@xyflow/react';
import {equipment} from './FactoryEquipment';

const steel=['#22292b','#707d7e','#dee4db','#9ca6a1','#555e5b','#303836','#717b74'];
const paint=['#242f30','#455c5d','#83978d','#506961','#384b46','#263733'];
const brass=['#3c3525','#958064','#f2d99c','#978454','#55492f'];
function finish(c,x,y,w,h,colors){
  const g=c.createLinearGradient(x,y,x+w,y+h);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
}
function plate(c,x,y,w,h,colors=steel,r=3,vertical=false){
  c.fillStyle=finish(c,x,y,vertical?w:0,vertical?0:h,colors);
  c.beginPath();c.roundRect(x,y,w,h,r);c.fill();c.strokeStyle='#27302ec9';c.lineWidth=.8;c.stroke();
}
function disk(c,x,y,r,colors=steel){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=finish(c,x-r,y-r,r*1.3,r*2,colors);c.fill();
  c.strokeStyle='#222b29';c.lineWidth=1;c.stroke();
}
function bolt(c,x,y){disk(c,x,y,2.3);c.fillStyle='#454940';c.fillRect(x-1.2,y-.4,2.4,.8);}
function ring(c,x,y,r,n=12){for(let i=0;i<n;i++){const a=i*Math.PI*2/n;bolt(c,x+r*Math.cos(a),y+r*Math.sin(a));}}
function gauge(c,x,y,v){
  disk(c,x,y,14);disk(c,x,y,11.5,['#a39473','#eee4be','#c4c2a7']);
  c.save();c.translate(x,y);
  for(let i=0;i<11;i++){c.save();c.rotate(-2+i*.4);c.fillStyle=i>8?'#b83821':'#4a504b';c.fillRect(-.55,-10,1.1,2.5);c.restore();}
  c.rotate(-2+Math.min(1,Math.max(0,v/110))*4);c.fillStyle='#793323';c.fillRect(-.8,-9,1.6,11);c.restore();
  disk(c,x,y,1.7);c.fillStyle='#ffffff52';c.beginPath();c.ellipse(x-3,y-5,6,2,-.4,0,7);c.fill();
}
function turbine(c,t,v){
  plate(c,53,61,99,63,paint,20);
  for(let i=0;i<12;i++)plate(c,74+i*5,62,3,55,steel,1);
  plate(c,123,44,16,22);plate(c,120,41,22,6);plate(c,147,78,27,32);
  disk(c,61,93,37);ring(c,61,93,32);disk(c,61,93,27,['#141c1d','#35403d','#141a18']);
  c.save();c.translate(61,93);c.rotate(t);
  for(let i=0;i<12;i++){c.rotate(Math.PI/6);c.beginPath();c.moveTo(3,-4);c.quadraticCurveTo(17,-18,25,-8);c.quadraticCurveTo(14,-9,6,2);c.fillStyle=finish(c,0,-16,20,20,steel);c.fill();}
  c.restore();disk(c,61,93,7);gauge(c,151,68,v);
}
function drums(c,t,v){
  plate(c,37,86,138,17);plate(c,67,41,74,9); 
  for(const x of [54,112]){plate(c,x,46,37,77,steel,9,true);for(const y of [50,60,100,115])plate(c,x-3,y,43,5);
    plate(c,x+11,68,14,27,['#222e29','#395044','#1c2a24']);for(let i=0;i<5;i++){c.fillStyle=i<2+(Math.sin(t)+1)?'#a1caa2':'#647165';c.fillRect(x+14,72+4*i,8,2);}
    bolt(c,x+3,62);bolt(c,x+32,106);}
  gauge(c,98,76,v);
}
function valve(c,t,v){
  plate(c,25,94,151,26);disk(c,101,105,23,paint);plate(c,94,58,14,35,steel,2,true);
  for(const x of [36,151]){plate(c,x,88,10,39);bolt(c,x+5,93);bolt(c,x+5,121);}
  plate(c,83,81,36,6);c.save();c.translate(101,54);c.scale(1,.44);c.rotate(t);
  c.lineWidth=7;c.strokeStyle=finish(c,-30,-30,50,50,['#542a21','#de854d','#793b29']);c.beginPath();c.arc(0,0,30,0,7);c.stroke();
  for(let i=0;i<4;i++){c.rotate(Math.PI/2);c.fillStyle='#985631';c.fillRect(0,-2,28,4);}c.restore();gauge(c,101,104,v);
}
function beacon(c,t,v,lit){
  plate(c,64,78,72,46,paint);plate(c,76,72,47,7);
  plate(c,80,37,38,36,lit?['#763426','#f47b48','#fff1bf','#e0522d','#733322']:['#492d29','#a66452','#b57d62','#623b33'],10,true);
  for(let y=43;y<69;y+=4){c.fillStyle='#472a273d';c.fillRect(81,y,36,1);}
  if(lit){const x=99+Math.sin(t)*10;const g=c.createRadialGradient(x,53,0,x,53,43);g.addColorStop(0,'#ffcb75df');g.addColorStop(1,'#ff662200');c.fillStyle=g;c.fillRect(x-43,10,86,86);}
  for(let i=0;i<6;i++)plate(c,75,87+i*4,35,2,['#101b19','#68756c'],1);
  for(const x of [69,131]){bolt(c,x,83);bolt(c,x,118);}
}
const renderers={sensor:turbine,movingAverage:drums,transform:drums,threshold:valve,alert:beacon};
export default function PlantMachine({type,data,isConnectable}){
  const ref=useRef(null),read=useRef(data);read.current=data;
  useEffect(()=>{const canvas=ref.current,c=canvas.getContext('2d');let frame,angle=0,last=0,opening=0,previous=null;
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
    function draw(now){const d=read.current,active=d.testReading && d.testReading!=='Waiting for signal',v=parseFloat(d.testReading?.split(' · ')[1])||0;
      const dt=Math.min(.05,(now-last)/1000);last=now;if(active&&!motion.matches)angle+=dt*(type==='threshold'?1:4+v*.06);
      if((!active || motion.matches) && previous===d){frame=requestAnimationFrame(draw);return;}
      previous=d;
      opening+=( (d.plant?.state==='Tripped'?1:0)-opening)*Math.min(1,dt*5);
      c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,200,150);
      const shadow=c.createRadialGradient(103,131,4,103,131,83);shadow.addColorStop(0,'#101513b0');shadow.addColorStop(1,'#10151300');
      c.save();c.translate(0,97);c.scale(1,.28);c.fillStyle=shadow;c.fillRect(8,38,183,180);c.restore();
      for(const y of [118,132]){plate(c,20,y,160,7);for(const x of [31,166])bolt(c,x,y+3);}
      for(const x of [47,142])plate(c,x,114,11,18,paint);
      c.save();if(active&&type==='sensor'&&!motion.matches)c.translate(Math.sin(angle*7)*.45,0);
      renderers[type](c,type==='threshold'?opening*2.4:angle,v,active);c.restore();
      if(active && d.plant?.pressure>130 && (type==='sensor'||type==='movingAverage')){
        for(let i=0;i<7;i++){const age=(angle*.12+i/7)%1;
          const x=128+age*20+Math.sin(age*7+i)*4,y=42-age*39,r=2+age*9;
          const mist=c.createRadialGradient(x,y,0,x,y,r);mist.addColorStop(0,'rgba(219,230,225,'+(.42*(1-age))+')');mist.addColorStop(1,'transparent');
          c.fillStyle=mist;c.fillRect(x-r,y-r,r*2,r*2);}
      }
      frame=requestAnimationFrame(draw);}
    frame=requestAnimationFrame(draw);return()=>cancelAnimationFrame(frame);
  },[type]);
  return <div className="floor-machine plant-machine" style={{width:(data.displayWidth||288)*.78}}>
    {type!=='sensor'&&<Handle id="in" type="target" position={Position.Left} isConnectable={isConnectable}/>}
    <canvas ref={ref} width="400" height="300" aria-label={data.label}/>
    <div className="plant-tag">{equipment[type==='transform'?'movingAverage':type][0]}<small>{data.label}</small></div>
    {data.testReading&&<output className="floor-output">{data.testReading}</output>}
    {type!=='alert'&&<Handle id="out" type="source" position={Position.Right} isConnectable={isConnectable}/>}
  </div>;
}
