import React from 'react';
import {useViewport} from '@xyflow/react';
import yard from './process-yard.svg';

export default function ProcessYard(){
  const {x,y,zoom}=useViewport();
  return <div aria-hidden="true" className="process-yard" style={{
    backgroundImage:`url("${yard}")`,backgroundSize:`${1600*zoom}px ${840*zoom}px`,
    backgroundPosition:`${x-210*zoom}px ${y-220*zoom}px`
  }}/>;
}
