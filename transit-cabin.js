import {placeInCoach,coachSurface} from './coach-light.js';
import {breezeLayout} from './breeze-model.js';

// A passenger's position follows the same clock and vehicle transform as
// the doors. All times here are timetable minutes, including past midnight.
const clamp=x=>Math.min(1,Math.max(0,x));
const step=(x,a,b)=>clamp((x-a)/(b-a));
const ease=t=>t*t*(3-2*t);
const mix=(a,b,t)=>a+(b-a)*t;
const colors=['#549489','#d58271','#b3925a','#45627a','#72844e','#bca99e','#985244'];
const quarter=Math.PI/2;
export function coachPoint(unit,x,z){
  const c=Math.cos(unit.a),s=Math.sin(unit.a);
  return {x:unit.x+c*x-s*z,z:unit.z+s*x+c*z};
}
const deck=v=>v.y+(v.kind==='rail'?.606:.326);
function sitting(v,who,x,z,a=0,progress=1,offset=0){
  return {...who,...coachPoint(v,x,z),a:v.a+a,pose:'ride',sitProgress:progress,
    y:-.029*progress+offset,seatFloor:deck(v),walk:0,speed:0,carriage:true};
}

function operator(v){
  const rail=v.kind==='rail',L=rail?5.65:4.74;
  const rim=rail?{radius:.419,y:.806,z:-.393,up:0,rake:0}:
    {radius:.267,y:.636,z:-.305,up:.142,rake:.225};
  return {id:'operator/'+v.id,role:'dispatcher',color:rail?'#3b656b':'#486582',
    ...coachPoint(v,-.574,-L+1.263),a:v.a,seatFloor:deck(v),y:.17,
    pose:'drive',walk:0,speed:0,carriage:true,rim};
}

const hourOf=time=>((time%1440)+1440)%1440/60;
const opens=leave=>hourOf(leave)<5?12:24.9;
export function railQueueSize(stop,leave,clock){
  const hour=hourOf(leave);
  if(leave-clock>opens(leave))return 0;
  return hour>=6&&hour<10||hour>=16&&hour<19?3:2;
}
function commuter(stop,service,i){
  return {id:'platform/'+stop.id+'/'+service.id+'/'+i,color:colors[(i+stop.name.length)%colors.length]};
}

// The door's jambs are at z = ±3.05 ± .621. Cross the threshold straight
// on. Turn toward the seat only after clearing the inner stanchion.
function railStep(v,x){
  // Raised tactile blocks line the platform. Lift both shoes across
  // their full width, including the toe ahead of a planted ankle.
  return deck(v)+.039*ease(step(x,.81,1.27))*(1-ease(step(x,2.23,2.53)));
}
export function boarding(v,stop,service,index,wait,leave){
  const who=commuter(stop,service,index),end=index===1?-1:1;
  const start=[3.19,4.06,2.43][index];
  const t=start-wait,d=3.05*end,side=index===2?1:-1;
  const queueZ=d+end*(index===2?1.25:.578);
  const queueX=2.53;
  const crossing=step(t,index===2?.58:.35,1.99),turn=step(t,1.87,2.32),aisle=step(t,1.92,3.07);
  const settle=ease(step(t,3.02,3.89));
  const targetZ=end*1.731;
  let x=mix(queueX,.133*side,crossing);
  let z=mix(mix(queueZ,d,ease(step(t,0,index===2?.89:.53))),targetZ,aisle);
  const forward=end>0?0:-Math.PI;
  const face=mix(-quarter,forward,(index===2?.925:.75)*(1-ease(step(t,.26,index===2?.81:.59))));
  if(t<0&&leave!=null){
    // The person walking furthest emerges from the lift first. The
    // shorter queue forms behind them, with room at the other jamb.
    const age=opens(leave)-wait-[1.66,.531,0][index];
    if(age<0)return null;
    const at=index===2?4.083:3.691;
    if(age<at+.42){
      const through=step(age,0,1.416),along=step(age,1.229,at);
      x=mix(4.731,queueX,through);
      z=mix(.349*end,queueZ,along);
      const towards=end>0?-Math.PI:0;
      const yaw=mix(-quarter,towards,ease(step(age,1.026,1.621)));
      const turn=mix(yaw,face,ease(step(age,at-.35,at+.42)));
      const gait=ease(step(age,.02,.38))*(1-ease(step(age,at-.15,at+.39)));
      return {...who,...coachPoint(v,x,z),a:v.a+turn,y:deck(v),groundY:deck(v),
        walk:age*5.583+.61,speed:1.78,gaitBlend:gait,pose:'walk',carriage:false};
    }
  }
  let a=mix(face,forward,ease(turn));
  if(t>2.7){
    const pivot=ease(step(t,2.7,3.19));
    a=mix(a,-side*quarter-(end<0&&side<0?Math.PI*2:0),pivot);
    x=mix(x,.486*side,pivot);
  }
  if(t>=3.05)return sitting(v,who,mix(x,side*.871,settle),z,a,settle);
  const walking=t>0;
  const h=railStep(v,x);
  return {...who,...coachPoint(v,x,z),a:v.a+a,y:h,groundY:h,
    walk:walking?t*6.3+.43:0,speed:walking?1.82:0,
    pose:walking?'walk':index===1||wait<7?'watch':'phone',carriage:t>.38};
}

