// The pilot gives one short observation on each stretch of open water.
// Cues use unwrapped game minutes, the same as the stops and tide.
export const portsOfCall={
  pelican:{
    board:'Welcome aboard Daybreak. First stop, Lantern Key.',
    outward:'Keep a hand on the rail. We’ll turn east just past the beach.',
    passage:'The first keeper lit that tower with kitchen oil. Her brother brought it over in pickle jars.',
    approach:'Pelican Pier coming up. The ticket hall is across the boulevard.'
  },
  lantern:{
    board:'Daybreak for Palm Court Landing. The return fare is covered.',
    outward:'Last look at the light. Then we’ll swing back to the mainland.',
    passage:'When the wind blows in from the city, we can hear the morning game on the island.',
    approach:'Lantern Key. Follow the timber path to the light. Mind the gap.'
  },
  'palm-landing':{
    board:'Next stop, Pelican Pier. Stay aboard for Lantern Key.',
    outward:'We’re heading south along Ocean Beach. Short run today.',
    passage:'The green boat coming up on the right belongs to Captain Ward. He taught me this run.',
    approach:'Palm Court Landing. Take the boardwalk for Ocean Beach Boulevard.'
  }
};
export const otherCues={
  through:'This is a short stop. Keep your seat if you’re riding through.',
  gate:'Stand clear of the gate.',
  telescope:'You can see the whole bay from the lantern gallery.',
  late:'Last light over the water. Take a look back at the hotels.'
};
export function ferryCall(j){
  const v=j.unit,call=j.ride.service.calls[v.stopIndex],leaving=call.leave+v.start;
  const notes=portsOfCall[v.here.id],now=j.clock;
  const cue=(text,at)=>({text,at});
  if(v.waiting){
    if(v.here===j.ride.to)return null;
    if(v.age<5.3&&v.stopIndex!==j.ride.i)return cue(otherCues.through,leaving-16);
    if(v.remaining>=3.95&&v.age>=.5)return cue(notes.board,leaving-(v.stopIndex===j.ride.i?15.5:10.7));
    if(v.remaining<3.73&&v.remaining>.22)return cue(otherCues.gate,leaving-3.73);
    return null;
  }
  const elapsed=now-leaving,fraction=elapsed/v.leg.minutes;
  if(elapsed>=2.2&&elapsed<10.32)return cue(notes.outward,leaving+2.2);
  if(fraction>=.49&&elapsed<v.leg.minutes*.49+10.79)return cue(notes.passage,leaving+v.leg.minutes*.49);
  if(v.due-now<8.66)return cue(portsOfCall[v.next.id].approach,v.due-8.66);
  const sunset=((leaving%1440)+1440)%1440===1080;
  if(v.next.id==='lantern'&&fraction>=.75&&elapsed<v.leg.minutes*.75+8.2)
    return cue(sunset?otherCues.late:otherCues.telescope,leaving+v.leg.minutes*.75);
  return null;
}
