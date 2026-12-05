import {createManeuver} from './road-maneuver.js';
// Follow the road with the same steering wheel, accelerator and brakes as the player.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const angle=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z);
const turn=a=>Math.atan2(Math.sin(a),Math.cos(a));

function drivingLine(route,roadAt) {
  const points=[];
  for(const p of route){
    if(!points.length||dist(points.at(-1),p)>.35)points.push(p);
  }
  if(points.length<2)return [];
  const legs=points.slice(1).map((b,i)=>{
    const a=points[i],len=dist(a,b);
    const width=roadAt({x:(a.x+b.x)/2,z:(a.z+b.z)/2})?.w||9;
    return {rx:(a.z-b.z)/len,rz:(b.x-a.x)/len,lane:Math.min(3,width*.19)};
  });
  // Miter each intersection about its right-hand lane; limit acute miters at forks.
  return points.map((p,i)=>{
    const a=legs[Math.max(0,i-1)],b=legs[Math.min(i,legs.length-1)];
    const scale=Math.min(a.lane,b.lane)/Math.max(.63,1+a.rx*b.rx+a.rz*b.rz);
    return {x:p.x+(a.rx+b.rx)*scale,z:p.z+(a.rz+b.rz)*scale};
  });
}

export function createRoadTrip(route,roadAt) {
  const points=drivingLine(route,roadAt);
  if(points.length<2)return null;
  const legs=[];
  let length=0;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],n=dist(a,b);
    if(n<.05)continue;
    legs.push({a,b,n,start:length,end:length+n,dx:(b.x-a.x)/n,dz:(b.z-a.z)/n,angle:angle(a,b)});
    length+=n;
  }
  if(!legs.length)return null;
  let segment=0,along=0,stalled=0,lastPosition=null,reverseTurn=false,turnOrigin=null;
  let maneuver=null,maneuverTries=0,lastRecovery=null;
  let turnTime=0,turnMotion=0,turnLast=null;
  let trafficTimer=0,trafficLimit=Infinity,laneShift=0,wantedShift=0;
  function sample(s){
    let i=segment;
    while(i<legs.length-1&&legs[i].end<s)i++;
    const leg=legs[i],t=clamp(s-leg.start,0,leg.n);
    return {x:leg.a.x+leg.dx*t,z:leg.a.z+leg.dz*t,leg};
  }
  function project(v){
    let bestDistance=Infinity,best=along,index=segment;
    for(let i=segment;i<legs.length&&i<segment+3;i++){
      const leg=legs[i];
      if(i>segment&&leg.start>along+13)break;
      const t=clamp((v.x-leg.a.x)*leg.dx+(v.z-leg.a.z)*leg.dz,0,leg.n);
      const d=Math.hypot(v.x-leg.a.x-t*leg.dx,v.z-leg.a.z-t*leg.dz);
      if(d<bestDistance){bestDistance=d;best=leg.start+t;index=i;}
    }
    along=best;segment=index;
  }
  function scanTraffic(v,vehicles,people,safePoint){
    const speed=Math.abs(v.speed),look=clamp(18+speed*1.8,18,48);
    const current=sample(along),rx=-current.leg.dz,rz=current.leg.dx;
    const myOffset=(v.x-current.x)*rx+(v.z-current.z)*rz;
    const obstacles=[];
    let crossingSpeed=Infinity;
    function consider(o,isCar){
      if(dist(o,v)>look+12)return;
      // At a bend the car's actual heading can briefly differ from the lane tangent.
      // Check crossing and oncoming traffic against our physical approach as well.
      if(isCar&&o.speed>2&&speed>3&&Math.cos(o.a-v.a)<.55){
        const dx=o.x-v.x,dz=o.z-v.z,fx=Math.sin(v.a),fz=-Math.cos(v.a);
        const vx=o.speed*Math.sin(o.a)-v.speed*fx,vz=-o.speed*Math.cos(o.a)-v.speed*fz;
        const t=-(dx*vx+dz*vz)/(vx*vx+vz*vz||1);
        if(t>0&&t<1.8&&dx*fx+dz*fz>0&&Math.hypot(dx+vx*t,dz+vz*t)<3.4){
          crossingSpeed=Math.min(crossingSpeed,Math.max(0,Math.hypot(dx,dz)-6)*.38);
        }
      }
      let best=Infinity,position,leg;
      for(let i=segment;i<legs.length&&legs[i].start<along+look+10;i++){
        const l=legs[i],t=(o.x-l.a.x)*l.dx+(o.z-l.a.z)*l.dz;
        const s=i===segment?clamp(t,-9,l.n):clamp(t,0,l.n);
        const x=l.a.x+l.dx*s,z=l.a.z+l.dz*s,d=(o.x-x)**2+(o.z-z)**2;
        if(d<best){best=d;position=l.start+s;leg=l;}
      }
      if(!leg||best>100)return;
      const ahead=position-along;
      if(ahead< -7||ahead>look)return;
      const offset=(o.x-leg.a.x)*(-leg.dz)+(o.z-leg.a.z)*leg.dx;
      const alignment=isCar?Math.cos(o.a-leg.angle):0,skew=isCar?Math.abs(Math.sin(o.a-leg.angle)):0;
      const across=isCar?1.07*Math.abs(alignment)+2.4*skew:.42;
      const halfLength=isCar?2.4*Math.abs(alignment)+1.07*skew:.42;
      const moving=isCar&&o.driver&&Math.abs(o.speed)>1.4;
      obstacles.push({o,ahead,offset,across,halfLength,moving,alignment,isCar});
    }
    for(const o of vehicles)if(o!==v&&o.style!=='boat'&&o.style!=='seaplane')consider(o,true);
    for(const o of people)if(!o.fallen)consider(o,false);
    const stopped=obstacles.filter(b=>!b.moving&&b.ahead>=-b.halfLength-2.2&&b.ahead<28);
    // Choose one clear corridor for the entire line of parked vehicles. Keep that
    // corridor while passing their rear and front bumpers, including at zero speed.
    let best=null,bestCost=Infinity,firstBlock=Infinity;
    if(stopped.some(b=>Math.abs(b.offset)<b.across+1.45||Math.abs(b.offset-laneShift)<b.across+1.45)){
      for(let offset=-7.2;offset<5.2;offset+=.60){
        let blockedAt=Infinity,usable=true;
        for(const b of stopped){
          const guide=sample(along+Math.max(0,b.ahead));
          if(Math.abs(offset-b.offset)<b.across+1.42){
            blockedAt=Math.min(blockedAt,b.ahead);
          }else if(!safePoint(guide.x-guide.leg.dz*offset,guide.z+guide.leg.dx*offset)){
            usable=false;break;
          }
        }
        if(!usable)continue;
        // A moving neighbour occupies the adjacent lane during the lane change.
        for(const b of obstacles)if(b.moving&&b.ahead>-5&&b.ahead<Math.max(12,look*.7)&&Math.abs(offset-b.offset)<1.3+b.across){
          if(b.alignment<.6||b.ahead<5)blockedAt=Math.min(blockedAt,b.ahead);
        }
        const cost=Math.abs(offset)*.26+Math.abs(offset-myOffset)*.18+Math.abs(offset-wantedShift)*.4+(Number.isFinite(blockedAt)?1000-Math.min(40,blockedAt)*8:0);
        if(cost<bestCost){bestCost=cost;best=offset;firstBlock=blockedAt;}
      }
    }
    wantedShift=best??0;
    trafficLimit=best===null?Infinity:6.0;
    // Encourage the car to move fully sideways before going abreast of the obstacle.
    if(best!==null&&Math.abs(myOffset-best)>.65&&stopped.some(b=>b.ahead<9&&b.ahead>0))trafficLimit=3.5;
    for(const b of obstacles){
      if(b.ahead<=0)continue;
      const gap=b.ahead-b.halfLength-2.7;
      if(!b.moving&&best!==null&&Math.abs(b.offset-best)>=b.across+1.4)continue;
      if(Math.abs(b.offset-(best??0))>b.across+1.18)continue;
      // For crossing traffic also protect the inside of a turn before its position
      // projects onto our next lane.
      const follow=b.moving&&b.alignment>.65?Math.max(0,b.o.speed*b.alignment)*.83:0;
      trafficLimit=Math.min(trafficLimit,Math.max(0,gap)*.82+follow);
    }
    trafficLimit=Math.min(trafficLimit,crossingSpeed);
    if(firstBlock>0&&Number.isFinite(firstBlock))trafficLimit=Math.min(trafficLimit,Math.max(0,firstBlock-5)*.7);
  }
  function controls(dt,v,vehicles,people,safePoint,clearPose){
    project(v);
    const end=points.at(-1),gapToEnd=dist(v,end),remaining=Math.max(length-along,gapToEnd);
    const closeToPin=length-along<5&&dist(v,route.at(-1))<3.9;
    if((remaining<2.4||closeToPin&&stalled>.6)&&Math.abs(v.speed)<.75)return {arrived:true};
    if(maneuver){
      const control=maneuver(dt,v);
      if(!control.finished&&!control.failed)return control;
      maneuver=null;stalled=0;turnOrigin=null;trafficTimer=0;
      if(control.finished){lastPosition=null;return {handbrake:true};}
      if(maneuverTries>=2)return {blocked:true};
    }
    if(!lastPosition||dist(lastPosition,v)>1.8){lastPosition={x:v.x,z:v.z};stalled=0;}else stalled+=dt;
    if(lastRecovery&&dist(v,lastRecovery)>24){maneuverTries=0;lastRecovery=null;}
    if(stalled>5&&maneuverTries<2){
      // Try the next clear point along the road when opposing cars have stopped
      // across a junction. The player car must physically make every movement.
      lastRecovery={x:v.x,z:v.z};maneuverTries++;stalled=0;
      const reach=maneuverTries===1?14:10;
      for(const offset of [0,-2.7,2.7,-4.3]){
        const q=sample(along+Math.min(reach,remaining));
        const x=q.x-q.leg.dz*offset,z=q.z+q.leg.dx*offset;
        if(!clearPose(x,z,q.leg.angle))continue;
        maneuver=createManeuver(v,{x,z,a:q.leg.angle},clearPose);break;
      }
      if(maneuver)return {handbrake:true};
    }
    if(stalled>9)return {blocked:true};
    trafficTimer-=dt;
    if(trafficTimer<=0){scanTraffic(v,vehicles,people,safePoint);trafficTimer=.16;}
    laneShift+=(wantedShift-laneShift)*(1-Math.exp(-dt*2.8));
    const speed=Math.abs(v.speed),look=clamp(4.2+speed*.51,4.2,12);
    const target=sample(along+look);
    target.x-=target.leg.dz*laneShift;target.z+=target.leg.dx*laneShift;
    let error=turn(angle(v,target)-v.a);
    const pathHeading=target.leg.angle;
    // On a narrow road, turn back toward a target behind us in three points.
    if(!turnOrigin&&Math.abs(turn(pathHeading-v.a))>2.0&&speed<3){
      turnOrigin={x:v.x,z:v.z};reverseTurn=true;turnTime=0;turnMotion=0;turnLast={x:v.x,z:v.z};
    }
    if(turnOrigin){
      turnTime+=dt;turnMotion+=dt;
      if(dist(v,turnLast)>.35){turnMotion=0;turnLast={x:v.x,z:v.z};}
      if(turnTime>13)return {blocked:true};
      const delta=turn(pathHeading-v.a);
      if(Math.abs(delta)<.68){turnOrigin=null;reverseTurn=false;}
      else{
        if(dist(turnOrigin,v)>3.8||turnMotion>1.7){turnOrigin={x:v.x,z:v.z};reverseTurn=!reverseTurn;turnMotion=0;}
        error=Math.sign(delta)*(reverseTurn?-1:1);
        if(reverseTurn)return {steer:error,throttle:v.speed< -2.5?.22:0,brake:v.speed> -2.4?.73:0};
        return {steer:error,throttle:v.speed<2.45?.48:0,brake:v.speed>2.6?.18:0};
      }
    }
    const radius=dist(v,target);
    const wheelbase=v.style==='van'?3.02:v.style==='suv'?2.87:2.58;
    const steer=clamp(Math.atan2(2*wheelbase*Math.sin(error),Math.max(1,radius))*(1+speed*.038)/.64,-1,1);
    // Brake ahead of bends using their change of direction and remaining braking distance.
    let limit=17;
    for(let i=segment;i<legs.length-1&&legs[i].end-along<55;i++){
      const change=Math.abs(turn(legs[i+1].angle-legs[i].angle));
      if(change<.10)continue;
      const corner=clamp(4.0/Math.sin(change*.5),3.6,17);
      const toCorner=Math.max(0,legs[i].end-along-5);
      limit=Math.min(limit,Math.sqrt(corner*corner+9*toCorner));
    }
    limit=Math.min(limit,Math.sqrt(8*Math.max(0,remaining-1.6)),trafficLimit);
    if(Math.abs(error)>.32)limit=Math.min(limit,clamp(4.1/Math.max(.2,Math.abs(error)),2.8,13));

    const dv=limit-v.speed;
    return {steer,throttle:clamp(dv*.53,0,1),brake:v.speed>.15?clamp(-dv*.28,0,1):0,handbrake:limit<.2&&speed<.7};
  }
  return {controls,remainingRoute:v=>[{x:v.x,z:v.z},...legs.slice(segment).map(l=>l.b)]};
}