// Begin standing while the train brakes. Two separate vestibules let
// alighting passengers pass the queues before the next group steps in.
export function alighting(v,stop,service,index,elapsed){
  const who=commuter(stop,service,index),end=index===1?-1:1,side=index===2?1:-1;
  const t=elapsed-(index===2?1.016:0),rise=ease(step(t,-2.62,-1.72));
  const z0=1.731*end;
  if(t< -1.72)return sitting(v,who,side*mix(.871,.413,rise),z0,-side*quarter,1-rise);
  const approach=step(t,-1.61,index===2?.28:-.19),leaving=step(t,.31,1.79);
  const walk=step(t,1.72,3.86),through=step(t,3.64,4.936);
  if(through>=1)return null;
  const z=mix(mix(z0,3.05*end,approach),.349*end,walk);
  const lane=mix(.413*side,.084*side,ease(step(t,-1.72,-1.21)));
  const center=mix(lane,.313,ease(step(t,-.94,-.31)));
  const x=mix(center,2.294,leaving)+2.469*through;
  const dir=end>0?Math.PI:0;
  const from=dir+Math.atan2(Math.sin(-side*quarter-dir),Math.cos(-side*quarter-dir));
  let a=mix(mix(from,dir,ease(step(t,-1.72,-1.23))),quarter,ease(step(t,-.47,.12)));
  a=mix(a,end>0?0:Math.PI,ease(step(t,1.51,1.94)));
  a=mix(a,quarter,ease(step(t,3.66,4.07)));
  const walking=index===2||t<-.15||t>.31;
  const h=railStep(v,x);
  return {...who,...coachPoint(v,x,z),a:v.a+a,y:h,groundY:h,
    walk:walking?t*6.34+.1:0,speed:walking?1.76:0,pose:walking?'walk':'watch',carriage:t<1.6};
}

// The timetable supplies a curb for each direction. Inbound riders use
// the front step. Outbound riders leave by the rear vestibule. Neither
// group has to cross a traffic lane to reach the bus.
const frontSeat=[-.828,-1.22];
// Contact centres in coach coordinates. The third landing is on the
// retractable tread, well outside the sill. Reverse the order for exits.
const stepsIn=[3.407,2.812,2.168,1.631,1.036,.529,.035];
const stepsOut=[.022,.501,.969,1.592,2.123,2.775,3.371];
function footprints(v,x,z,enter,ground){
  const path=enter?stepsIn:stepsOut,dir=enter?-1:1;
  const street=v.y-.027;
  function contact(j){
    const u=path[j];
    if(u<1.3)return deck(v);
    if(u<1.81)return v.y+.181;
    if(!ground||u<2.345)return street;
    const a=coachPoint(v,u+.159,z);
    return ground(a.x,a.z);
  }
  return stepCycle(path,dir,x,contact);
}

