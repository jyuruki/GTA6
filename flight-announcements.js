import {residentStyle} from './resident-style.js';
import {speechKey} from './neighborhood-script.js';
import {airLines} from './flight-lines.js';
import recordings from './flight-takes.js';

const labels={
  station:'Airport PA',cabin:'Cabin crew',pilot:'Flight deck',ticket:'Check-in',
  luggage:'Bag drop',claim:'Baggage service',gate:'Passenger service',
  boarding:'Gate agent',agent:'Gate agent'
};
function line(at,role,key,speaker=null){
  const bank=recordings['coast-air-'+role],text=airLines[role][key];
  const take=bank.takes[speechKey(text)];
  // Reserve the first third of a second for the two-note public address chime.
  const lead=speaker?0:.34;
  return {at,role,key,speaker,clip:bank.clip,take,text,lead,
    caption:labels[role]+' · '+text,end:at+lead+take[1]+.62};
}

// Elapsed flight seconds, independent of camera and in-game time of day.
// The two runways have different takeoff rolls. The northbound crossing
// passes Abismo Key first and the tidal marsh second.
const south=[
  line(1.2,'cabin','welcome'),line(28,'pilot','climbing'),line(81,'pilot','marsh'),
  line(101,'cabin','water'),line(116,'pilot','islands'),line(148,'pilot','down'),
  line(172,'cabin','seat'),line(188.7,'cabin','island')
];
const north=[
  line(1.2,'cabin','home'),line(18,'pilot','inland'),line(68,'pilot','key'),
  line(93,'cabin','water'),line(107,'pilot','mainland'),line(139,'pilot','city'),
  line(162.4,'cabin','seat'),line(180,'cabin','arrival')
];
function service(node,{step,bag},agent){
  const a=node.action,first=step==='new',due=step==='ticket'||step==='baggage';
  if(a==='airport-checkin'&&node.zone!=='Self check-in')return ['ticket',first||step==='boarded'?'checkin':'again'];
  if(a==='airport-bag')return ['luggage',first?'before':step==='ticket'?'dropped':'allset'];
  if(a==='airport-lost')return ['claim',({search:'waiting',found:'found',returned:'reunited'})[bag]||'ask'];
  if(a==='airport-screen')return ['gate',first?'desk':due?'screen':'cleared'];
  if(a==='airport-board')return ['agent','seat'];
  if(a?.startsWith('airport-gate-')){
    if(first||a!=='airport-gate-B8')return [residentStyle(agent).slim?'boarding':'agent',first?'noTicket':'wrong'];
    return ['boarding',due?'screenFirst':step==='screened'?'gate':'bridge'];
  }
}
function welcome(section,previous,pass,wait){
  if(section==='entry')return pass.step==='boarded'?'claim':'entry';
  if(section==='checkpoint')return 'checkpoint';
  if(section==='transfer')return previous==='concourse-b'?'transfer':'tunnel';
  if(section==='concourse-b'&&wait<=12)return 'boarding';
  if(section==='concourse-a'||section==='concourse-b')return 'schedule';
  if(section==='boarding')return 'bridge';
}

// Captions and decoded audio share the same play head. Only the active
// flight's elapsed time is saved. No wall clock or pending sound is saved.
export function createFlightCalls(state,passenger,schedule){
  let section,previous,arrival=0,quietUntil=0,playing=null,desk=null,entered=false,trip;
  const heard=new Map();
  function enter(){
    const here=state.interior?.id==='airport'?state.interior.section:null;
    if(here!==section){
      previous=section;section=here;arrival=state.time;entered=false;
      playing=desk=null;
    }
    return section;
  }
  function address(node,scene){
    if(!enter())return;
    // Service points and actors share the room's coordinates. A self-service
    // scanner must never borrow an agent from a neighbouring counter.
    const actor=scene.liveActors?.find(a=>a.role==='gateAgent'&&Math.hypot(a.x-node.x,a.z-node.z)<2.7);
    if(!actor)return;
    const id='airport/'+section+'/'+actor.id;
    const words=service(node,passenger(),{...actor,id});
    if(!words)return;
    desk=actor;entered=true;
    playing=line(state.time,...words,id);
    quietUntil=playing.end+10;
  }
  function current(journey){
    if(journey){
      if(trip!==journey){trip=journey;section=playing=desk=null}
      const t=trip.elapsed;
      const cue=(trip.returning?north:south).find(c=>c.at<=t&&t<c.end);
      return cue?{cue,age:t-cue.at}:null;
    }
    trip=null;
    if(!enter())return null;
    const now=state.time,p=state.interior;
    const distance=desk?Math.hypot(p.x-desk.x,p.z-desk.z):0;
    if(playing&&(now>=playing.end||distance>14)){
      playing=desk=null;
    }
    if(playing)return {cue:playing,age:now-playing.at,distance};
    if(p.connector||now<quietUntil||now-arrival<1.25||state.status!=='play')return null;
    const minute=state.day*1440,wait=schedule(minute).start-minute;
    // Do not repeat the welcome on a short detour. Call a flight that
    // opens for boarding while the passenger is already waiting at B.
    const key=entered?(section==='concourse-b'&&wait<=12?'boarding':null):
      welcome(section,previous,passenger(),wait);
    entered=true;
    if(!key||now<(heard.get(key)??0))return null;
    heard.set(key,now+42);
    playing=line(now,'station',key);
    quietUntil=now+18;
    return {cue:playing,age:0};
  }
  return {current,address};
}
