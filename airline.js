import {createFlightCalls} from './flight-announcements.js';
import {flightPath} from './flight-path.js';
import {windowSeats} from './airport-passengers.js';

const flightMinutes=24;
const mod=(n,k)=>(n%k+k)%k;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function schedule(time,returning=false){
  const minute=returning?45:15;
  const start=minute+60*Math.ceil((time-minute-1e-7)/60);
  return {id:returning?'LC 483':'LC 482',returning,start,finish:start+flightMinutes,
    from:returning?'Mile Zero':'International',to:returning?'International':'Mile Zero'};
}

export function createAirline(world,state,ctx){
  const terminals=world.airports;
  const fare=ctx.free?0:35;
  let journey=null,flights=0,path;
  const passenger=()=>state.city.record.airport[state.protagonist];
  const calls=createFlightCalls(state,passenger,schedule);
  const atKeys=()=>!!terminals&&!state.vehicle&&!state.interior&&dist(state.player,terminals.keys)<2.42;
  const atBridge=()=>state.interior?.id==='airport'&&state.interior.section==='boarding'&&
    dist(state.interior,{x:0,z:-3.62})<2.23;
  function issue(returning=false){
    if(!terminals||journey||!['play','pause'].includes(state.status)||!ctx.available())return 'Finish your current activity first.';
    if(returning){
      if(!atKeys())return 'Visit the Coast Air counter at Mile Zero.';
    }else{
      if(!atBridge())return 'Walk to the aircraft door at gate B8.';
      if(passenger()?.step!=='at-gate')return 'Present your boarding pass at B8 first.';
    }
    if(state.cash<fare)return 'You need $'+fare+' for the fare.';
    return '';
  }
  function start(ticket){
    path??=flightPath(world.runways);
    if(!path)return false;
    const {booked,returning,elapsed,seat}=ticket;
    const leg=schedule(booked,returning);
    journey={...leg,seat,booked,elapsed,duration:path.duration,
      origin:returning?terminals.keys:terminals.international,
      terminal:returning?terminals.international:terminals.keys};
    follow();
    return true;
  }
  function follow(){
    const j=journey;
    j.clock=j.start+flightMinutes*j.elapsed/path.duration;
    state.day=mod(j.clock,1440)/1440;
    if(j.elapsed>=path.duration){
      flights++;journey=null;
      ctx.arrive(j.terminal);
      return;
    }
    const v=j.unit=path.pose(j.elapsed,j.returning);
    Object.assign(state.player,{x:v.x,z:v.z,worldY:v.y+2.58,a:v.a,speed:v.speed});
  }
  function select(seat){
    if(journey||!windowSeats.includes(seat)||!passenger())return;
    passenger().seat=seat;ctx.save();
  }
  function board(returning=false){
    const error=issue(returning);
    if(error)return {error};
    const pass=passenger();
    if(!start({returning,seat:pass.seat,booked:state.day*1440,elapsed:0}))return {error:'Service unavailable.'};
    if(!returning)pass.step='boarded';
    state.cash-=fare;
    ctx.board();ctx.save();
    return {paid:fare};
  }
  function snapshot(){
    const j=journey;
    return {flights,ticket:j?{booked:j.booked,returning:j.returning,seat:j.seat,elapsed:j.elapsed}:null};
  }
  function restore(data){
    journey=null;
    flights=Number.isSafeInteger(data?.flights)&&data.flights>0?data.flights:0;
    const t=data?.ticket;
    if(!t||!terminals||state.interior||state.vehicle||!ctx.available()||
      typeof t.returning!=='boolean'||!Number.isFinite(t.booked)||t.booked<0||t.booked>=1440||
      !Number.isFinite(t.elapsed)||t.elapsed<0||!windowSeats.includes(t.seat))return;
    const origin=t.returning?terminals.keys:terminals.international;
    if(dist(state.player,origin)>6||(!t.returning&&passenger()?.step!=='boarded'))return;
    path??=flightPath(world.runways);
    if(!path||t.elapsed>=path.duration)return;
    start(t);
  }
  return {fare,terminals,issue,atKeys,atBridge,select,board,snapshot,restore,
    get active(){return journey!==null},get journey(){return journey},get flights(){return flights},
    get pass(){return passenger()},
    address:calls.address,get announcement(){return calls.current(journey)},
    tick(dt){if(journey){journey.elapsed=Math.min(path.duration,journey.elapsed+dt);follow()}},
    skip(){if(journey){journey.elapsed=path.duration;follow()}}
  };
}