function stepCycle(path,dir,x,contact){
  const n=path.length-1;
  let i=0;
  while(i<n-1&&dir*(x-path[i+1])>0)i++;
  const t=i+step(x,path[i],path[i+1]);
  const plant=Math.round(t),f=step(t,Math.max(0,plant-.5),Math.min(n,plant+.5));
  const previous=Math.max(0,plant-1),next=Math.min(n,plant+1);
  const lo=contact(previous),hi=contact(next),h=contact(plant);
  const planted=[h,dir*(x-path[plant])];
  const apex=Math.max(lo,h,hi)+.116;
  // Raise the toe before moving it horizontally. Hold it above the
  // intermediate riser until the heel clears when descending.
  const y=f<.47?mix(lo,apex,ease(f/.47)):mix(apex,hi,ease((f-.47)/.53));
  const u=mix(path[previous],path[next],ease(step(f,lo<hi?.17:0,hi<lo?.747:1)));
  const swing=[y,dir*(x-u)];
  const support=mix(Math.min(lo,h),Math.min(h,hi),ease(f))-.079+.024*Math.sin(f*Math.PI);
  const weight=ease(step(t,.02,.36))*ease(step(n-t,.08,.9));
  return {feet:plant%2?[swing,planted]:[planted,swing],support,weight,t};
}

function footpath(v,who,x,z,a,t,ground,walking,steps){
  const at=coachPoint(v,x,z);
  // Step off the pavement, then up onto the two tread plates. Use the
  // actual sidewalk elevation on both sides of every street.
  const level=deck(v),road=v.y-.027;
  const h=x<1.81?mix(road,level,ease(step(x,1.81,1.18))):ground?.(at.x,at.z)??road;
  const treads=steps?footprints(v,x,z,steps>0,ground):null;
  return {...who,...at,a:v.a+a,y:h-road,groundY:h,speed:walking?1.89:0,treads,
    carriage:x<1.77,walk:treads?treads.t*Math.PI+.2:walking?t*6.21+.2:0,
    pose:walking?'walk':t< -2?'phone':'watch'};
}
export function busBoarding(v,stop,s,wait,ground){
  const who=commuter(stop,s,0),t=5.31-wait;
  const threshold=step(t,0,2.08),aisle=step(t,2.07,3.92);
  const sidestep=ease(step(t,3.71,4.34)),sit=ease(step(t,4.31,5.32));
  const [u,back]=frontSeat;
  const x=mix(mix(3.407,.035,threshold),-.413,sidestep);
  const z=mix(-3.65,back,aisle);
  // Walk up the aisle, look across to the empty seat and pivot.
  const face=mix(-quarter,-Math.PI,ease(step(t,1.77,2.28)));
  const a=mix(face,0,ease(step(t,3.53,4.37)));
  if(t>=4.31)return sitting(v,who,mix(x,u,sit),z,a,sit);
  return footpath(v,who,x,z,a,t,ground,t>0,threshold>0&&threshold<1?1:0);
}
function busExit(v,stop,s,t,ground){
  if(t>5.97)return null;
  const who=commuter(stop,s,0),[u,back]=frontSeat;
  const stand=ease(step(t,-3.56,-2.79));
  if(t< -2.79)return sitting(v,who,mix(u,-.405,stand),back,0,1-stand);
  const lane=ease(step(t,-2.79,-2.09)),aisle=step(t,-2.17,-.14);
  const door=step(t,.21,2.68),clear=step(t,2.68,5.97);
  // Keep to the curb side of the signposts beyond the rear door.
  const x=mix(mix(-.405,.022,lane),3.371,door)-.283*ease(clear);
  const z=mix(back,1.31,aisle)+clear*3.28;
  const turn=mix(0,Math.PI,ease(step(t,-2.79,-1.93)));
  const face=mix(turn,quarter,ease(step(t,-.4,.21)));
  const a=mix(face,Math.PI+.11,ease(step(t,2.49,2.92)));
  return footpath(v,who,x,z,a,t+3,ground,t<-.14||t>.21,door>0&&door<1?-1:0);
}

