import {boarding,busBoarding,cabinPeople,railQueueSize,breezeQueue} from './transit-cabin.js';
import {laneCenter} from './road-network.js';
import {minutesPerSecond,railHeight,trackOffset,travelPath} from './transit-path.js';
import {breezeNetwork} from './breeze-network.js';
import {runningGear} from './breeze-suspension.js';
import {ferryPeople} from './island-cabin.js';
import {ferryPosition} from './island-line.js';

const dayLength=1440;
export {minutesPerSecond};
const dwell=6,transfer=3;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const mod=(v,m)=>((v%m)+m)%m;
// An integer number of runs per day keeps the service continuous at midnight.
const lines=[
  ['R','Bayline','rail',30,0,12,['airport','cuba','downtown','hearts','beach']],
  // A common half-hour interval prevents coaches sharing one berth at
  // Art Deco or North Point. Offsets also account for the approach curves.
  ['1','Ocean Drive','bus',30,6,19,['beach','midbeach','washington']],
  ['2','Cross Bay','bus',30,17,11,['midbeach','northpoint','bayside']],
  ['3','Island Local','bus',30,3,24,['vice','northpoint']],
  ['4','Market Express','bus',60,10,42,['downtown','rockridge','tisha','airport']]
];

export function transitClock(m){
  const n=mod(Math.floor(m+1e-6),dayLength);
  return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
}

function busPath(graph,a,b){
  const points=graph.route(a.road,b.road,true).filter((p,i,l)=>!i||gap(p,l[i-1])>.12);
  if(points.length<2)return null;
  const lanes=[];
  for(let i=1;i<points.length;i++){
    const p=points[i-1],q=points[i],d=gap(p,q);
    const {edge}=graph.nearestEdge({x:(p.x+q.x)*.5,z:(p.z+q.z)*.5});
    const offset=laneCenter(edge,Math.max(0,(edge.lanes||1)-1));
    lanes.push({x:(p.z-q.z)*offset/d,z:(q.x-p.x)*offset/d});
  }
  // Offset the two road tangents before curving between them. Averaging
  // their normals halves the lane spacing on a 90-degree corner.
  const joints=points.map((p,i)=>{
    const u=lanes[i-1]||lanes[0],v=lanes[i]||lanes.at(-1);
    const nu=Math.hypot(u.x,u.z),nv=Math.hypot(v.x,v.z);
    const dot=(u.x*v.x+u.z*v.z)/(nu*nv);
    const cross=(u.x*v.z-u.z*v.x)/(nu*nv);
    if(Math.abs(cross)>.36){
      // Use a little shoulder for the rear overhang on a narrow road.
      const du=nu+(nu<3?.2:0),dv=nv+(nv<3?.2:0);
      const t=clamp((dv-du*dot)/cross,-12,12);
      return {x:p.x+(u.x*du-u.z*t)/nu,z:p.z+(u.z*du+u.x*t)/nu};
    }
    return {x:p.x+(u.x+v.x)*.5,z:p.z+(u.z+v.z)*.5};
  });
  return travelPath(joints,12);
}

// Compute a speed envelope, including stops at each end and a lateral
// acceleration limit through bends. Integrate in both directions so braking
// begins before the restriction. The last fraction of a clock minute is coast.
function makeLeg(path,rail,reverse,world,shuttle=false){
  const max=rail?27:shuttle?19:14,accel=rail?2.12:shuttle?1.94:2.42;
  let gear;
  const pts=path.nodes.map(({m},i,nodes)=>{
    if(!i||i===nodes.length-1)return {m,v:0};
    const a=nodes[i-1],b=nodes[i],c=nodes[i+1];
    const angle=Math.atan2((b.z-a.z)*(c.x-b.x)-(b.x-a.x)*(c.z-b.z),
      (b.x-a.x)*(c.x-b.x)+(b.z-a.z)*(c.z-b.z));
    const bend=Math.abs(angle),radius=(c.m-a.m)/2/Math.max(bend,.00001);
    return {m,v:Math.min(max,Math.sqrt((rail?1.45:1.8)*radius))};
  });
  if(pts.length===2)pts.splice(1,0,{m:path.length*.5,v:max});
  function limit(a,b){b.v=Math.min(b.v,Math.sqrt(a.v*a.v+2*accel*Math.abs(a.m-b.m)))}
  for(let i=1;i<pts.length;i++)limit(pts[i-1],pts[i]);
  for(let i=pts.length-1;i>0;i--)limit(pts[i],pts[i-1]);
  let seconds=0;
  pts[0].t=0;
  for(let i=1;i<pts.length;i++){
    const p=pts[i-1],q=pts[i];
    seconds+=2*(q.m-p.m)/(p.v+q.v);
    q.t=seconds;
  }
  const duration=Math.ceil(seconds*minutesPerSecond);
  function position(phase){
    const t=seconds*clamp(reverse?1-phase:phase,0,1);
    let a=0,b=pts.length-1;
    while(b-a>1){
      const mid=(a+b)>>1;
      if(pts[mid].t>t)b=mid;else a=mid;
    }
    const p=pts[a],q=pts[b],dt=t-p.t,f=dt/(q.t-p.t);
    const v=p.v+(q.v-p.v)*f,m=p.m+dt*(p.v+v)*.5;
    const unit=path.pose(m,rail?(reverse?-trackOffset:trackOffset):0,rail?2.8:2.3);
    if(reverse)unit.a+=Math.PI;
    if(shuttle){
      gear??=runningGear(path,world.heightAt);
      gear(unit,m,a);unit.shuttle=true;
    }else unit.y=rail?railHeight:(world.heightAt?.(unit.x,unit.z)||0)+.027;
    unit.speed=v*seconds*minutesPerSecond/duration;
    return unit;
  }
  const bounds=path.nodes.reduce((b,p)=>[Math.min(b[0],p.x),Math.min(b[1],p.z),Math.max(b[2],p.x),Math.max(b[3],p.z)],
    [Infinity,Infinity,-Infinity,-Infinity]);
  return {path,duration,position,bounds};
}

