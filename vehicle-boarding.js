import {stridePhase} from './locomotion.js';
import {cabinDimensions,driverIdentity,localToStreet,streetToLocal} from './vehicle-cabin.js';

const clamp=n=>Math.max(0,Math.min(1,n));
const ease=t=>(t=clamp(t),t*t*(3-2*t));
const mix=(a,b,t)=>a+(b-a)*t;
const range=(t,a,b)=>clamp((t-a)/(b-a));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function place(actor,v,x,z,y,a,pose,t){
  Object.assign(actor,localToStreet(v,x,z),{a:v.a+a,y,pose,actionT:clamp(t),walk:0});
}
function clearRoute(v,route,clear){
  for(let i=1;i<route.length;i++){
    const from=route[i-1],to=route[i],n=Math.ceil(dist(from,to)/.25);
    for(let k=1;k<=n;k++){
      const x=mix(from.x,to.x,k/n),z=mix(from.z,to.z,k/n);
      if(!clear(localToStreet(v,x,z)))return false;
    }
  }
  return true;
}
function approachRoute(v,person,door,clear){
  const from=streetToLocal(v,person),routes=[[from,door]],side=Math.sign(door.x);
  for(const z of [-2.95,2.95]){
    routes.push([from,{x:from.x,z},{x:door.x,z},door]);
    const edge=from.x>0?1.65:-1.65;
    routes.push([from,{x:edge,z:from.z},{x:edge,z},{x:door.x,z},door]);
  }
  // A legacy save or mission marker can leave the actor within the body.
  // In that case use the closest outside point as the start of the approach.
  if(Math.abs(from.x)<1.27&&Math.abs(from.z)<2.75)routes.push([{x:1.58*side,z:from.z},door]);
  const length=line=>line.slice(1).reduce((sum,p,i)=>sum+dist(p,line[i]),0);
  const route=routes.filter(line=>clearRoute(v,line,clear)).sort((a,b)=>length(a)-length(b))[0];
  return route?{route,length:length(route),approach:Math.max(.12,length(route)/4.3)}:null;
}
function walkRoute(v,person,plan,elapsed){
  const walked=clamp(elapsed/plan.approach)*plan.length;
  let left=walked;
  for(let i=1;i<plan.route.length;i++){
    const a=plan.route[i-1],b=plan.route[i],d=dist(a,b);
    if(left<=d||i===plan.route.length-1){
      const ratio=clamp(left/(d||1));place(person,v,mix(a.x,b.x,ratio),mix(a.z,b.z,ratio),0,Math.atan2(b.x-a.x,a.z-b.z),'idle',0);
      person.speed=plan.length/plan.approach;
      person.walk=stridePhase(.08,walked,person.speed);
      person.gaitBlend=Math.min(1,elapsed*8,Math.max(0,plan.approach-elapsed)*7);break;
    }
    left-=d;
  }
}
export function beginBoarding(v,person,clear){
  const {seatZ}=cabinDimensions(v.style),door={x:-1.55,z:seatZ+.04};
  const approach=approachRoute(v,person,door,clear);
  // The driver needs a body-length of clear ground on the same side as the door.
  const landing=[{x:-2.82,z:seatZ+.60},{x:-2.48,z:seatZ+1.25},{x:-2.48,z:seatZ-.92}]
    .find(end=>clearRoute(v,[door,end],clear)&&[[-.42,0],[.42,0],[0,.45],[0,-.45]].every(([x,z])=>clear(localToStreet(v,end.x+x,end.z+z))));
  if(!approach||!landing)return null;
  const identity=v.deadDriver?{...driverIdentity(v),...v.deadDriver}:driverIdentity(v);
  return {...approach,door,landing,identity,deadDriver:!!v.deadDriver,driver:{...identity},start:{x:person.x,z:person.z,a:person.a},
    elapsed:0,inSeat:true,doorAngle:0,landed:false};
}
export function animateBoarding(v,state,person,dt){
  const {seatX,seatY,seatZ}=cabinDimensions(v.style),door=state.door,end=state.landing;
  state.elapsed+=dt;
  if(state.elapsed<state.approach){
    walkRoute(v,person,state,state.elapsed);
    return false;
  }
  const t=state.elapsed-state.approach;
  state.doorAngle=1.10*ease(range(t,.05,.50))*(1-ease(range(t,1.87,2.43)));
  state.inSeat=t<.48;
  if(!state.inSeat){
    const e=range(t,.48,1.43),outside=ease(range(e,0,.65)),fall=ease(range(e,.32,1));
    place(state.driver,v,mix(mix(seatX,door.x,outside),end.x,fall),mix(seatZ,end.z,ease(e)),
      seatY*(1-outside)+Math.sin(Math.PI*e)*.12,-.45*ease(e),'eject',e);
    if(e>=1){state.driver.pose='down';state.landed=true}
  }
  if(t<1.42){
    const pull=ease(range(t,.45,1.40));
    place(person,v,door.x-.48*pull,door.z+.47*pull,0,Math.PI*.52-.35*pull,'pull',range(t,.08,1.4));
  }else{
    const entry=range(t,1.42,2.24),step=ease(entry);
    place(person,v,mix(door.x-.48,seatX,step),mix(door.z+.47,seatZ,step),seatY*step,Math.PI*.41*(1-step),'board',entry);
  }
  return t>=2.46;
}

