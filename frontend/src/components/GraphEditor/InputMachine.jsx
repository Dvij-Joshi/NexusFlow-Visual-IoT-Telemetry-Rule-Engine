import React,{useEffect,useState} from 'react';
import {Handle,Position} from '@xyflow/react';
import registry from 'nexusflow-nodes';
import {socket} from '../../services/socket';
import {MachineArt} from './FactoryEquipment';

export default function InputMachine({id,type,data,isConnectable}) {
  const def=registry.resolveNode(type);
  const [reading,setReading]=useState('Idle');
  useEffect(()=>{
    const update=msg=>{
      if(msg.nodeId===id && msg.graphId===data.graphId)
        setReading(msg.state ?? [typeof msg.value==='object'?JSON.stringify(msg.value):msg.value,msg.unit].filter(v=>v!=null).join(' '));
    };
    socket.on('node-state',update);
    return ()=>socket.off('node-state',update);
  },[id,data.graphId]);
  return <div className="floor-machine plant-machine" style={{width:(data.displayWidth||288)*.78}}>
    <MachineArt type="sensor" active={reading!=='Idle'}/>
    <div className="plant-tag">{def.presets?.[data.preset]?.[4]} {def.label}<small>{data.label}</small></div>
    <output className="floor-output">{reading}</output>
    {[['target',def.inputs,Position.Left],['source',def.outputs,Position.Right]].map(([direction,ports,position])=>
      ports.map((port,i)=><Handle key={direction+port} id={port} type={direction} title={port} position={position}
        isConnectable={isConnectable} style={{top:((i+1)*100/(ports.length+1))+'%'}}/>))}
  </div>;
}
