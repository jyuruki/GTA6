import {pavedTopSpeed,wheelbase} from './vehicle-handling.js';
import {laneCenter} from './road-network.js';
import {stopForSignal} from './traffic-approach.js';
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
  const legs=[];
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],n=dist(a,b);
    const road=roadAt({x:(a.x+b.x)/2,z:(a.z+b.z)/2});
    const rx=(a.z-b.z)/n,rz=(b.x-a.x)/n;
    const outer=laneCenter(road,(road?.lanes||1)-1);
    const lane=road?.lanes?outer:Math.min(3,(road?.w||9)*.19);
    const forward=!road||(b.x-a.x)*(road.x2-road.x1)+(b.z-a.z)*(road.z2-road.z1)>=0;
    const terminal=road&&(forward?{x:road.x2,z:road.z2}:{x:road.x1,z:road.z1});
    const arm=terminal&&dist(b,terminal)<.5?(forward?road.signalAtEnd:road.signalAtStart):null;
    const junction=terminal&&dist(b,terminal)<.5&&(forward?road.b:road.a)?.neighbors?.length>2;
    const leg={a,b,rx,rz,road,lane,arm,junction,viaRoad:b.viaRoad||road?.exitInfo};
    legs.push(leg);
  }
  function nodeAt(i){
    const a=legs[Math.max(0,i-1)],b=legs[Math.min(i,legs.length-1)];
    const p=i===0?b.a:a.b;
    const offset=Math.min(a.lane,b.lane);
    const scale=offset/Math.max(.63,1+a.rx*b.rx+a.rz*b.rz);
    return {x:p.x+(a.rx+b.rx)*scale,z:p.z+(a.rz+b.rz)*scale};
  }
  const line=legs.map((leg,i)=>{
    const b=nodeAt(i+1);
    if(leg.viaRoad)b.viaRoad=leg.viaRoad;
    return {...leg,a:nodeAt(i),b};
  });
  return line;
}

