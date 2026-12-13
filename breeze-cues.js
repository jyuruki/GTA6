// Only the passenger's destination bank has to be loaded. Keep the short
// stop code visible in the subtitle, with the digits spoken separately.
export function breezeBank(stop){
  return 'breeze-'+(stop.local?String(Math.floor((Number(stop.code.slice(1))-1)/12)).padStart(2,'0'):'transfer');
}
export function breezeCalls(stop){
  const name=stop.local?stop.name.slice(stop.code.length+3):stop.name;
  const welcome='Welcome aboard. This is the Breeze shuttle to '+name+'.';
  let arrive;
  if(stop.quay)arrive=name+'. Follow the boardwalk to the Island Line ferry.';
  else if(stop.trail)arrive=name+'. The trail starts on this side of the road.';
  else if(stop.local)arrive='Stop '+stop.code+'. '+name+'.';
  else if(stop.rail)arrive=name+'. Change here for Bayline rail.';
  else arrive=name+'. The local buses stop here.';
  return {welcome,arrive};
}
export function breezeCall({ride:r,clock}){
  const lines=breezeCalls(r.to);
  const start=r.start+.8,end=r.start+r.service.calls[1].arrive;
  if(clock>=start&&clock<r.leave-.31)return {text:lines.welcome,at:start};
  const at=Math.max(end-5.56,r.leave+.56);
  if(clock>=at&&clock<end+3.7)return {text:lines.arrive,at};
  return null;
}