export function buildTimetable(world,graph){
  const stops=world.transitSites||[],services=[],byStop=new Map(stops.map(p=>[p.id,[]]));
  const lineAtSea=world.islandLine;
  // Ferries have their own quays, separate from the road and rail
  // interchange graph. Include both networks in the public stop finder.
  const ports=lineAtSea?.ports||[],stations=stops.concat(ports);
  const lookup=new Map(stations.map(p=>[p.id,p]));
  for(const [line,name,kind,interval,east,west,ids] of lines){
    if(!ids.every(id=>lookup.has(id)))continue;
    for(const reverse of [false,true]){
      const rail=kind==='rail',order=reverse?[...ids].reverse():ids;
      const stops=order.map(id=>lookup.get(id)),legs=[],calls=[];
      let t=0;
      for(let i=0;i<stops.length;i++){
        calls.push({stop:stops[i],arrive:t,leave:t+dwell});
        if(i+1===stops.length)break;
        const path=rail?world.railTracks?.[reverse?ids.length-2-i:i]:busPath(graph,stops[i],stops[i+1]);
        if(!path)break;
        const leg=makeLeg(path,rail,rail&&reverse,world);
        legs.push(leg);t+=dwell+leg.duration;
      }
      if(legs.length!==stops.length-1)continue;
      const service={id:line+(reverse?'-':'+'),name,line,kind,interval,offset:reverse?west:east,
        fare:rail?4:2,calls,legs,length:t+dwell,headsign:stops.at(-1).name};
      services.push(service);
      calls.slice(0,-1).forEach(({stop},i)=>byStop.get(stop.id).push({service,i}));
    }
  }
  function departures(id,now){
    if(lookup.get(id)?.ferry)return [lineAtSea.departure(id,now)];
    return (byStop.get(id)||[]).map(({service:s,i})=>{
      const first=s.offset+s.calls[i].leave;
      const leave=first+Math.ceil((now-first+1e-7)/s.interval)*s.interval;
      return {service:s,i,leave,start:leave-s.calls[i].leave,boarding:leave-now<=dwell};
    }).sort((a,b)=>a.leave-b.leave);
  }
  // Earliest arrival for each stop. A single ride may pass any number of
  // stops. Transfers require time to change platforms, and cost a new fare.
  function routes(from,now){
    if(!lookup.has(from))return [];
    if(lookup.get(from).ferry)return lineAtSea.routes(from,now);
    const pending=new Map([[from,{stop:lookup.get(from),arrival:now,rides:[],price:0}]]);
    const finished=new Map();
    while(pending.size){
      let q;
      for(const entry of pending.values())if(!q||entry.arrival<q.arrival)q=entry;
      const id=q.stop.id;
      pending.delete(id);finished.set(id,q);
      for(const {service,start,i,leave} of departures(id,q.arrival+(q.rides.length?transfer:0))){
        for(let j=i+1;j<service.calls.length;j++){
          const {stop,arrive}=service.calls[j];
          if(finished.has(stop.id))continue;
          const arrival=arrive+start,price=q.price+service.fare,prev=pending.get(stop.id);
          if(prev&&(prev.arrival<arrival||prev.arrival===arrival&&prev.price<=price))continue;
          const ride={from:q.stop,to:stop,service,start,i,j,leave,arrival};
          pending.set(stop.id,{stop,arrival,rides:q.rides.concat(ride),price});
        }
      }
    }
    finished.delete(from);
    return [...finished.values()];
  }
  const breeze=breezeNetwork(world,graph,stops,path=>makeLeg(path,false,false,world,true));
  for(const p of breeze.local)lookup.set(p.id,p);
  function ticket(from,to,now){
    if(lookup.get(from)?.local||lookup.get(to)?.local)return breeze.plan(from,to,now);
    return routes(from,now).find(r=>r.stop.id===to);
  }
  return {stops,stations,ports,services,lookup,departures,routes,breeze,ticket};
}

