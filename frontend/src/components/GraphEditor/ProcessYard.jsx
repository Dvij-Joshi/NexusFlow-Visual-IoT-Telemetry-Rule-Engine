import React from 'react';
import {useViewport} from '@xyflow/react';
import yard from './process-yard.svg';

export default function ProcessYard({bounds}){
  const {x,y,zoom}=useViewport();
  return <div aria-hidden="true" className="process-yard" style={{
    backgroundImage:`url("${yard}")`,backgroundSize:`${(bounds[1][0]-bounds[0][0])*zoom}px ${(bounds[1][1]-bounds[0][1])*zoom}px`,
    backgroundPosition:`${x+bounds[0][0]*zoom}px ${y+bounds[0][1]*zoom}px`
  }}/>;
}
