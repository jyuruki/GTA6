// Right of way is shared by every simulated driver, even outside the physics radius.
import {laneCenter} from './road-network.js';

const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const along=(from,to)=>{
  const length=dist(from,to);
  return {x:(to.x-from.x)/length,z:(to.z-from.z)/length};
};
const curb=(p,d,lane,run=0)=>({x:p.x-d.z*lane+d.x*run,z:p.z+d.x*lane+d.z*run});
const maxLane=(edge,index)=>laneCenter(edge,Math.min(index||0,(edge.lanes||1)-1));

export function alignTrafficRoute(v){
  const n=v.nav;
  if(!n?.from||!n.to)return;
  const dx=n.to.x-n.from.x,dz=n.to.z-n.from.z,length=Math.hypot(dx,dz)||1;
  const x=v.x-n.from.x,z=v.z-n.from.z;
  n.t=Math.max(0,Math.min(n.edge.length,(x*dx+z*dz)/length));
  n.lateralOffset=(-x*dz+z*dx)/length;
}

export function trafficCorner(nav,next){
  if(!next)return null;
  const inDir=along(nav.from,nav.to),outDir=along(nav.to,next.node);
  const dot=inDir.x*outDir.x+inDir.z*outDir.z;
  if(dot>.94)return null;
  const bend=Math.min(dot<-.9?6:8,nav.edge.length*.30,next.edge.length*.30);
  if(bend<1.5)return null;
  const inLane=maxLane(nav.edge,nav.laneIndex),outLane=maxLane(next.edge,nav.laneIndex);
  const start=curb(nav.to,inDir,inLane,-bend),end=curb(nav.to,outDir,outLane,bend);
  // The two handles lie on the original tangents. A turnaround extends beyond
  // the end of the centreline just far enough to sweep to the returning lane.
  const handle=bend*(dot<-.9?1.75:.78);
  return {bend,start,end,p:{x:start.x+inDir.x*handle,z:start.z+inDir.z*handle},
    q:{x:end.x-outDir.x*handle,z:end.z-outDir.z*handle}};
}
export function pointOnCorner(c,metres){
  const t=Math.max(0,Math.min(1,(metres+c.bend)/(2*c.bend))),u=1-t;
  const c0=u*u*u,c1=3*u*u*t,c2=3*u*t*t,c3=t*t*t;
  const dx=u*u*(c.p.x-c.start.x)+2*u*t*(c.q.x-c.p.x)+t*t*(c.end.x-c.q.x);
  const dz=u*u*(c.p.z-c.start.z)+2*u*t*(c.q.z-c.p.z)+t*t*(c.end.z-c.q.z);
  return {x:c0*c.start.x+c1*c.p.x+c2*c.q.x+c3*c.end.x,z:c0*c.start.z+c1*c.p.z+c2*c.q.z+c3*c.end.z,a:Math.atan2(dx,-dz)};
}

