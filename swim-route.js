import {remainingTrail} from './hike-navigation.js';

const distance=(p,q)=>Math.hypot(q.x-p.x,q.z-p.z);
const inset=35;

// Keep the longitudinal path inland of the towers, ramp rails, loungers
// and bathing steps. The branch to each gate follows its dune crossing
// before joining this common path.
function approach(shore,s){
  const path=[],end=s.start.x-shore.promenade(s.start.z);
  let index=0;
  for(let u=0;u<end-4;u+=5){
    const p=shore.crossing(s.path,u);
    if(p.x<=shore.waterline(p.z)-inset)index=path.length;
    path.push(p);
  }
  path.push(s.start);
  return {path,index,join:path[index]};
}
export function beachDirections(world){
  if(!world.watch?.stations?.length)return ()=>null;
  const {strand}=world;
  const routes=new Map(world.watch.stations.map(s=>[s.id,approach(strand,s)]));
  function crossBeach(start,end){
    const n=Math.ceil(Math.abs(end.z-start.z)/6),points=[];
    for(let i=1;i<n;i++){
      const z=start.z+(end.z-start.z)*i/n;
      points.push({x:strand.waterline(z)-inset,z});
    }
    return points;
  }
  return (player,road,id)=>{
    const target=routes.get(id);
    if(!target)return null;
    const fromRoad=remainingTrail([road,...target.path],player);
    if(distance(player,fromRoad[1])<35||distance(player,road)<57)return fromRoad;
    const {z}=player;
    if(z<strand.top||z>strand.bottom||player.x<strand.promenade(z)-5)return null;
    let nearest=Infinity,entry;
    for(const route of routes.values()){
      // A swimmer at another finish can turn around and head inland
      // along the same marked lane, even with the map facing south.
      const branch=route.path.slice(route.index);
      const way=remainingTrail(branch,player,true);
      const d=distance(way[1],player);
      if(d<nearest){entry=way;nearest=d}
    }
    if(nearest>28)entry=[player,{x:strand.waterline(z)-inset,z}];
    return [...entry,...crossBeach(entry.at(-1),target.join),...target.path.slice(target.index)];
  };
}
