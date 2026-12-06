// Both traffic and the player's driver measure clearance from the front bumper
// to the same stripe that the renderer uses for the junction.
import {signalState} from './road-signals.js';

export function stopForSignal(car,arm,clock,memory,distanceToLine,wetness=0){
  if(!arm)return Infinity;
  const line=distanceToLine??((arm.x-car.x)*arm.dx+(arm.z-car.z)*arm.dz);
  const state=signalState(clock,arm.offset,arm.group);
  if(state==='green'){
    if(memory.committed===arm)memory.committed=null;
    return Infinity;
  }
  if(line<1||line>Math.max(95,car.speed*car.speed/(7*(1-.37*wetness))+18)||memory.committed===arm)return Infinity;
  const gap=line-(car.style==='van'?2.8:2.5)-.65;
  const grip=1-.37*wetness;
  if(state==='yellow'&&gap<Math.abs(car.speed)*.35+car.speed*car.speed/(13*grip)){
    memory.committed=arm;return Infinity;
  }
  // The last metre tapers to walking pace, so a stopped driver holds the line.
  return Math.max(0,Math.min(Math.sqrt(7*grip*Math.max(0,gap)),gap*1.45));
}
