// The three coastal stops use the same doors, crossings and boards as the physical world.
import {createCollisionWorld} from './physics.js';

const worlds=new WeakMap();
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});

function trailFor(world,shot,player){
  if(shot.id==='ferry'){
    const {ferryRoad,pierHead}=world.oceanHotel;
    const angle=pierHead.a-Math.PI,ux=Math.cos(angle),uz=Math.sin(angle);
    const at=(p,across)=>({x:p.x+ux*across,z:p.z+uz*across});
    const depth=(pierHead.x-ferryRoad.x)*ux+(pierHead.z-ferryRoad.z)*uz;
    const middle=at(pierHead,-depth);
    const side=(player.x-ferryRoad.x)*ux+(player.z-ferryRoad.z)*uz;
    const curb=side>=0?9.25:-9.25;
    return [at(ferryRoad,curb),at(middle,curb),at(middle,13.5),shot.vantage];
  }
  if(shot.id==='slip'){
    const site=world.keyLento,dock=world.docks.find(p=>p.id==='keyquay');
    const approach={x:dock.x+2*dock.rx-46*dock.fx,z:dock.z+2*dock.rz-46*dock.fz};
    return [world.places.find(p=>p.id===shot.place),approach,site.parking,...site.officeWalk];
  }
  const site=world.oceanHotel,parking=site.parking;
  return [site.road,{x:parking.x+3.6*Math.cos(parking.a),z:parking.z+3.6*Math.sin(parking.a)}];
}

// Join the nearest segment at the player's progress, favoring the onward leg at corners.
// A player coming back onto the pier midway will be pointed out to sea immediately.
function remaining(path,player,skip=1.25){
  let best=Infinity,leg=1,join=path[0];
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],dx=b.x-a.x,dz=b.z-a.z;
    const t=Math.max(0,Math.min(1,((player.x-a.x)*dx+(player.z-a.z)*dz)/(dx*dx+dz*dz||1)));
    const q=mix(a,b,t),d=dist(q,player);
    if(d<=best+.001){best=d;leg=i;join=q;}
  }
  if(best>96)return null;
  const result=[...path.slice(leg)];
  if(best>3.2&&dist(join,result[0])>3.5){
    // Join a little way ahead so the line never asks someone to return to the
    // center of the parking space they just vacated.
    result.unshift(mix(join,result[0],3/dist(join,result[0])));
  }
  while(result.length>1&&dist(player,result[0])<skip)result.shift();
  return result;
}

// Nearby stationary cars and street fixtures can obstruct the join to the mapped walk.
// Bound the search to the next several metres and retain a chosen detour while following it.
function clearLine(a,b,free){
  const steps=Math.ceil(dist(a,b)/.35);
  for(let i=1;i<=steps;i++)if(!free(mix(a,b,i/steps)))return false;
  return true;
}
function localJoin(start,goal,free){
  if(clearLine(start,goal,free))return [];
  const open=[{...start,cost:0,rank:dist(start,goal),ix:0,iz:0}],costs=new Map([['0,0',0]]);
  for(let n=0;n<600&&open.length;n++){
    let best=0;
    for(let i=1;i<open.length;i++)if(open[i].rank<open[best].rank)best=i;
    const node=open.splice(best,1)[0];
    if(dist(node,goal)<4&&clearLine(node,goal,free)){
      const nodes=[goal];for(let q=node;q;q=q.parent)nodes.unshift(q);
      const via=[];
      for(let i=0;i<nodes.length-1;){
        let next=nodes.length-1;
        while(next>i+1&&!clearLine(nodes[i],nodes[next],free))next--;
        via.push({x:nodes[next].x,z:nodes[next].z});i=next;
      }
      return via;
    }
    for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
      if(!dx&&!dz)continue;
      const ix=node.ix+dx,iz=node.iz+dz,cost=node.cost+Math.hypot(dx,dz);
      if(cost>dist(start,goal)+12)continue;
      const key=ix+','+iz;
      if(cost>=(costs.get(key)??Infinity)-.0001)continue;
      const p={x:start.x+ix,z:start.z+iz,ix,iz,cost,parent:node};
      if(!clearLine(node,p,free))continue;
      costs.set(key,cost);p.rank=cost+dist(p,goal);open.push(p);
    }
  }
  return [];
}

export function photoWalkRoute(world,shot,player,vehicle,cars=[]){
  if(!shot||vehicle||!['slip','ferry','palm'].includes(shot.id))return null;
  const mapped=remaining(trailFor(world,shot,player),player);
  if(!mapped)return null;
  let cache=worlds.get(world);
  if(!cache){cache={physics:createCollisionWorld(world)};worlds.set(world,cache);}
  const {physics}=cache;
  if(cache.id!==shot.id||cache.last&&dist(cache.last,player)>8)cache.detour=null;
  cache.id=shot.id;cache.last={x:player.x,z:player.z};
  // Drivers can pull up alongside a walker between two route samples. The
  // ordinary pedestrian radius must be available for stepping back out, even
  // when the player starts inside the preferred clearance from a parked car.
  const close=cars.filter(c=>(c.y||0)<2&&dist(c,player)<22&&(Math.abs(c.speed||0)<.65||dist(c,player)<7));
  const carsAtStart=close.map(car=>({car,tight:physics.touchesVehicle(player,.72,car)}));
  const free=p=>{
    const moved=dist(player,p);
    return world.ground(p.x,p.z)!=='water'&&!physics.hit(p,.46)&&!carsAtStart.some(({car,tight})=>
      dist(car,p)<6&&physics.touchesVehicle(p,tight?Math.min(.72,.31+.12*moved):.72,car));
  };
  if(cache.detour){
    const via=remaining(cache.detour,player,.24);
    if(via&&dist(player,via.at(-1))>1.25&&dist(player,via[0])<13&&clearLine(player,via[0],free))
      return [player,...via,...cache.tail];
    cache.detour=null;
  }
  const next=mapped[0],d=dist(player,next);
  let goal=mix(player,next,Math.min(1,11/(d||1))),tail=mapped.filter(p=>dist(p,goal)>1.5),diverted=false;
  // A car may occupy the nominal waypoint. Rejoin the route beyond its body,
  // or choose a reachable camera position in the photographed landmark's radius.
  if(!free(goal)){
    const onward=tail[0]||next,span=dist(goal,onward);
    let candidate;
    for(let step=1;step<=Math.min(7,span);step++){
      const q=mix(goal,onward,step/span);if(free(q)){candidate=q;break;}
    }
    if(!candidate){
      for(let radius=1;radius<=5&&!candidate;radius++)for(let i=0;i<8;i++){
        const a=i*Math.PI/4,q={x:goal.x+Math.cos(a)*radius,z:goal.z+Math.sin(a)*radius};
        if(free(q)&&(!candidate||dist(q,player)<dist(candidate,player)))candidate=q;
      }
    }
    if(candidate){goal=candidate;diverted=true;tail=tail.filter(q=>dist(q,goal)>1.5);}
  }
  const via=localJoin(player,goal,free);
  if(via.length||diverted){
    const join=via.length?via:[goal];
    cache.detour=[{x:player.x,z:player.z},...join];
    cache.tail=tail;
    return [player,...join,...tail];
  }
  return [player,...mapped];
}
