import React, {memo} from 'react';
import {Handle, Position, BaseEdge, getSmoothStepPath} from '@xyflow/react';

import registry from 'nexusflow-nodes';

export const equipment = Object.fromEntries(
  registry.definitions.map(node => [node.type, [node.label, node.description]])
);

function Gauge({x,y,reading}) {
  return <g transform={`translate(${x} ${y})`}>
    <circle r="15" fill="#64675b"/><circle r="12" fill="#f1e6c5"/>
    <path d="M-9 3a10 10 0 0 1 18 0" fill="none" strokeDasharray="1 3"/>
    <path d="M0 0l0 -9" stroke="#ad381e" strokeWidth="2.8" transform={`rotate(${Number.isFinite(reading) ? Math.max(-70,Math.min(70,reading-35)) : -55})`}/>
    <circle r="2" fill="#39382e"/>
  </g>;
}

export function MachineArt({type,active=false,reading}) {
  if(registry.resolveNode(type)?.component==='InputMachine') type='sensor';
  const metal='#c3bfaa', dark='#757869', light='#e3deca', orange='#dc803e';
  return <svg className={'machine-art '+(active?'energized':'')} viewBox="0 0 200 145" aria-hidden="true">
    <g stroke="#302f27" strokeWidth="2" strokeLinejoin="round">
      <ellipse cx="99" cy="129" rx="79" ry="9" fill="#26291f" opacity=".27" stroke="none"/>
      <path d="m19 112 23-12h116l24 12-16 14H35z" fill={dark}/>
      <path d="m19 112 16 9h131l16-9v9l-16 10H35l-16-9z" fill="#575a4d"/>
      {[34,151].map(x=><g key={x}><path d={`M${x} 123v10h12v-10`} fill={metal}/><circle cx={x+5} cy="116" r="2" fill={light}/></g>)}
      {type==='sensor' && <g>
        <path d="M37 109V72q0-26 27-27h54q28 0 28 29v35z" fill={metal}/>
        {[65,74,83,92,101].map(x=><path key={x} d={`M${x} 47q10 4 10 19v28`} fill="none" stroke={dark} strokeWidth="4"/>)}
        <circle cx="54" cy="84" r="31" fill={dark}/><circle cx="54" cy="84" r="25" fill="#484d42"/>
        <g className="impeller">{[0,60,120,180,240,300].map(a=><path key={a} d="M55 82q-1-15 9-18l3 9-10 11z" transform={`rotate(${a} 54 84)`} fill="#c9cebc"/>)}</g>
        <circle cx="54" cy="84" r="6" fill={orange}/>
        <path d="M114 49V27h19v22M109 25h29v7h-29z" fill={dark}/>
        <Gauge x={134} y={76} reading={reading}/>
      </g>}
      {(type==='movingAverage'||type==='transform') && <g>
        <path d="M39 79h124v24H39z" fill={dark}/>
        {[60,111].map(x=><g key={x}><path d={`M${x} 45q18-11 36 0v57q-18 13-36 0z`} fill={metal}/>
        <ellipse cx={x+18} cy="44" rx="18" ry="7" fill={light}/>
        <path d={`M${x} 53q18 9 36 0m-36 39q18 9 36 0`} fill="none"/>
        <rect x={x+12} y="60" width="12" height="27" rx="3" fill="#413f35"/>
        {[0,1,2,3].map(i=><path key={i} className="meter-bars" stroke="#e7a056" strokeWidth="3" d={`M${x+15} ${65+i*5}h6`}/>)}</g>)}
        <path d="M74 37V24h57v13" fill="none" strokeWidth="7"/><path d="M74 36V24h57v12" fill="none" stroke={metal} strokeWidth="3"/>
      </g>}
      {type==='threshold' && <g>
        <path d="M29 83h40l14-14h35l14 14h39v23h-44l-12 10H82l-14-10H29z" fill={metal}/>
        {[40,147].map(x=><rect key={x} x={x} y="79" width="10" height="31" fill={dark}/>)}
        <path d="M92 80V40h13v40M80 67h37v10H80z" fill={dark}/>
        <ellipse cx="99" cy="39" rx="30" ry="10" fill="none" stroke="#4c3124" strokeWidth="8"/><ellipse cx="99" cy="38" rx="30" ry="10" fill="none" stroke={orange} strokeWidth="4"/><path d="m70 38 58 1m-34-8 10 16" stroke={orange} strokeWidth="4"/>
        <Gauge x={100} y={95} reading={reading}/>
      </g>}
      {type==='alert' && <g>
        <path d="m61 72 14-10h55l10 10v39H61z" fill={metal}/>
        <rect x="74" y="80" width="40" height="21" rx="3" fill="#474b40"/>
        {[0,1,2,3,4].map(i=><path key={i} d={`M79 ${83+i*4}h29`} stroke={dark}/>)}
        <circle cx="126" cy="89" r="4" fill={orange}/>
        <path className="beacon" d="M82 59V39a18 18 0 0 1 36 0v20z" fill={active?'#ff5337':'#935746'}/>
        <path d="M78 58h44v8H78z" fill={dark}/><path d="M89 48V38q0-7 6-9" fill="none" stroke="#f5dac1" strokeWidth="4"/>
      </g>}
    </g>
  </svg>;
}

export const MachineNode=memo(function MachineNode({type,data,selected,isConnectable}){
  const kind=type==='transform'?'movingAverage':type;
  const reading=data.testReading;
  const active=Boolean(reading && reading!=='Waiting for signal');
  return <div className={'floor-machine '+(selected?'picked':'')} style={{width:(data.displayWidth || 288)*0.78}}>
    {kind!=='sensor' && <Handle id="in" type="target" position={Position.Left} isConnectable={isConnectable}/>}
    <MachineArt type={kind} active={active} reading={Number(reading?.split(' · ')[1])}/>
    <div className="equipment-plate">{equipment[kind][0]} <span>{data.label}</span></div>
    {reading && <output className={'floor-output '+(kind==='alert'&&active?'alarm-on':'')}>{reading}</output>}
    {kind!=='alert' && <Handle id="out" type="source" position={Position.Right} isConnectable={isConnectable}/>}
  </div>;
});

export function ConveyorEdge(props){
  const [path]=getSmoothStepPath({...props,borderRadius:20});
  return <g className={props.data?.moving?'belt moving':'belt'}>
    <BaseEdge path={path} interactionWidth={28} style={{stroke:props.selected?'#ffd878':'#34352c',strokeWidth:22}}/>
    <path d={path} fill="none" stroke="#aba797" strokeWidth="17"/>
    <path d={path} fill="none" stroke="#5c6154" strokeWidth="12"/>
    <path className="rollers" d={path} fill="none" stroke="#c5c0aa" strokeWidth="10" strokeDasharray="3 13"/>
  </g>;
}
