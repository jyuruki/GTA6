// Search a small set of feasible steering arcs around stationary obstructions.
// Work is spread over simulation steps to keep a busy junction responsive on phones.
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const heading=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z);
const step=1.5;

export function createManeuver(start,goal,clear){
  const origin={x:start.x,z:start.z,a:start.a},visited=new Map(),open=[];
  const key=p=>Math.round(p.x/.75)+','+Math.round(p.z/.75)+','+Math.round(wrap(p.a)*9)+','+p.gear;
  function push(p){
    p.score=p.cost+distance(p,goal)*1.35+Math.abs(wrap(p.a-goal.a))*1.8;
    let i=open.length;open.push(p);
    while(i){const j=(i-1)>>1;if(open[j].score<=p.score)break;open[i]=open[j];i=j;}
    open[i]=p;
  }
  function pop(){
    const min=open[0],last=open.pop();
    if(open.length){
      let i=0;
      while(i*2+1<open.length){let j=i*2+1;if(j+1<open.length&&open[j+1].score<open[j].score)j++;
        if(last.score<=open[j].score)break;open[i]=open[j];i=j;}
      open[i]=last;
    }
    return min;
  }
  push({...origin,cost:0,gear:1,prev:null});
  let path=null,index=0,attempts=0,time=0,legTime=0;
  function search(){
    for(let n=0;n<28;n++){
      if(!open.length||++attempts>1650)return false;
      const p=pop();if(p.cost>(visited.get(key(p))??Infinity))continue;
      if(distance(p,goal)<2.8&&Math.abs(wrap(p.a-goal.a))<.87){
        path=[];for(let q=p;q.prev;q=q.prev)path.push(q);path.reverse();return !!path.length;
      }
      for(const gear of [1,-1])for(const curvature of [0,-.18,.18]){
        const yaw=step*gear*curvature;
        const middle=p.a+yaw/2;
        const dx=gear*step*Math.sin(middle),dz=-gear*step*Math.cos(middle);
        const next={x:p.x+dx,z:p.z+dz,a:wrap(p.a+yaw),gear,curvature,
          cost:p.cost+step*(gear<0?1.3:1)+Math.abs(curvature)*.8+(gear!==p.gear?3:0),prev:p};
        const k=key(next);
        if(next.cost>=(visited.get(k)??Infinity)||distance(next,origin)>32)continue;
        if(!clear(p.x+dx/2,p.z+dz/2,middle)||!clear(next.x,next.z,next.a))continue;
        visited.set(k,next.cost);push(next);
      }
    }
    return null;
  }
  return function maneuverControls(dt,car){
    time+=dt;
    if(time>28)return {failed:true};
    if(!path){
      const result=search();
      return result===false?{failed:true}:{handbrake:true};
    }
    const q=path[index];
    const passed=(car.x-q.x)*Math.sin(q.a)*q.gear-(car.z-q.z)*Math.cos(q.a)*q.gear;
    if(distance(car,q)<.7||passed>=0&&distance(car,q)<1.6){
      if(++index===path.length)return {finished:true};
      legTime=0;
    }
    if((legTime+=dt)>4.5)return {failed:true};
    const p=path[index],gear=p.gear;
    let j=index;
    while(j+1<path.length&&j<index+2&&path[j+1].gear===gear&&distance(car,path[j])<2.8)j++;
    const target=path[j],error=wrap(heading(car,target)+(gear<0?Math.PI:0)-car.a);
    const curvature=gear*2*Math.sin(error)/Math.max(.8,distance(car,target));
    const steer=clamp(Math.atan(curvature*2.65)/.58,-1,1);
    const desired=gear*(j+1<path.length&&path[j+1].gear!==gear?1.55:2.45);
    const delta=desired-car.speed;
    return {steer,throttle:clamp(delta*.72,0,1),brake:clamp(-delta*.67,0,1)};
  };
}