function localCoach(v,table,time,add,ground){
  const service=table.services.find(s=>s.id===v.id),i=v.stopIndex;
  const here=service.calls[i],age=time-v.start-here.arrive;
  if(i>0&&age<6)add(busExit(v,service.calls[i-1].stop,service,age,ground));
  if(i+1<service.calls.length){
    const until=time-v.start-service.calls[i+1].arrive;
    add(until>=-3.56?busExit(v,here.stop,service,until,ground):
      busBoarding(v,here.stop,service,here.leave+v.start-time,ground));
  }
  // Through passengers occupy a different set of seats from those
  // getting on and off. Reserve the front-right seat for the player.
  const seats=[[.814,.321],[-.82,1.109],[.592,3.965]];
  const hour=hourOf(v.start);
  const n=hour<5?0:hour<10||hour>16&&hour<19?3:2;
  for(let i=0;i<n;i++){
    const [x,z]=seats[i],id='commuter/'+v.id+'/'+i;
    add(sitting(v,{id,color:colors[(i*3+Number(v.id[0]))%colors.length]},x,z));
  }
}

// The door centre, tread and seat live in the same coordinates as the
// animated mesh. Reverse the planted sequence for the trip to the curb.
export function breezeBoarding(v,who,stop,age,exit,ground){
  const [seatX,seatZ]=breezeLayout.seats[0];
  const dir=exit?1:-1,door=breezeLayout.door;
  const start=(stop.x-v.x)*Math.cos(v.a)+(stop.z-v.z)*Math.sin(v.a);
  const delay=start>3.72?.66:0;
  const cross=step(age,1.36,5.04+delay),turn=ease(step(age,5.04+delay,5.91+delay));
  const sit=ease(step(age,5.91+delay,7.46+delay));
  const x=mix(mix(start,.045,cross),-.265,turn),z=mix(door,seatZ,turn);
  const yaw=dir*quarter*(1-turn);
  if(turn>=1)return sitting(v,who,mix(x,seatX,sit),z,0,sit);
  const path=[start];
  if(delay)path.push(3.424);
  path.push(2.923,2.381,1.863,1.368,.866,.428,.045);
  if(exit)path.reverse();
  function sidewalk(u){
    const q=coachPoint(v,u,door);
    const h=ground?.(q.x,q.z)??v.y-.039;
    // Undo the parked vehicle's slope before fitting this stance foot.
    if(!v.tilt)return u<=start-1.80?Math.max(h,v.y-.004):h;
    return v.y+(h-v.y-v.tilt[1]*(q.x-v.x)-v.tilt[7]*(q.z-v.z))/v.tilt[4];
  }
  const contact=i=>{
    const s=path[i];
    if(s<1.08)return v.y+.335;
    if(s<1.61)return v.y+.231;
    return sidewalk(s);
  };
  const treads=cross>0&&cross<1?stepCycle(path,dir,x,contact):null;
  const h=x>=1.88?sidewalk(x):mix(sidewalk(1.88),deck(v),ease(step(x,1.88,.94)));
  const at=coachPoint(v,x,z),walking=cross>0;
  return {...who,...at,a:v.a+yaw,y:0,groundY:h,seatFloor:h,carriage:x<1.78,
    treads,pose:walking?'walk':'watch',gaitBlend:treads?1:.18*4*turn*(1-turn),
    walk:treads?treads.t*Math.PI+.2:0,speed:treads?1.31:0};
}

