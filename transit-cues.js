import {breezeCall} from './breeze-cues.js';
import {ferryCall} from './island-cues.js';

// Display and announce the same information, including transfers after
// midnight. Windows are measured in the service's unwrapped minutes.
export const routeNames={R:'Bayline',1:'Ocean Drive',2:'Cross Bay',3:'Island Local',4:'Market Express'};
export const boundFor=(line,place)=>routeNames[line]+' service to '+place+'.';
export const nextStop=place=>place==='Vice Beach'?'The next stop is Vice Beach.':'Next stop, '+place+'.';
export const changeFor=line=>'Change here for '+(line==='R'?'Bayline rail.':'the '+routeNames[line]+' bus.');
export const finalStop=place=>place+'. This is your stop.';

export function announcement(j){
  if(!j)return null;
  if(j.unit.shuttle)return breezeCall(j);
  if(j.unit.kind==='ferry')return ferryCall(j);
  const {unit:v,ride:r,route,clock}=j,call=r.service.calls[v.stopIndex];
  const leaving=v.start+call.leave;
  if(v.waiting&&v.stopIndex===r.i&&clock<leaving-.42){
    return {text:boundFor(r.service.line,r.service.headsign),at:leaving-6};
  }
  if(v.waiting||!v.next)return null;
  if(v.next.id===r.to.id&&v.due-clock<7.25){
    const next=route.rides[route.rides.indexOf(r)+1];
    return {text:next?changeFor(next.service.line):finalStop(v.next.name),at:v.due-7.25};
  }
  if(clock>=leaving+1.73&&clock<leaving+6.85){
    return {text:nextStop(v.next.name),at:leaving+1.73};
  }
  return null;
}