export function servicePosition(service,start,now,eye,range){
  const t=now-start;
  if(t<0||t>service.length)return null;
  if(service.kind==='ferry')return ferryPosition(service,start,now);
  const {calls,legs}=service;
  let i=0;
  while(i+1<calls.length&&t>=calls[i+1].arrive)i++;
  const call=calls[i],waiting=t<=call.leave,next=calls[i+1];
  const leg=legs[i]||legs.at(-1);
  if(eye){
    const b=leg.bounds,r=range+3;
    if(eye.x<b[0]-r||eye.z<b[1]-r||eye.x>b[2]+r||eye.z>b[3]+r)return null;
  }
  const pos=leg.position(next?(t-call.leave)/leg.duration:1);
  const open=waiting?clamp(Math.min(t-call.arrive,call.leave-t)/.94,0,1):0;
  return {...pos,start,stopIndex:i,kind:service.kind,id:service.id,open,waiting,
    here:call.stop,until:start+call.leave,next:next?.stop,due:next?start+next.arrive:null};
}

export function createTransit(world,graph,state,ctx){
  const table=buildTimetable(world,graph);
  let journey=null,trips=0,last=null;
  const now=()=>journey?.clock??state.day*dayLength;
  const entrances=table.stations.concat(table.breeze.local);
  function nearest(){
    let best=Infinity,stop=null;
    for(const p of entrances){
      const d=(p.x-state.player.x)**2+(p.z-state.player.z)**2;
      if(d<best){best=d;stop=p}
    }
    return stop;
  }
  function here(){
    for(const p of entrances){
      const d=(p.x-state.player.x)**2+(p.z-state.player.z)**2;
      if(d<=(p.ferry||p.local?2.62:3.25)**2)return p;
    }
    return null;
  }
  function issue(from,to){
    if(journey||!['play','pause'].includes(state.status)||!ctx.available(from,to))return 'Finish your current activity first.';
    if(state.vehicle)return 'Park and walk to the stop.';
    if(here()?.id!==from)return table.lookup.get(from)?.ferry?
      'Walk to the striped boarding gate on the pier.':'Walk to the marked stop to board.';
    return '';
  }
  // Keep an unwrapped clock during the ride so transferring after midnight
  // and reloading in the middle of a leg both use the original departure.
  function follow(){
    const j=journey;
    if(!j)return;
    state.day=mod(j.clock,dayLength)/dayLength;
    if(j.clock>=j.route.arrival-1e-7){
      const {stop}=j.route;
      journey=null;
      trips++;last=stop.id;
      ctx.arrive(stop);
      return;
    }
    const ride=j.route.rides.find(r=>r.arrival>j.clock);
    // Wait offscreen for a connection. The player sees the final boarding
    // interval, including real door opening, before the new vehicle departs.
    const boarding=ride.start+ride.service.calls[ride.i].arrive;
    if(j.clock<boarding){j.clock=boarding;state.day=mod(j.clock,dayLength)/dayLength}
    const unit=servicePosition(ride.service,ride.start,j.clock);
    j.ride=ride;j.unit=unit;
    Object.assign(state.player,{x:unit.x,z:unit.z,a:unit.a,speed:unit.speed});
  }
  function buy(from,to){
    const reason=issue(from,to);
    if(reason)return {error:reason};
    const booked=now(),route=table.ticket(from,to,booked);
    if(!route)return {error:'No connecting service.'};
    const paid=ctx.free||ctx.pass?.(from,to)?0:route.price;
    if(state.cash<paid)return {error:'Not enough cash for that trip.'};
    state.cash-=paid;
    journey={booked,route,clock:booked,paid,from:table.lookup.get(from)};
    follow();ctx.board();ctx.save();
    return {paid};
  }
  function tick(dt){
    if(!journey)return;
    journey.clock=Math.min(journey.route.arrival,journey.clock+dt*minutesPerSecond);
    follow();
  }
  function skip(){
    if(!journey)return;
    journey.clock=journey.route.arrival;
    follow();
  }
  function snapshot(){
    const j=journey;
    return {trips,last,ticket:j?{schedule:2,from:j.from.id,to:j.route.stop.id,booked:j.booked,clock:j.clock,paid:j.paid}:null};
  }
  function restore(data){
    journey=null;
    trips=Number.isSafeInteger(data?.trips)&&data.trips>=0?data.trips:0;
    last=table.lookup.has(data?.last)?data.last:null;
    const t=data?.ticket;
    if(!t||issue(t.from,t.to)||!Number.isFinite(t.booked)||t.booked<0||t.booked>=dayLength||!Number.isFinite(t.clock)||t.clock<t.booked)return;
    const route=table.ticket(t.from,t.to,t.booked);
    // Across the 12 stops and 1,440 booking minutes, the old schedule
    // may arrive up to 70 minutes later. Only unversioned trips get that
    // allowance. Complete them on the next tick so the arrival hooks fire.
    if(!route||t.schedule!=null&&t.schedule!==2||
       t.clock>=route.arrival+(t.schedule==null?70:0))return;
    const clock=t.clock>=route.arrival?route.arrival-.01:t.clock;
    journey={route,from:table.lookup.get(t.from),clock,booked:t.booked,paid:t.paid===route.price?t.paid:0};
    follow();
  }
  function nearby(eye,range=500,busOnly=false){
    const time=now(),units=[];
    const car=journey?.unit;
    const shuttle=car?.shuttle&&Math.abs(car.x-eye.x)<range&&Math.abs(car.z-eye.z)<range?car:null;
    if(shuttle)units.push(shuttle);
    // Generate only the runs that can still be in service. The same formula
    // works from either end of a line and across a midnight rollover.
    for(const s of table.services){
      if(busOnly&&s.kind!=='bus')continue;
      let start=s.offset+Math.floor((time-s.offset)/s.interval)*s.interval;
      for(;start>=time-s.length;start-=s.interval){
        const unit=servicePosition(s,start,time,eye,range);
        if(!unit||Math.abs(unit.x-eye.x)>=range||Math.abs(unit.z-eye.z)>=range)continue;
        // Only one coach can occupy a curb during the booked pickup.
        if(shuttle&&unit.kind==='bus'&&Math.abs(shuttle.y-unit.y)<3.5&&gap(shuttle,unit)<8.3)continue;
        units.push(unit);
      }
    }
    return units;
  }
  function riders(eye,units=nearby(eye,155),hero=null){
    const list=[],clock=now();
    for(const stop of table.stops){
      if(Math.abs(stop.x-eye.x)>155||Math.abs(stop.z-eye.z)>155)continue;
      const dep=table.departures(stop.id,clock);
      for(const {service:s,leave,i} of dep){
        const wait=leave-clock;
        if(wait>s.interval*.83)continue;
        // During the dwell the live car owns the queue and takes those
        // passengers inside, including when the clock rolls over.
        if(wait<=dwell&&units.some(v=>v.id===s.id&&v.here.id===stop.id&&
           v.waiting&&(v.x-eye.x)**2+(v.z-eye.z)**2<=32*32))continue;
        const rail=s.kind==='rail';
        if(!rail&&wait>11.5)continue;
        const unit={...s.legs[i].position(0),kind:s.kind};
        if(rail){
          for(let k=0,n=railQueueSize(stop,leave,clock);k<n;k++){
            const person=boarding(unit,stop,s,k,wait,leave);
            if(person&&!person.carriage)list.push(person);
          }
        }else{
          const person=busBoarding(unit,stop,s,wait,world.walkHeightAt);
          if(!person.carriage)list.push(person);
        }
      }
    }
    breezeQueue(list,table.breeze,eye,clock);
    cabinPeople(list,units,eye,clock,table,journey,hero,world.walkHeightAt);
    ferryPeople(list,world.islandLine,eye,clock,journey,hero);
    return list;
  }
  return {table,nearest,here,issue,buy,tick,skip,snapshot,restore,nearby,riders,
    get journey(){return journey},get active(){return !!journey},
    get trips(){return trips},get last(){return table.lookup.get(last)},get now(){return now()},
    get label(){return !state.vehicle&&!journey&&ctx.available()&&here()?'Transit':''},
    routes:id=>table.routes(id,now()),departures:id=>table.departures(id,now())};
}