export function createRoadTrip(route,roadAt) {
  const lines=drivingLine(route,roadAt);
  const legs=[];
  let length=0;
  for(const line of lines){
    const {a,b}=line,n=dist(a,b);
    if(n<.05)continue;
    legs.push({...line,n,start:length,end:length+n,dx:(b.x-a.x)/n,dz:(b.z-a.z)/n,angle:angle(a,b)});
    length+=n;
  }
  if(!legs.length)return null;
  let segment=0,along=0,stalled=0,lastPosition=null,reverseTurn=false,turnOrigin=null;
  let maneuver=null,maneuverTries=0,lastRecovery=null;
  let turnTime=0,turnMotion=0,turnLast=null;
  let trafficTimer=0,trafficLimit=Infinity,laneShift=0,wantedShift=0;
  const signalMemory={};
  let trafficQueue=false,blockAhead=6,passShift=0,passing=null,stopShift=null;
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
  // Free distance before the road narrows, a signed junction, or a real bend.
  // A collinear map seam has no effect on the choice of lane.
  function passingDistance(){
    const here=legs[segment];
    let i=segment;
    while(i<legs.length-1&&legs[i].end-along<210){
      const next=legs[i+1];
      if(legs[i].arm||legs[i].junction||Math.abs(turn(next.angle-here.angle))>.15||
        next.road?.lanes!==here.road?.lanes||next.road?.oneWay!==here.road?.oneWay)break;
      i++;
    }
    return legs[i].end-along;
  }
  function scanTraffic(v,vehicles,people,safePoint,wetness){
    const speed=Math.abs(v.speed),grip=1-.37*wetness;
    const look=Math.max(65,18+speed*.9+speed*speed/(12*grip));
    const trafficSight=Math.max(165,look);
    const current=sample(along),rx=-current.leg.dz,rz=current.leg.dx;
    const myOffset=(v.x-current.x)*rx+(v.z-current.z)*rz;
    const obstacles=[];
    let crossingSpeed=Infinity;
    function consider(o,isCar){
      if(dist(o,v)>trafficSight+14)return;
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
      for(let i=segment;i<legs.length&&legs[i].start<along+trafficSight+10;i++){
        const l=legs[i],t=(o.x-l.a.x)*l.dx+(o.z-l.a.z)*l.dz;
        const s=i===segment?clamp(t,-70,l.n):clamp(t,0,l.n);
        const x=l.a.x+l.dx*s,z=l.a.z+l.dz*s,d=(o.x-x)**2+(o.z-z)**2;
        if(d<best){best=d;position=l.start+s;leg=l;}
      }
      if(!leg||best>100)return;
      const ahead=position-along;
      if(ahead< -66||ahead>trafficSight)return;
      const offset=(o.x-leg.a.x)*(-leg.dz)+(o.z-leg.a.z)*leg.dx;
      const alignment=isCar?Math.cos(o.a-leg.angle):0,skew=isCar?Math.abs(Math.sin(o.a-leg.angle)):0;
      const across=isCar?1.07*Math.abs(alignment)+2.4*skew:.42;
      const halfLength=isCar?2.4*Math.abs(alignment)+1.07*skew:.42;
      const moving=isCar&&o.driver&&Math.abs(o.speed)>1.4;
      obstacles.push({o,ahead,offset,across,halfLength,moving,alignment,isCar});
    }
    for(const o of vehicles)if(o!==v&&o.style!=='boat'&&o.style!=='seaplane')consider(o,true);
    for(const o of people)if(!o.fallen)consider(o,false);
    const currentRoad=current.leg.road;
    const multiLane=(currentRoad?.lanes||1)>1;
    const protectedMedian=multiLane&&(currentRoad.medianWidth||currentRoad.roadClass==='freeway');
    const worldShift=current.leg.lane;
    const sameSide=offset=>!protectedMedian||worldShift+offset>=laneCenter(currentRoad,0)-.45 || currentRoad.oneWay;
    const stopped=obstacles.filter(b=>!b.moving&&!b.o.signalWait&&b.ahead>=-b.halfLength-2.2&&b.ahead<Math.max(28,speed*1.5));
    trafficQueue=obstacles.some(b=>b.isCar&&b.o.signalWait&&b.alignment>.7&&b.ahead>=0&&b.ahead<Math.max(26,speed*1.7)&&Math.abs(b.offset-myOffset)<2.3);
    // Choose one clear corridor for the whole line of obstacles. On a divided
    // road, all candidate passing lanes are on our own side of the median.
    let best=null,bestCost=Infinity,firstBlock=Infinity;
    const encounter=stopped.some(b=>Math.abs(b.offset)<b.across+1.45||Math.abs(b.offset-laneShift)<b.across+1.45);
    if(encounter&&!trafficQueue){
      for(let offset=-7.2;offset<5.2;offset+=.60){
        if(!sameSide(offset))continue;
        let blockedAt=Infinity,usable=true;
        for(const b of stopped){
          const guide=sample(along+Math.max(0,b.ahead));
          if(Math.abs(offset-b.offset)<b.across+1.42)blockedAt=Math.min(blockedAt,b.ahead);
          else if(!safePoint(guide.x-guide.leg.dz*offset,guide.z+guide.leg.dx*offset)){
            usable=false;break;
          }
        }
        if(!usable)continue;
        for(const b of obstacles)if(b.moving&&b.ahead>-10&&b.ahead<Math.max(12,look*.7)&&Math.abs(offset-b.offset)<1.3+b.across){
          if(b.alignment<.6||b.ahead<7)blockedAt=Math.min(blockedAt,b.ahead);
        }
        const cost=Math.abs(offset)*.26+Math.abs(offset-myOffset)*.18+Math.abs(offset-wantedShift)*.4+(Number.isFinite(blockedAt)?1000-Math.min(40,blockedAt)*8:0);
        if(cost<bestCost){bestCost=cost;best=offset;firstBlock=blockedAt;}
      }
    }
    // Pass a slower lead in a marked lane; do not cut back until its front
    // bumper and following distance are both clear. Check fast rear traffic too.
    const run=passingDistance(),cruise=pavedTopSpeed(v);
    const mergeClear=(offset,seconds)=>{
      return obstacles.every(b=>{
        if(Math.abs(b.offset-offset)>b.across+1.3)return true;
        const relative=(b.o.speed||0)*b.alignment-speed,end=b.ahead+relative*seconds;
        const gap=4.3+b.halfLength+speed*.20;
        return Math.min(b.ahead,end)>gap||Math.max(b.ahead,end)<-gap;
      });
    };
    const lead=obstacles.filter(b=>b.moving&&b.alignment>.86&&Math.abs(b.offset)<2.05&&
      b.ahead>4&&b.ahead<Math.max(34,speed*1.5)&&b.o.speed+2<cruise).sort((a,b)=>a.ahead-b.ahead)[0];
    if(!encounter&&!trafficQueue){
      const abreast=passing&&obstacles.find(b=>b.o===passing);
      const done=!abreast||abreast.ahead<-(9+speed*.28);
      if(passing&&done&&mergeClear(0,1.65)){passing=null;passShift=0;}
      const adjacent=multiLane?laneCenter(currentRoad,currentRoad.lanes-2)-worldShift:-worldShift*2;
      if(!passing&&lead&&run>Math.max(35,speed*2.8)&&
        (multiLane||(!currentRoad?.oneWay&&!protectedMedian&&run>90&&currentRoad?.w>=9.5&&
          !obstacles.some(b=>b.ahead>0&&b.alignment<.4)))){
        const projected=sample(along+lead.ahead);
        if(mergeClear(adjacent,multiLane?2.2:4.0)&&safePoint(projected.x-projected.leg.dz*adjacent,projected.z+projected.leg.dx*adjacent)){
          passing=lead.o;passShift=adjacent;
        }
      }
      const opposing=passing&&!multiLane&&obstacles.some(b=>b.ahead>0&&b.alignment<-.5&&
        Math.abs(b.offset-passShift)<b.across+1.3&&b.ahead<(speed+Math.abs(b.o.speed||0))*3+10);
      if((opposing||run<Math.max(12,speed*.9))&&mergeClear(0,1.25)){passing=null;passShift=0;}
    }else if(trafficQueue&&mergeClear(0,1)){passing=null;passShift=0;}
    // An atlas pin lies on the centreline. Move toward the nearest legal lane
    // one lane at a time if traffic permits. Never force a merge at the pin.
    if(segment===legs.length-1&&multiLane&&length-along<Math.max(58,speed*2.8)){
      stopShift??=passShift;
      const innermost=laneCenter(currentRoad,0)-worldShift;
      const next=Math.max(innermost,stopShift-(currentRoad.laneWidth||3.5));
      // A turn can already put the vehicle inward of its previous lane target.
      // Keep progressing toward the pin once that lane is reached or passed.
      if(!encounter&&!trafficQueue&&myOffset<=stopShift+.7&&mergeClear(next,2.5))stopShift=next;
    }
    wantedShift=best??stopShift??passShift;
    trafficLimit=best===null?Infinity:6;
    blockAhead=clamp(firstBlock<Infinity?firstBlock:(stopped.find(b=>b.ahead>0)?.ahead??6),2,24);
    // Encourage the car to move fully sideways before going abreast of the obstacle.
    if(best!==null&&Math.abs(myOffset-best)>.65&&stopped.some(b=>b.ahead<9&&b.ahead>0))trafficLimit=3.5;
    for(const b of obstacles){
      if(b.ahead<=0)continue;
      const gap=b.ahead-b.halfLength-2.7-wetness*Math.min(4.5,speed*.24);
      if(!b.moving&&best!==null&&Math.abs(b.offset-best)>=b.across+1.4)continue;
      if(Math.abs(b.offset-wantedShift)>b.across+1.18 && Math.abs(b.offset-myOffset)>b.across+1.18)continue;
      // For crossing traffic also protect the inside of a turn before its position
      // projects onto our next lane.
      const follow=b.moving&&b.alignment>.65?Math.max(0,b.o.speed*b.alignment)*.83:0;
      const clearance=Math.max(0,gap-Math.max(0,speed-follow)*.35);
      const braking=Math.sqrt(follow*follow+13*grip*clearance);
      trafficLimit=Math.min(trafficLimit,Math.max(0,gap)*.82+follow,braking);
    }
    trafficLimit=Math.min(trafficLimit,crossingSpeed);
    if(firstBlock>0&&Number.isFinite(firstBlock))trafficLimit=Math.min(trafficLimit,Math.max(0,firstBlock-5)*.7);
  }
  function controls(dt,v,vehicles,people,safePoint,clearPose,clock=0,wetness=0){
    project(v);
    const last=legs.at(-1),shift=stopShift??0;
    const end={x:last.b.x-last.dz*shift,z:last.b.z+last.dx*shift};
    const remaining=Math.max(length-along,dist(v,end));
    const closeToPin=length-along<5&&dist(v,route.at(-1))<3.9;
    if((remaining<2.4||closeToPin&&stalled>.6)&&Math.abs(v.speed)<.75)return {arrived:true};
    let signalLimit=Infinity;
    for(let i=segment;i<legs.length&&legs[i].start-along<Math.max(100,v.speed*v.speed/6+35);i++){
      const leg=legs[i];
      if(leg.arm)signalLimit=Math.min(signalLimit,stopForSignal(v,leg.arm,clock,signalMemory,i===segment?undefined:leg.end-along-(leg.arm.back||0),wetness));
    }
    trafficTimer-=dt;
    if(trafficTimer<=0){scanTraffic(v,vehicles,people,safePoint,wetness);trafficTimer=.16;}
    const waitingLight=signalLimit<4||trafficQueue;
    if(waitingLight){stalled=0;maneuver=null;turnOrigin=null;}
    if(maneuver){
      const control=maneuver(dt,v);
      if(!control.finished&&!control.failed)return {...control,status:'Maneuvering around traffic'};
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
    laneShift+=(wantedShift-laneShift)*(1-Math.exp(-dt*2.8));
    const speed=Math.abs(v.speed),look=clamp(4.2+speed*.50,4.2,23);
    const target=sample(along+look);
    target.x-=target.leg.dz*laneShift;target.z+=target.leg.dx*laneShift;
    let error=turn(angle(v,target)-v.a);
    const pathHeading=target.leg.angle;
    // On a narrow road, turn back toward a target behind us in three points.
    if(!waitingLight&&!turnOrigin&&Math.abs(turn(pathHeading-v.a))>2.0&&speed<3){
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
    const steer=clamp(Math.atan2(2*wheelbase(v.style)*Math.sin(error),Math.max(1,radius))*(1+speed*.038)/.64,-1,1);
    // Brake ahead of bends using their change of direction and remaining braking distance.
    const gripScale=1-.37*wetness;
    let limit=pavedTopSpeed(v)*(1-.40*wetness);
    const braking=7.4*(1-.52*wetness),latGrip=(v.style==='van'?7.2:v.style==='suv'?8.1:10)*gripScale;
    const horizon=limit*limit/(2*braking)+speed*.65+24;
    for(let i=segment;i<legs.length-1&&legs[i].end-along<horizon;i++){
      const change=Math.abs(turn(legs[i+1].angle-legs[i].angle));
      if(change<.035)continue;
      // Estimate how far the car can round the vertex while staying on the lane.
      const laneRoom=clamp((legs[i].road?.laneWidth||3.4)*.70,1.9,2.8);
      const radius=laneRoom/Math.max(.001,1/Math.cos(Math.min(1.52,change/2))-1);
      const corner=Math.sqrt(latGrip*Math.max(2.5,radius));
      const runway=Math.max(0,legs[i].end-along-4.5-speed*.42);
      limit=Math.min(limit,Math.sqrt(corner*corner+2*braking*runway));
    }
    limit=Math.min(limit,Math.sqrt(8*gripScale*Math.max(0,remaining-1.6)),trafficLimit,signalLimit);
    if(Math.abs(error)>.32)limit=Math.min(limit,clamp(4.1/Math.max(.2,Math.abs(error)),2.8,13));

    const dv=limit-v.speed;
    return {steer,status:signalLimit<.8?'Waiting at red light':trafficQueue?'Waiting for traffic':passing?'Passing slower traffic':'',throttle:clamp(dv*.53,0,1),brake:v.speed>.15?clamp(-dv*.28,0,1):0,handbrake:limit<.2&&speed<.7};
  }
  function retry(){
    stalled=0;maneuver=null;maneuverTries=0;lastRecovery=null;turnOrigin=null;trafficTimer=0;
  }
  return {controls,retry,obstruction:()=>sample(along+blockAhead),remainingRoute:v=>[{x:v.x,z:v.z},...legs.slice(segment).map(l=>l.b)]};
}
