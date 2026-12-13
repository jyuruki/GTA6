import {advanceSwim,shorePace,swimGlide,swimPace,walkingBottom} from './swimming.js';
import {trackStride} from './locomotion.js';

const separation=1.23;
const distance=(p,q)=>Math.hypot(q.x-p.x,q.z-p.z);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));

export function raceTime(seconds){
  const ticks=Math.round(seconds*100);
  return Math.floor(ticks/6000)+':'+String(Math.floor(ticks/100)%60).padStart(2,'0')+
    '.'+String(ticks%100).padStart(2,'0');
}

export function standards(station){
  const d=station.distance;
  return [Math.round(d/2.24*10)/10,Math.round(d/1.86*10)/10,Math.round(d/1.46*10)/10];
}
export const medalNames=['Finish','Bronze','Silver','Gold'];
export function medal(station,time){
  return standards(station).reduce((n,v)=>n+Number(v>=time),0);
}

// Gate local X is the course tangent. A split counts at the interpolated
// crossing of the rope between two posts. A swimmer who misses one can
// come back through it without having to restart the event.
export function crossGate(g,previous,p){
  const c=Math.cos(g.a),s=Math.sin(g.a);
  const x0=previous.x-g.x,z0=previous.z-g.z,x=p.x-g.x,z=p.z-g.z;
  const a=x0*c+z0*s,b=x*c+z*s;
  if(a*b>0||Math.abs(a-b)<1e-9)return;
  const t=clamp(a/(a-b),0,1);
  const side=(z0+t*(z-z0))*c-(x0+t*(x-x0))*s;
  if(Math.abs(side)<=g.r-.31)return t;
}

function incoming(p,q){return Math.atan2(q.z-p.z,q.x-p.x)}
export function gateAim(g,last,side=0){
  const heading=incoming(last,g),dx=Math.cos(heading),dz=Math.sin(heading);
  // Give the swimmer a short follow-through beyond the line. A turn in
  // place at the exact centre can otherwise fall short of the timing beam.
  const sign=Math.cos(heading-g.a)<0?-1:1;
  return {x:g.x+.563*dx-side*sign*Math.sin(g.a),z:g.z+.563*dz+side*sign*Math.cos(g.a)};
}

export function courseStatus(station,next,p){
  const gates=station.gates,gate=gates[next];
  const last=gates[next-1]||station.apron;
  const a=incoming(last,gate),dx=gate.x-p.x,dz=gate.z-p.z;
  const offset=dx*Math.sin(a)-dz*Math.cos(a);
  const projected=dx*Math.cos(a)+dz*Math.sin(a);
  const reach=Math.hypot(dx,dz);
  const crossed=(Math.cos(gate.a)*dx+Math.sin(gate.a)*dz)*Math.sign(Math.cos(gate.a-a))<-.27;
  return {gate,reach,heading:Math.atan2(dx,-dz),offset,missed:crossed,
    remaining:station.distance-gate.distance+reach,
    backtrack:projected< -2||Math.abs(offset)>7};
}

// A full kick lasts about ten seconds. Easing off a stroke before
// empty keeps normal cruise speed. Spent swimmers must coast for breath
// before they can accelerate again. The rest of the ocean stays free.
export function effort(body,dt,afloat,push,moving){
  if(afloat<.35)return {sprint:push,factor:1};
  const fast=push&&!body.wind&&moving;
  const delta=fast?-1:moving?(body.wind?.98:1.12):1.83;
  const factor=body.wind?.795:1;
  body.kick=clamp(body.kick+delta*dt/9.5,0,1);
  if(!body.kick)body.wind=true;
  if(body.wind&&body.kick>=.53)body.wind=false;
  return {sprint:fast,factor};
}

export function courseAim(station,next,p,side=0,returning=courseStatus(station,next,p).missed){
  const {gates,apron}=station;
  const gate=gates[next],last=gates[next-1]||apron;
  if(returning){
    const a=incoming(last,gate);
    return {x:gate.x-.89*Math.cos(a),z:gate.z-.89*Math.sin(a)};
  }
  return gateAim(gate,last,side);
}

function racer(station,side){
  const {x,z,a}=station.apron;
  return {x,z:z+side,a,walk:0,speed:0};
}

// Use the same glide, turning radius, shoulder roll and shallow-water
// gait as the player. The other lead keeps to the right of each leg.
export function createPacer(world,station,identity,blocked){
  const p={...racer(station,separation),...identity};
  const floor=walkingBottom(world);
  const {gates}=station;
  const times=[],body={kick:1,wind:false};
  let next=0,finish=null,returning=false;
  function update(dt,time){
    if(time<.31||finish!=null){
      if(p.walk||p.speed)trackStride(p,dt,0,p.a,floor(p));
      return;
    }
    const gate=gates[next];
    const previous={x:p.x,z:p.z};
    returning||=courseStatus(station,next,p).missed;
    const aim=courseAim(station,next,p,separation,returning);
    const heading=Math.atan2(aim.x-p.x,p.z-aim.z);
    const wet=p.swim;
    const burst=time<3.1||next>=gates.length-2||Math.sin(.561*time+station.number)>.047;
    const {sprint:push,factor}=effort(body,dt,wet?.afloat||0,burst,true);
    const pace=wet?swimPace(p,push,false)*factor:shorePace(world,p,push?7.58:3.86,push,false);
    const glide=wet&&swimGlide(p,wet,dt,heading,pace*(.972+.024*Math.sin(time*1.613)));
    const angle=glide?glide.travel:heading,d=(glide?glide.speed:pace)*dt;
    const dx=d*Math.sin(angle),dz=-d*Math.cos(angle);
    const step={x:p.x+dx,z:p.z+dz};
    if(!blocked(step,.34)){
      p.x=step.x;p.z=step.z;
    }else{
      if(!blocked({x:step.x,z:p.z},.34))p.x=step.x;
      if(!blocked({x:p.x,z:step.z},.34))p.z=step.z;
    }
    const angleChange=Math.atan2(Math.sin(heading-p.a),Math.cos(heading-p.a));
    p.a=glide?glide.facing:p.a+angleChange*Math.min(1,dt*12);
    const length=distance(previous,p);
    if(world.ground(p.x,p.z)==='water')advanceSwim(p,world,dt,length,push);
    else if(wet){delete p.swim;p.swimming=false}
    trackStride(p,dt,length,angle,floor(p));
    if(p.swim)p.swim.step=p.walk;
    const fraction=crossGate(gate,previous,p);
    if(fraction!=null){
      returning=false;
      times.push(time-(1-fraction)*dt);
      if(++next===gates.length)finish=times.at(-1);
    }
  }
  // Advance on a fixed clock, including on the first tick after loading.
  // A racing opponent then reaches each gate at the same instant on a
  // phone, desktop, or a spectator view with a different refresh rate.
  let step=0;
  function advance(dt,time){
    for(const limit=Math.floor(time*60+1e-7);step<limit&&!finish;){
      update(1/60,++step/60);
    }
    if(finish&&p.speed)trackStride(p,dt,0,p.a,floor(p));
  }
  return {actor:p,update:advance,times,get next(){return next},get finish(){return finish}};
}

export function startPoint(station,versus){
  return racer(station,versus?-separation:0);
}