export function createTrafficFlow(){
  const cells=new Map(),reservations=new Map(),cached=new WeakMap(),size=40;
  let nextIndex=-1;
  function refresh(time,fleet){
    if(time<nextIndex&&time>nextIndex-.3)return;
    nextIndex=time+.18;cells.clear();
    for(const car of fleet){
      if(car.style==='boat'||car.style==='seaplane')continue;
      const k=Math.floor(car.x/size)+','+Math.floor(car.z/size);
      if(!cells.has(k))cells.set(k,[]);
      cells.get(k).push(car);
    }
    for(const [j,v] of reservations){
      const nav=v.nav;
      if(!fleet.includes(v)||!nav||!(v.driver==='traffic'||v.driver==='police'&&v.policeDuty==='patrol')||
         (nav.to!==j&&(nav.from!==j||nav.t>11))){reservations.delete(j);continue}
      if(nav.to===j&&time-nav.grantedAt>5.5&&v.speed<.4){
        reservations.delete(j);nav.yieldUntil=time+2;
      }
    }
  }
  function neighbors(v){
    const x=Math.floor(v.x/size),z=Math.floor(v.z/size);
    const recent=cached.get(v);
    if(recent?.time===nextIndex&&recent.x===x&&recent.z===z)return recent.cars;
    const cars=[];
    for(let i=x-1;i<=x+1;i++)for(let j=z-1;j<=z+1;j++){
      const group=cells.get(i+','+j);if(group)for(const car of group)if(car!==v)cars.push(car);
    }
    cached.set(v,{x,z,time:nextIndex,cars});return cars;
  }
  function crossingSpeed(v,remaining,signalLimit,time,close){
    const nav=v.nav,j=nav.to;
    if(!nav.next||remaining>30||(j.roadCount??j.neighbors.length)<3)return Infinity;
    const arm=nav.to===nav.edge.a?nav.edge.signalAtStart:nav.edge.signalAtEnd;
    const stopAt=Math.min(Math.max(10,(nav.corner?.bend||0)+5,(nav.edge.w||10)*.45+5,(arm?.back||0)+2.8),nav.edge.length*.72);
    const hold=Math.max(0,(remaining-stopAt)*.80);
    const holder=reservations.get(j);
    if(holder===v)return Infinity;
    if(holder||nav.yieldUntil>time)return hold;
    if(remaining>stopAt+8||Number.isFinite(signalLimit))return Infinity;
    if(nav.arrivedAt===undefined)nav.arrivedAt=time;
    const exit=nav.next,d=along(j,exit.node),lane=maxLane(exit.edge,nav.laneIndex);
    // Keep the box clear when a queue on the chosen exit has backed up to it.
    for(const o of close){
      if(o.nav?.to===j&&o.nav.from===nav.from){
        const other=o.nav;
        if(other.t>nav.t+.8||Math.abs(other.t-nav.t)<=.8&&
          (other.arrivedAt< nav.arrivedAt||other.arrivedAt===nav.arrivedAt&&o.id<v.id))return hold;
      }
      const dx=o.x-j.x,dz=o.z-j.z,t=dx*d.x+dz*d.z,across=-dx*d.z+dz*d.x;
      if(t>-2&&t<9&&Math.abs(across-lane)<1.9&&Math.abs(o.speed||0)<1.5)return hold;
      if(o.nav?.from===j&&o.nav.t<7&&dist(o,j)<8)return hold;
    }
    reservations.set(j,v);nav.grantedAt=time;return Infinity;
  }
  return {refresh,neighbors,crossingSpeed};
}

// Give an abandoned car a wide berth. Followers wait behind another driver
// who is yielding to a signal or cross traffic. They do not pass that queue.
export function bypassOffset(v,cars,clear,time){
  const n=v.nav,road=n.edge,base=maxLane(road,n.laneIndex);
  if(n.bypass){
    if(n.t<n.bypass.end&&n.edge===n.bypass.edge)return n.bypass.offset;
    delete n.bypass;
  }
  if(n.t<6||road.length-n.t<10||(n.bypassReview||0)>time||v.signalWait||v.incident)return base;
  n.bypassReview=time+.35;
  const d=along(n.from,n.to),tOf=o=>(o.x-n.from.x)*d.x+(o.z-n.from.z)*d.z;
  const offset=o=>-(o.x-n.from.x)*d.z+(o.z-n.from.z)*d.x;
  let obstacle=null,front=Infinity;
  for(const o of cars){
    if(o.driver&&!(o.policeDuty==='station'||o.policeDuty==='onFoot')||Math.abs(o.speed||0)>1)continue;
    const gap=tOf(o)-n.t;
    if(gap>=-1&&gap<21&&gap<front&&Math.abs(offset(o)-base)<2.3){front=gap;obstacle=o;}
  }
  if(!obstacle||front<4&&v.speed>4)return base;
  const centre=tOf(obstacle),end=centre+7,body=offset(obstacle);
  // The paved shoulder is often the best option for a car astride two lanes.
  const limit=road.w/2-1.05;
  const options=[body+2.85,body-2.85].sort((a,b)=>Math.abs(a-base)-Math.abs(b-base));
  for(const dest of options){
    if(Math.abs(dest)>limit||dest<0&&road.medianWidth>.9)continue;
    let free=true;
    for(const o of cars){
      if(o===obstacle||Math.abs(offset(o)-dest)>2.25)continue;
      const sideGap=tOf(o)-n.t,same=Math.sin(o.a)*d.x-Math.cos(o.a)*d.z>0;
      if(sideGap>(same?-Math.max(8,2*o.speed):-5)&&sideGap<front+(same?10:Math.max(18,3*o.speed))){free=false;break}
    }
    if(!free)continue;
    for(const t of [Math.min(n.t+2,centre),centre-3,centre,centre+4,end]){
      const sample=curb(n.from,d,dest,t);
      if(!clear(sample,v)){free=false;break}
    }
    if(free){n.bypass={edge:road,end,offset:dest};return dest}
  }
  return base;
}
