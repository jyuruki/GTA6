import {stridePhase} from './locomotion.js';
// A responder keeps the same actor and assigned cruiser from the door crossing
// until they are seated again. All street movement uses a pedestrian-sized body.
import {cabinDimensions,driverIdentity,localToStreet} from './vehicle-cabin.js';
import {saveReaction,loadReaction} from './street-life.js';
import {doorPassage} from './vehicle-boarding.js';
import {tickPoliceFire,restoreFire} from './police-fire.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const heading=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z);
const clamp=(n,max=1)=>Math.max(0,Math.min(max,n));
const point=p=>({x:p.x,z:p.z});
const valid=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z);
const swingTime=1.38;
const phaseNames=['exit','pursue','search','regroup','enter','post'];

export function createFootPatrol(world,spatial,fleet,rosterChanged,clock=()=>0){
  const roster=new Map();
  const actors=()=>Array.from(roster.values(),f=>f.actor);
  const homes=()=>[...(world.policeStations||[]),...(world.venues||[]).filter(v=>v.type==='police')];
  function clear(p){
    const b=world.bounds,r=.29;
    if(p.x<b.minX+r||p.x>b.maxX-r||p.z<b.minZ+r||p.z>b.maxZ-r||
      world.ground(p.x,p.z)==='water'||spatial.hit(p,r)||world.roomWalkable?.(p)===false)return false;
    return !fleet.some(v=>Math.abs(v.x-p.x)<5.8&&Math.abs(v.z-p.z)<5.8&&(v.y||0)<2&&spatial.touchesVehicle(p,r,v));
  }
  function segment(a,b){
    const n=Math.ceil(distance(a,b)/.48);
    for(let i=1;i<=n;i++)if(!clear({x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n}))return false;
    return true;
  }
  // Direct paths are common. Near stopped cars or buildings, search a small
  // eight-connected street grid; every step includes diagonal clearance.
  function route(a,goal){
    const scale=Math.min(1,18/(distance(a,goal)||1));
    const end={x:a.x+(goal.x-a.x)*scale,z:a.z+(goal.z-a.z)*scale};
    if(segment(a,end))return [end];
    const start={...point(a),i:0,j:0,g:0,h:distance(a,end)};
    const open=[start],costs=new Map([['0,0',0]]);let closest=start;
    for(let count=0;open.length&&count<320;count++){
      let k=0;for(let i=1;i<open.length;i++)if(open[i].g+open[i].h<open[k].g+open[k].h)k=i;
      const n=open.splice(k,1)[0];
      if(n.g>costs.get(n.i+','+n.j))continue;
      if(n.h<closest.h)closest=n;
      if(n.h<1.7&&segment(n,end)){closest={...end,parent:n};break}
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
        if(!i&&!j)continue;
        const ni=n.i+i,nj=n.j+j,g=n.g+Math.hypot(i,j)*1.15,key=ni+','+nj;
        if(Math.abs(ni)>21||Math.abs(nj)>21||g>=(costs.get(key)??Infinity))continue;
        const q={x:a.x+ni*1.15,z:a.z+nj*1.15};
        if(!segment(n,q))continue;
        costs.set(key,g);open.push({...q,i:ni,j:nj,g,h:distance(q,end),parent:n});
      }
    }
    const path=[];for(let n=closest;n.parent;n=n.parent)path.push(point(n));
    return path.reverse();
  }
  function walk(f,goal,dt,speed,stop){
    const p=f.actor;
    if(distance(p,goal)<=stop){p.walk=0;p.speed=0;return true}
    f.navTime-=dt;f.repathCooldown=Math.max(0,(f.repathCooldown||0)-dt);
    if(!f.goal||distance(f.goal,goal)>1.4&&f.repathCooldown<=0||f.navTime<=0||(!f.path?.length&&f.navTime<.5)){
      f.repathCooldown=.35;
      f.path=route(p,goal);f.navTime=f.path.length?1.9:.95;f.goal=point(goal);
    }
    const next=f.path?.[0];
    if(!next){p.walk=p.speed=0;return false}
    const d=distance(p,next),step=Math.min(d,dt*speed,Math.max(0,distance(p,goal)-stop));
    if(d<.09){f.path.shift();return false}
    const x=p.x+(next.x-p.x)*step/d,z=p.z+(next.z-p.z)*step/d;
    if(!clear({x,z})){f.path=[];f.navTime=1.1;p.walk=p.speed=0;return false}
    const angle=heading(p,next),delta=Math.atan2(Math.sin(angle-p.a),Math.cos(angle-p.a));
    p.a+=Math.max(-7*dt,Math.min(7*dt,delta));p.x=x;p.z=z;p.speed=step/dt;
    p.walk=stridePhase(p.walk||.001,step,p.speed);
    if(d-step<.09)f.path.shift();
    return distance(p,goal)<=stop+.016;
  }
  function door(v,side){
    return localToStreet(v,side*1.82,cabinDimensions(v.style).seatZ+.28);
  }
  function doorClear(v,side){
    const z=cabinDimensions(v.style).seatZ;
    return segment(localToStreet(v,side*1.38,z+.20),door(v,side))&&clear(localToStreet(v,side*1.95,z-.5));
  }
  function poseDoor(f){
    const t=clamp(f.elapsed/swingTime);
    const swing=clamp(t/.24)*clamp((1-t)/.22);
    const angle=1.10*swing*swing*(3-2*swing);
    f.doorAngle=f.side<0?angle:0;f.rightDoorAngle=f.side>0?angle:0;
    const travel=clamp((t-.14)/.69);
    doorPassage(f.car,f.actor,f.phase==='exit'?travel:1-travel,f.side,f.passenger?1:-1);
  }
  function begin(v){
    if(roster.has(v.postId))return false;
    const side=[-1,1].find(s=>doorClear(v,s));
    if(!side)return false;
    function dismount(passenger,exitSide,delay=0){
      const id=v.postId+(passenger?'-observer':''),condition=passenger?v.passengerCondition:v.officerCondition;
      const actor={...driverIdentity(v,passenger),health:condition?.health??100,blood:condition?.blood,dutyOfficer:true,responding:true};
      const f={id,car:v,passenger,side:exitSide,engaged:true,phase:'exit',elapsed:-delay,actor,navTime:0};
      roster.set(id,f);v[passenger?'passengerOnFoot':'officerOnFoot']=f;poseDoor(f);
    }
    dismount(false,side);
    if(v.livery==='swat'&&!v.passengerOnFoot){
      const separate=doorClear(v,-side);
      dismount(true,separate?-side:side,separate?0:swingTime+.40);
    }
    v.speed=0;v.braking=true;v.maneuver=null;v.detour=null;rosterChanged();return true;
  }
  function setPhase(f,phase){
    if(f.phase===phase)return;
    f.phase=phase;f.elapsed=0;f.path=null;f.navTime=0;f.goal=null;
    f.actor.pose='idle';f.actor.walk=0;f.actor.speed=0;f.actor.actionT=0;
  }
  function returnGoal(f){
    if(f.car){
      if(!doorClear(f.car,f.side)&&doorClear(f.car,-f.side))f.side=-f.side;
      return door(f.car,f.side);
    }
    if(!f.home){
      const station=homes().map(s=>s.door||s.road).filter(valid).sort((a,b)=>distance(f.actor,a)-distance(f.actor,b))[0];
      f.home=station||point(f.actor);
    }
    return f.home;
  }
  function take(v){
    let taken=false;
    for(const seat of ['officerOnFoot','passengerOnFoot']){
      const f=v[seat];if(!f)continue;
      f.car=null;delete v[seat];setPhase(f,'pursue');taken=true;
    }
    return taken;
  }
  function snap(){
    return Array.from(roster.values(),f=>({id:f.id,assigned:!!f.car,post:f.car?.postId,passenger:!!f.passenger,swat:!!f.actor.swat,engaged:f.engaged,side:f.side,phase:f.phase,elapsed:f.elapsed,
      home:f.home,fire:f.fire,actor:{...point(f.actor),a:f.actor.a,id:f.actor.id,color:f.actor.color,walk:f.actor.walk,
        health:f.actor.health,incapacitated:f.actor.incapacitated,blood:f.actor.blood,reaction:saveReaction(f.actor.duel,clock()),speed:f.actor.speed,fallen:f.actor.fallen,pose:f.actor.pose,actionT:f.actor.actionT,y:f.actor.y}}));
  }
  function restore(records,units){
    for(const f of roster.values())if(f.car)delete f.car[f.passenger?'passengerOnFoot':'officerOnFoot'];
    roster.clear();
    for(const r of Array.isArray(records)?records:[]){
      if(!valid(r.actor)||typeof r.id!=='string'||!phaseNames.includes(r.phase))continue;
      const car=r.assigned?units.find(v=>v.postId===(r.post||r.id)):null;
      if(!car&&['enter','exit'].includes(r.phase))continue;
      const actor={...r.actor,duel:loadReaction(r.actor.reaction,clock()),a:Number(r.actor.a)||0,officer:true,swat:!!r.swat||car?.livery==='swat',dutyOfficer:true,responding:!!r.engaged};
      const f={id:r.id,passenger:!!r.passenger,phase:r.phase,fire:restoreFire(r.fire),side:r.side===1?1:-1,engaged:!!r.engaged,car,actor,elapsed:Math.max(-swingTime-.40,Math.min(1e5,r.elapsed||0)),home:valid(r.home)?r.home:null,navTime:0,doorAngle:0};
      roster.set(f.id,f);
      if(car){car[f.passenger?'passengerOnFoot':'officerOnFoot']=f;car.speed=0;car.braking=true;}
      if(f.phase==='enter'||f.phase==='exit')poseDoor(f);
    }
    rosterChanged();
  }
  function tick(f,dt,context,seated){
    const {stars,player,vehicle,seen,goal,armed}=context;
    if(!armed||!seen&&f.fire?.phase!=='cover'||f.actor.duel||f.actor.fallen){f.fire=null;delete f.actor.aimPitch}
    const p=f.actor,v=f.car;
    p.responding=stars>0;if(p.duel||p.incapacitated)return false;f.elapsed+=dt;
    if(f.phase==='exit'||f.phase==='enter'){
      poseDoor(f);
      if(f.elapsed>=swingTime){
        f.doorAngle=f.rightDoorAngle=0;
        if(f.phase==='enter'){v[f.passenger?'passengerCondition':'officerCondition']={health:p.health,blood:p.blood};roster.delete(f.id);delete v[f.passenger?'passengerOnFoot':'officerOnFoot'];seated(v);rosterChanged();}
        else setPhase(f,stars?'pursue':'regroup');
      }
      return false;
    }
    if(p.fallen>0){p.fallen=Math.max(0,p.fallen-dt);p.pose='idle';p.walk=p.speed=0;return false}
    if(stars&&seen){
      const retreatToCar=v&&vehicle&&Math.abs(vehicle.speed)>5&&distance(p,player)>22;
      setPhase(f,retreatToCar?'regroup':'pursue');
    }else if(!stars)setPhase(f,f.phase==='post'?'post':'regroup');
    else if(f.phase!=='regroup')setPhase(f,'search');
    if(f.phase==='post'){p.pose='watch';return false}
    if(f.phase==='regroup'){
      if(walk(f,returnGoal(f),dt,stars?3.8:1.55,v ? .14 : .8)){
        if(v)setPhase(f,'enter');else setPhase(f,'post');
      }
      return false;
    }
    if(!goal)return false;
    if(armed&&(seen||f.fire?.phase==='cover')){
      tickPoliceFire(f,dt,seen?context:{...context,player:goal},walk,clear);return false;
    }
    const target=seen&&vehicle?localToStreet(vehicle,-1.66,cabinDimensions(vehicle.style).seatZ):goal;
    const pace=seen?(distance(p,target)>5?4.6:2.1):1.75;
    const reach=seen?(vehicle ? .38 : 1.20):.8;
    const close=walk(f,target,dt,pace,reach);
    if(close){
      p.walk=p.speed=0;
      if(seen){p.a=heading(p,player);p.pose='restrain';p.actionT=clamp(f.elapsed/.65);return !vehicle||Math.abs(vehicle.speed)<1.4}
      p.pose='watch';p.a+=dt*.45;
    }else p.pose='idle';
    return false;
  }
  return {actors,roster,begin,tick,restore,snap,take};
}
