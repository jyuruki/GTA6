import {packet} from './island-fleet.js';
import {quayHeight} from './island-sites.js';
import {coachPoint} from './transit-cabin.js';
import {stepLength} from './locomotion.js';
import {entryTime,berthGap} from './island-line.js';

// The path is parameterised in game minutes, like the vessel. It can
// run backwards for arrivals. Each stair centre is measured in Blender.
const pi=Math.PI,quarter=pi/2;
const mix=(a,b,t)=>a+(b-a)*t;
function ease(t,a=0,b=1){
  const f=Math.min(1,Math.max(0,(t-a)/(b-a)));
  return f*f*(3-2*f);
}
const rise=packet.stairs;
const stairs=[[packet.deck,6.159],...rise,[packet.sundeck,3.816]];
const guestIn=10.264,guestOut=5.465,gateAt=3.83,footAt=6.28,topAt=11.59,sitAt=12.938,seatedAt=14.49;
const colours=['#417e89','#d98654','#4e8a79','#a76051','#d7a652','#526f91','#ae7660'];
const seats=[0,3,5,7]; // The last row is reserved for passengers changing at the next stop.

function aboard(v,who,x,h,z,yaw,data){
  return {...who,...coachPoint(v,x,z),a:v.a+yaw,seatFloor:h,groundY:h,y:0,
    carrier:{v,x,y:h,z,yaw},...data};
}
function seated(v,who,index,t=1){
  const [u,y,z]=packet.seats[index];
  const f=ease(t,.17,1),x=mix(0,u,ease(t,0,.89));
  const cushionRise=y-packet.sundeck-(who.lead?.397:.37);
  return aboard(v,who,x,packet.sundeck,z,0,{pose:'ride',speed:0,walk:0,sitProgress:f,cushionRise});
}

// Use the stance shoe as the support frame. The swing shoe gains
// clearance before advancing, then lowers onto the next tread. Ankle
// offsets are relative to the moving hips, even during reverse travel.
function footfalls(yz,t,direction,weight){
  const n=yz.length-1,j=Math.max(0,Math.min(n-1,Math.floor(t)));
  const h=mix(yz[j][0],yz[j+1][0],t-j);
  const z=mix(yz[j][1],yz[j+1][1],t-j);
  const k=Math.round(t),prev=yz[Math.max(0,k-1)],next=yz[Math.min(n,k+1)];
  const f=Math.min(1,Math.max(0,(t-Math.max(0,k-.5))/(k===0||k===n?.5:1)));
  const [level,w]=yz[k],highest=Math.max(prev[0],next[0],level);
  // The 29.4 cm outsole overhangs a 21.3 cm open tread. Bias
  // the ankle outwards to clear the next riser with the toe going
  // up, or the heel going down. The foot stays flat under load.
  const bias=yz===stairs?(direction>0?.097:.027):0;
  const planted=[level,direction*(w-z+bias)];
  const swingHeight=f<.47?mix(prev[0],highest+.098,ease(f,0,.47)):
    mix(highest+.098,next[0],ease(f,.47,1));
  const forward=mix(prev[1],next[1],ease(f,prev[0]<next[0]?.364:0,prev[0]>next[0]?.636:1));
  const swing=[swingHeight,direction*(forward-z+bias)];
  const support=mix(Math.min(level,prev[0]),Math.min(level,next[0]),ease(f))-.061+.028*Math.sin(f*pi);
  return {h,z,steps:{feet:k%2?[swing,planted]:[planted,swing],support,weight,t}};
}

function walk(v,who,x,h,z,yaw,speed,phase,treads){
  return aboard(v,who,x,h,z,yaw,{
    pose:speed?'walk':'watch',speed,walk:speed?phase||.0001:0,treads,
    gaitBlend:ease(speed,.018,.718)
  });
}
const crossing=[[.66,5.559],[.66,5.048],[.66,4.533],[.66,4.06],
  [.66,3.573],[.741,2.982],[.741,2.503],[packet.deck,1.904],[packet.deck,1.221]];

