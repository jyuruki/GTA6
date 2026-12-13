import {stridePhase} from './locomotion.js';
import {cabinDimensions,doorFrame,seatAnchor,driverIdentity,localToStreet,streetToLocal} from './vehicle-cabin.js';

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
  actor.doorSide=side;actor.passenger=seatSide===1;
}
// Keep the existing gameplay window while sampling the authored motion.
const passageTime=2.03,crossingTime=.52,doorDuration=1.48;
export function beginPassage(v,mode,person,companion,clear){
  const {seatZ}=cabinDimensions(v.style);
  function plan(actor,seatSide){
    for(const side of [seatSide,-seatSide]){
      const outside={x:1.82*side,z:seatZ+.28};
      const swing=[{x:1.39*side,z:seatZ+.22},outside,{x:1.98*side,z:seatZ+.19}];
      if(!clearRoute(v,swing,clear)||!clear(localToStreet(v,side*1.90,seatZ-.50)))continue;
      const approach=mode==='enter'?approachRoute(v,actor,outside,clear):null;
      if(mode==='enter'&&!approach)continue;
      // Even at the door, leave time to face the handle before the pull.
      if(approach)approach.approach=Math.max(.19,approach.approach);
      return {side,seatSide,delay:0,startYaw:actor.a??v.a,...approach};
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
    if(mode==='exit')far.delay=doorDuration+.16;
    else near.delay=far.approach+doorDuration+.16;
  }
  return {mode,primary:driver,passenger,elapsed:0,doorAngle:0,rightDoorAngle:0,
    start:{x:person.x,z:person.z,a:person.a}};
}
export function animatePassage(v,state,actor,partner,dt,world){
  state.elapsed+=dt;state.doorAngle=state.rightDoorAngle=0;
  const exiting=state.mode==='exit',dimensions=cabinDimensions(v.style);
  function play(plan,p){
    p.doorContact=p.doorStep=p.doorSeat=null;
    const approach=exiting?0:plan.approach;
    if(!exiting&&state.elapsed<approach+plan.delay){
      const clock=Math.max(0,state.elapsed-plan.delay);
      walkRoute(v,p,plan,clock);
      const turn=ease(range(clock,Math.max(0,approach-.26),approach));
      const start=plan.startYaw??p.a;
      const align=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
      const facing=align(start,p.a,ease(range(clock,0,.16))*Math.min(1,plan.length/.36));
      p.a=align(facing,v.a-plan.side*1.064,turn);
      if(!clock)p.speed=0;
      return false;
    }
    const t=(state.elapsed-plan.delay-approach)*passageTime/doorDuration;
    const {side,seatSide}=plan,cross=side===seatSide?0:crossingTime;
    const phase=exiting?t-cross:passageTime-t,turn=range(phase,.142,1.454);
    const seat=cross?mix(seatSide,side,ease(range(phase,-cross,0))):side;
    doorPassage(v,p,turn,side,seat);
    p.passenger=seatSide===1;
    const angle=1.15*ease(range(phase,.18,.68))*(1-ease(range(phase,1.268,1.81)));
    const inner=ease(range(phase,0,.194))*(1-ease(range(phase,.334,.628)));
    const outer=ease(range(phase,1.333,1.657))*(1-ease(range(phase,1.805,passageTime)));
    const reach=inner+outer;
    // Step clear of the door's arc, follow it with the hips, then
    // settle back onto both feet. Entry follows the same path in reverse.
    if(phase>.39){
      const local=streetToLocal(v,p);
      const out=ease(range(phase,.924,1.36)),swing=ease(range(phase,1.448,1.808));
      const rest=ease(range(phase,1.823,passageTime)),arc=ease(range(phase,.968,1.403));
      const tall=dimensions.seatY>.2;
      const through=ease(range(phase,.39,.663))*(1-ease(range(phase,.831,1.095)));
      const {x,z}=localToStreet(v,
        mix(local.x,side*(2.045-.485*swing+.26*rest),out),
        mix(local.z-(dimensions.seatY<0?.103:.042)*through,(tall?.575:.515)-(.227+(tall?.06:0))*swing+(dimensions.seatZ-.008)*rest,arc));
      p.x=x;p.z=z;
      p.a=mix(p.a,v.a-side*(.61+.96*ease(range(phase,1.241,1.746))-.506*rest),ease(range(phase,.86,1.448)));
    }
    if(phase<.84){
      const anchor=p.doorSeat=seatAnchor(v,p,world,1-ease(range(phase,.25,.84)),seatSide<0);
      const time=phase+cross;
      anchor.near=1-ease(range(time,.207,.307));
      anchor.far=1-ease(range(time,.202,.51));
    }
    if(dimensions.seatY<0&&phase>.36&&phase<.76){
      p.doorSeat.duck=.158*ease(range(phase,.36,.513))*(1-ease(range(phase,.576,.76)));
    }
    if(phase>.102&&phase<passageTime){
      p.doorStep={...streetToLocal(v,p),a:p.a-v.a,side,time:phase,seat:dimensions,ground:world?.heightAt};
    }
    if(reach){
      const grip=doorFrame(v,p,world,side,angle,!!inner);
      const hill=Math.max(0,grip.slope);
      const bend=(dimensions.seatY>.2?.455:.62)+.655*hill;
      p.doorContact={...grip,weight:reach,angle,lean:outer*bend+inner*(.16+.35*angle)};
    }
    const key=plan.side<0?'doorAngle':'rightDoorAngle';state[key]=Math.max(state[key],angle);
    // Stand clear of the second occupant if the opposite door is blocked.
    if(exiting&&state.passenger?.side===state.primary.side&&plan.delay===0&&t>passageTime){
      const clear=ease(range(t,passageTime,passageTime+.46));
      Object.assign(p,localToStreet(v,plan.side*1.82,dimensions.seatZ+.28+1.04*clear));
    }
    return t>=passageTime+cross;
  }
  const finished=play(state.primary,actor),other=state.passenger?play(state.passenger,partner):true;
  return finished&&other;
}
