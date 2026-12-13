// The Island Line has one vessel and three berths. Each stop offers
// through tickets to the next two ports. Times are minutes on the same
// unwrapped clock as the rail and bus network.
import {minutesPerSecond} from './transit-path.js';

const pi=Math.PI,interval=360,dwell=16;
const gate=4.878;
// Space the scheduled traveller and the playable passenger on the
// narrow stair. Departing and arriving parties have separate lanes.
export const berthGap=2.919,entryTime=7.575,exitTime=8.42;
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>{const u=clamp(t);return u*u*(3-2*u)};
const mod=(n,m)=>((n%m)+m)%m;
const add=(p,x,z)=>({x:p.x+x,z:p.z+z});
const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);

export function portPoint(port,u,v){
  // u is distance inland from the end of the gangway. v follows the
  // ship towards its stern. A passenger always boards to starboard.
  const c=Math.cos(port.a),s=Math.sin(port.a);
  return {x:port.edge.x+c*u-s*v,z:port.edge.z+s*u+c*v};
}

function terminal(id,name,edge,a,road,minute){
  const p={id,name,edge,a,road,minute,ferry:true,rail:false,dx:Math.cos(a),dz:Math.sin(a)};
  p.mooring={...portPoint(p,-berthGap,-gate),a};
  return Object.assign(p,portPoint(p,2.64,0));
}

// Each cubic is tangent to the dock at both ends. Measure the centreline
// first, then integrate an eased speed profile in metres. A uniform cubic
// parameter would give the boat a burst of speed near the inside bend.
function course(a,b,h1,h2,minutes,rate){
  const p=a.mooring,q=b.mooring;
  const r=add(p,h1*Math.sin(p.a),-h1*Math.cos(p.a));
  const s=add(q,-h2*Math.sin(q.a),h2*Math.cos(q.a));
  function at(t){
    const v=1-t,i=v*v*v,j=3*t*v*v,k=3*t*t*v,l=t*t*t;
    const x=i*p.x+j*r.x+k*s.x+l*q.x,z=i*p.z+j*r.z+k*s.z+l*q.z;
    return {x,z};
  }
  function heading(t){
    const v=1-t;
    const slope=k=>v*v*(r[k]-p[k])+2*t*v*(s[k]-r[k])+t*t*(q[k]-s[k]);
    return Math.atan2(slope('x'),-slope('z'));
  }
  const resolution=256,points=Array.from({length:resolution+1},(_,i)=>at(i/resolution));
  const arc=new Float64Array(points.length);
  for(let i=1;i<arc.length;i++)arc[i]=arc[i-1]+distance(points[i],points[i-1]);
  const length=arc[resolution],seconds=minutes/rate;
  const ramp=Math.min(14,seconds*.21),cruise=length/(seconds-ramp);
  const travel=t=>t<ramp?ramp*(t/ramp)**3*(1-.5*t/ramp):t-ramp*.5;
  function position(t){
    if(t<=0||t>=minutes)return {...(t<=0?p:q),speed:0};
    const dt=t/rate,u=Math.min(dt,seconds-dt),speed=cruise*ease(u/ramp);
    const m=dt<=seconds*.5?cruise*travel(u):length-cruise*travel(u);
    let lo=0,hi=resolution;
    while(hi>lo+1){
      const mid=(lo+hi)>>1;
      if(arc[mid]<=m)lo=mid;else hi=mid;
    }
    const phase=(lo+(m-arc[lo])/(arc[hi]-arc[lo]))/resolution;
    return {...at(phase),a:heading(phase),speed};
  }
  return {position,length,minutes,points:points.filter((_,i)=>i%8===0)};
}