export function traversePacket(v,who,port,index,t,exit=false){
  const dir=exit?-1:1;
  if(t>=sitAt){
    const person=seated(v,who,index,(t-sitAt)/(seatedAt-sitAt));
    if(exit&&t<sitAt+.51){
      const turn=ease(t,sitAt+.51,sitAt)*pi;
      person.a+=turn;person.carrier.yaw+=turn;
    }
    return person;
  }
  if(t>=topAt){
    const f=(t-topAt)/(sitAt-topAt),z=mix(stairs.at(-1)[1],packet.seats[index][2],f);
    const speed=(1-ease(f,.68,1))*1.319;
    const easeOut=footfalls(stairs,11,dir,ease(f,.36,0));
    const steps=easeOut.steps.weight?easeOut.steps:null;
    return walk(v,who,0,packet.sundeck,z,exit?pi:0,speed,(11+dir*f*2.255)*pi+.15,steps);
  }
  if(t>=footAt){
    const tStep=(t-footAt)/(topAt-footAt)*(stairs.length-1);
    const q=footfalls(stairs,tStep,dir,1);
    return walk(v,who,0,q.h,q.z,exit?pi:0,.836,dir*tStep*pi+.15,q.steps);
  }
  if(t>=gateAt){
    // Two rounded turns around the aft newel. No diagonal shortcuts
    // through the stair stringer or the low outside rail.
    const f=(t-gateAt)/(footAt-gateAt);
    const x=1.221*(1-ease(f,.334,1));
    const z=mix(packet.gate,6.286,ease(f,0,.655))-.127*ease(f,.88,1);
    const turn=-quarter-quarter*ease(f,0,.219)+quarter*ease(f,.34,.61)+quarter*ease(f,.785,1);
    const approach=footfalls(stairs,0,dir,ease(f,.513,.701)).steps;
    if(approach.weight){
      // Two short steps in the turn. Both shoes land clear of the
      // first riser before the climb starts.
      const k=(f-.52)*2.08333;
      const lift=Math.sin(2*pi*k);
      for(const [i,foot] of approach.feet.entries()){
        foot[0]+=.063*Math.max(0,i?lift:-lift);
        foot[1]+=dir*(i?-1:1)*.114*lift*(1-ease(f,.704,.862));
      }
    }
    return walk(v,who,x,packet.deck,z,turn+(exit?pi:0),1.398,(f-1)*pi*4.2*dir+.15,
      approach.weight?approach:null);
  }
  if(t>=0){
    const f=t/gateAt;
    const q=footfalls(crossing,f*8,dir,ease(t,.245,.641)*ease(t,gateAt,gateAt-.536));
    const z=packet.gate+(who.lead?0:exit?.693:-.693)*ease(t,1.85,0);
    const yaw=-quarter-(who.lead?0:.41)*Math.sin(pi*Math.min(1,t/1.85))*(exit?-1:1)+(exit?pi:0);
    return walk(v,who,q.z,q.h,z,yaw,1.536,(f*8-4.2)*dir*pi+.15,q.steps);
  }
  // Leave the marked gate clear until the passenger ahead is on board.
  // Walk to the second queue stripe, wait, then step up to the plate.
  const away=exit?-t:who.lead?0:Math.min(-t,2.115)+Math.max(0,-t-guestIn-5);
  const x=crossing[0][1]+away*1.211,u=x-berthGap;
  const h=quayHeight(port,Math.min(port.length,u));
  const yaw=exit?quarter:-quarter,z=packet.gate+(who.lead?0:exit?.693:-.693);
  const extra=away*1.211,phase=extra*pi/stepLength(1.644)+.31;
  const moving=away>0&&(exit||away!==2.115);
  const p=walk(v,who,x,h,z,yaw,moving?1.644:0,phase);
  delete p.carrier;
  if(!moving&&!who.lead)p.pose='phone';
  return p;
}

export function ferryPeople(list,line,eye,time,journey,hero){
  if(!line||eye.x<line.ward.x-140||Math.abs(eye.z-line.ports[1].z)>571)return;
  const near=(p,r)=>(p.x-eye.x)**2+(p.z-eye.z)**2<r*r;
  const v=line.vessel(time),riding=hero&&journey?.unit.kind==='ferry';
  const ride=riding&&journey.ride;
  function add(p){
    if(near(p,67)&&!(eye.sunDeck&&(p.x-eye.x)**2+(p.z-eye.z)**2<.375))list.push(p);
  }
  if(near(v,73)){
    for(const [i,n] of seats.entries()){
      add(seated(v,{id:'island/local/'+n,color:colours[i],role:i===0?'worker':'guest'},n));
    }
    if(riding){
      const t=Math.min(time-ride.start-entryTime,ride.arrival-time);
      add(traversePacket(v,{...hero,id:'island/rider'},ride.arrival-time<seatedAt?ride.to:ride.from,10,t,ride.arrival-time<seatedAt));
    }
  }
  for(const [i,service] of line.services.entries()){
    // Overlap the next queue with the current voyage, including the
    // first passengers waiting on the other side of midnight.
    const origin=service.calls[0].stop,to=service.calls[1].stop;
    const start=service.offset+360*Math.floor((time-service.offset+36)/360);
    const t=time-start,end=service.calls[1].arrive;
    if(t>end+38)continue;
    const unboarding=t>end+guestOut-seatedAt;
    const port=unboarding?to:origin;
    const onPier=t<0||t>=end+guestOut;
    const vessel=onPier?port.mooring:v;
    if(!near(vessel,98))continue;
    const who={id:'island/visitor/'+origin.id,color:colours[4+i],role:'guest'};
    const u=unboarding?end+guestOut-t:t-guestIn;
    if(onPier&&port.offshore&&u<0&&(unboarding?-u:-u-guestIn-2.885)*1.211>port.length-3.3)continue;
    add(traversePacket(vessel,who,port,9,u,unboarding));
  }
}