// A continuous seat-to-pavement movement shared by crew and officers. The
// outside foot leads, the hips turn through the opening, then the trunk rises.
export function doorPassage(v,actor,progress,side=-1,seatSide=side){
  const {seatX,seatY,seatZ}=cabinDimensions(v.style),t=clamp(progress);
  const swing=ease(range(t,.04,.65)),step=ease(range(t,.38,1));
  const x=mix(mix(Math.abs(seatX)*seatSide,side*1.12,swing),side*1.82,step);
  const z=seatZ+.10*swing+.18*step;
  place(actor,v,x,z,seatY*(1-ease(range(t,.36,.89))),side*(1.18*swing-.65*step),'unboard',t);
  actor.doorSide=side;actor.passenger=seatSide===1;actor.doorReach=0;
}
const passageTime=1.48;
export function beginPassage(v,mode,person,companion,clear){
  const {seatZ}=cabinDimensions(v.style);
  function plan(actor,seatSide){
    for(const side of [seatSide,-seatSide]){
      const outside={x:1.82*side,z:seatZ+.28};
      const swing=[{x:1.39*side,z:seatZ+.22},outside,{x:1.98*side,z:seatZ+.19}];
      if(!clearRoute(v,swing,clear)||!clear(localToStreet(v,side*1.90,seatZ-.50)))continue;
      const approach=mode==='enter'?approachRoute(v,actor,outside,clear):null;
      if(mode==='enter'&&!approach)continue;
      return {side,seatSide,delay:0,...approach};
    }
  }
  const driver=plan(person,-1);if(!driver)return null;
  const passenger=companion&&plan(companion,1);
  if(companion&&!passenger)return null;
  if(passenger&&passenger.side===driver.side){
    // Only one side is accessible. Leave the near seat first and enter the
    // far seat first, so the actors cross the bench one at a time.
    const near=driver.side===driver.seatSide?driver:passenger;
    const far=near===driver?passenger:driver;
    (mode==='exit'?far:near).delay=passageTime+.16;
  }
  return {mode,primary:driver,passenger,elapsed:0,doorAngle:0,rightDoorAngle:0,
    start:{x:person.x,z:person.z,a:person.a}};
}
export function animatePassage(v,state,actor,partner,dt){
  state.elapsed+=dt;state.doorAngle=state.rightDoorAngle=0;
  const exiting=state.mode==='exit';
  function play(plan,p){
    const approach=exiting?0:plan.approach;
    if(!exiting&&state.elapsed<approach){walkRoute(v,p,plan,state.elapsed);return false}
    const t=state.elapsed-plan.delay-approach;
    const progress=range(t,.24,1.18),turn=exiting?progress:1-progress;
    doorPassage(v,p,turn,plan.side,plan.seatSide);
    p.doorReach=Math.sin(Math.PI*range(t,.0,.44))+.72*Math.sin(Math.PI*range(t,1.08,passageTime));
    const angle=1.15*ease(range(t,.01,.37))*(1-ease(range(t,1.11,passageTime)));
    const key=plan.side<0?'doorAngle':'rightDoorAngle';state[key]=Math.max(state[key],angle);
    // Stand clear of the second occupant if the opposite door is blocked.
    if(exiting&&state.passenger?.side===state.primary.side&&plan.delay===0&&t>1.18){
      const clear=ease(range(t,1.18,1.68));
      Object.assign(p,localToStreet(v,plan.side*1.82,cabinDimensions(v.style).seatZ+.28+.83*clear));
    }
    return t>=passageTime;
  }
  const finished=play(state.primary,actor),other=state.passenger?play(state.passenger,partner):true;
  return finished&&other;
}