export function ferryPosition(service,start,clock){
  const t=clock-start;
  let idx=0;
  while(idx+1<service.calls.length&&t>=service.calls[idx+1].arrive)idx++;
  const call=service.calls[idx],next=service.calls[idx+1];
  const age=t-call.arrive,remaining=call.leave-t;
  const waiting=remaining>=0;
  const pose=waiting||!next?{...call.stop.mooring,speed:0}:service.legs[idx].position(-remaining);
  const gateOpen=waiting?ease(Math.min(age,remaining)/1.74):0;
  const bridge=waiting?ease((Math.min(age,remaining)-.72)/1.69):0;
  return {...pose,y:0,kind:'ferry',leg:service.legs[idx],id:'daybreak',start,stopIndex:idx,clock,gateOpen,bridge,open:gateOpen,
    waiting,here:call.stop,next:next?.stop,age,remaining,due:next?start+next.arrive:null};
}

export function islandLine(hotel,palmRoad){
  if(!hotel?.pierHead)return null;
  const p=hotel.pierHead;
  // The south berth meets the end of the existing, supported pontoon.
  // The north and offshore landings use the same gate and deck height.
  const pelican=terminal('pelican','Pelican Pier',add(p,5,0),pi,{x:hotel.ferryRoad.x,z:p.z},0);
  const palm=terminal('palm-landing','Palm Court Landing',add(p,13,-432),pi,palmRoad,270);
  const key=terminal('lantern','Lantern Key',add(p,451,-225),0,null,135);
  key.offshore=true;
  const ports=[pelican,key,palm],next=(i,n=0)=>ports[(i+n)%ports.length];
  const lengths=[135,135,90],handles=[[174,330],[343,181],[138,138]];
  const courses=ports.map((a,i)=>course(a,next(i,1),...handles[i],lengths[i]-dwell,minutesPerSecond));
  const services=ports.map((port,i)=>{
    const legs=[courses[i],courses[(i+1)%3]];
    const calls=[0,lengths[i],lengths[i]+lengths[(i+1)%3]]
      .map((arrive,k)=>({stop:next(i,k),arrive,leave:arrive+dwell}));
    return {name:'Island Line',kind:'ferry',id:'F'+i,line:'F',fare:port.offshore?0:5,interval,
      offset:port.minute-dwell,headsign:next(i,1).name,calls,legs,length:calls.at(-1).leave};
  });
  const byId=new Map(ports.map((p,i)=>[p.id,services[i]]));
  function departure(id,clock){
    const service=byId.get(id),first=service.offset+dwell;
    // Keep the final moments of a call clear for the bridge to retract.
    const leave=first+interval*Math.ceil((clock+2.5-first)/interval);
    return {service,i:0,leave,start:leave-dwell,boarding:leave-clock<=dwell};
  }
  function routes(id,now){
    const {service,start,leave}=departure(id,now);
    const from=service.calls[0].stop;
    return service.calls.slice(1).map(({stop,arrive},j)=>{
      // Tickets end on the dry side of the boarding stripe, a few game
      // minutes after the hull comes to rest alongside the destination.
      const arrival=start+arrive+exitTime;
      const ride={from,to:stop,service,start,i:0,j:j+1,leave,arrival};
      return {stop,arrival,price:service.fare,rides:[ride]};
    });
  }
  function vessel(clock){
    const minute=mod(clock+dwell,interval);
    const service=services[minute<135?0:minute<270?1:2];
    const start=clock-minute+service.offset+dwell;
    return ferryPosition(service,start,clock);
  }
  // The retired packet stays at the captain's berth for Storm Watch.
  const ward={...add(p,-4,6.16),a:pi/2,y:0,kind:'ferry',id:'ward',speed:0,
    waiting:true,gateOpen:0,bridge:0,retired:true};
  function nearby(eye,clock,range=975){
    if(eye.x<p.x-range-20||Math.abs(eye.z-key.z)>range+440)return [];
    return [vessel(clock),ward].filter(v=>(eye.x-v.x)**2+(eye.z-v.z)**2<range*range);
  }
  return {ports,courses,services,ward,departure,routes,vessel,nearby};
}