function breezeCrew(v,time,add,hero,ground){
  const [x,z,rise]=breezeLayout.pilot;
  const rim={radius:.267,y:.636,z:-.305,up:.142,rake:.225};
  add({id:'operator/'+v.id,role:'dispatcher',color:'#376461',a:v.a,
    ...coachPoint(v,x,z),seatFloor:deck(v),y:rise,steer:v.steer,pose:'drive',walk:0,speed:0,carriage:true,rim});
  const hour=hourOf(v.start);
  const count=hour<5?1:hour>=7&&hour<10||hour>=16&&hour<19?4:2;
  for(let i=0;i<count;i++){
    const [sx,sz,h]=breezeLayout.seats[[2,1,5,3][i]];
    const who={id:'guest/'+v.id+'/'+i,color:colors[(i*3+v.id.length)%colors.length],seatRise:h};
    add(sitting(v,who,sx,sz,0,1,h));
  }
  if(!hero)return;
  if(!v.waiting){add(sitting(v,hero,...breezeLayout.seats[0]));return}
  const exit=v.stopIndex===1;
  add(breezeBoarding(v,hero,v.here,exit?v.until-time:time-v.start,exit,ground));
}

export function breezeQueue(list,network,eye,time){
  for(const p of network.local){
    const s=p.shelter;
    if(Math.abs(s.x-eye.x)>44||Math.abs(s.z-eye.z)>44)continue;
    const seed=Number(p.code.slice(1));
    const n=Math.floor(((time+seed*19)%1440)/91);
    const count=hourOf(time)<5?(seed%4===0?1:0):[1,0,2,1,1,2][(seed+n)%6];
    for(let i=0;i<count;i++){
      const u=s.trail?.137:.184,z=s.trail?[.216,.91][(seed+i)%2]:[-.79,-.116,.63,1.28][(seed+i*2)%4];
      list.push({x:s.x-u*s.dz-z*s.dx,z:s.z+u*s.dx-z*s.dz,a:p.a-quarter,
        id:'shelter/'+p.code+'/'+i,color:colors[(seed+i*3)%colors.length],seatFloor:s.y+(s.trail?.0825:.171),
        y:s.trail?-.029:-.055,sitProgress:1,pose:'ride',walk:0,speed:0});
    }
  }
}

function sameRun(j,v){
  return j&&j.unit.id===v.id&&Math.abs(v.start-j.unit.start)<.001;
}
function nearEye(cam,p,v){
  if(!cam.inCoach)return false;
  const y=(p.seatFloor||0)+(p.y||0)+(p.pose==='walk'?1.62:1.29);
  const [x,h,z]=coachSurface(v,[p.x,y,p.z]);
  return (cam.x-x)**2+(cam.z-z)**2+(cam.y-h)**2<.207;
}
export function cabinPeople(list,units,eye,time,table,journey,hero,ground){
  for(const v of units){
    const occupied=sameRun(journey,v);
    const distance=(v.x-eye.x)**2+(v.z-eye.z)**2;
    if(!occupied&&distance>46*46)continue;
    const rail=v.kind==='rail';
    const add=p=>{if(p&&!nearEye(eye,p,v))list.push(placeInCoach(p,v))};
    if(v.shuttle){
      breezeCrew(v,time,add,occupied?hero:null,ground);
      continue;
    }
    add(operator(v));
    if(!occupied&&distance>32*32)continue;
    if(rail){
      const service=table.services.find(s=>s.id===v.id);
      const call=v.stopIndex;
      // The previous cohort stands up ahead of this stop and leaves.
      // Its seats are free before the next cohort can reach them.
      for(let j=Math.max(0,call-1);j<=call&&j+1<service.calls.length;j++){
        const {stop,leave}=service.calls[j],departure=leave+v.start;
        const elapsed=time-(service.calls[j+1].arrive+v.start);
        if(elapsed>6||time<departure-6)continue;
        const count=railQueueSize(stop,departure,time);
        for(let i=0;i<count;i++)add(elapsed< -2.62?
          boarding(v,stop,service,i,departure-time):alighting(v,stop,service,i,elapsed));
      }
    }else localCoach(v,table,time,add,ground);
    if(occupied&&hero)add(rail?sitting(v,hero,.871,-1.154,-quarter):sitting(v,hero,.822,-1.22));
  }
}
