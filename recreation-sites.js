import {mountCourt} from './court-models.js';
import {bowlingAlley} from './bowling-alley.js';
// Courts use vacant, level roadside parcels. Angling markers are attached to real
// supported piers, so a cast cannot originate in a road or a landlocked plaza.
function parcel(world,anchor,used){
  const choices=[];
  for(const r of world.roads){
    if(r.deck||r.roadClass==='freeway'||r.roadClass==='ramp'||r.type==='causeway')continue;
    const len=Math.hypot(r.x2-r.x1,r.z2-r.z1);if(len<42)continue;
    const ux=(r.x2-r.x1)/len,uz=(r.z2-r.z1)/len;
    for(const k of [.25,.5,.75])for(const side of [-1,1]){
      const road={x:r.x1+ux*len*k,z:r.z1+uz*len*k},off=r.w/2+24;
      const p={x:road.x-uz*side*off,z:road.z+ux*side*off,road,a:Math.atan2(uz*side,ux*side)};
      p.cost=Math.hypot(p.x-anchor.x,p.z-anchor.z);if(p.cost<1100)choices.push(p);
    }
  }
  for(const p of choices.sort((a,b)=>a.cost-b.cost)){
    if(used.some(s=>Math.hypot(s.x-p.x,s.z-p.z)<55)||!world.clearSite(p.x,p.z,20))continue;
    const y=world.landHeightAt(p.x,p.z);
    if([[-18,-18],[-18,18],[18,-18],[18,18]].some(([x,z])=>world.terrain(p.x+x,p.z+z)==='water'||Math.abs(world.landHeightAt(p.x+x,p.z+z)-y)>.15))continue;
    let blocked=false;
    for(let k=0;k<=16;k++){const t=k/16,x=p.road.x+(p.x-p.road.x)*t,z=p.road.z+(p.z-p.road.z)*t;
      if(world.terrain(x,z)==='water'||world.obstacles.some(b=>Math.hypot(x-b.x,z-b.z)<(b.r||Math.hypot(b.w,b.d)/2)+.5)){blocked=true;break}}
    if(!blocked)return {...p,baseY:y};
  }
  return null;
}
export function buildRecreationSites(g,world){
  const sites=[],courts=[];
  for(const [anchorId,label] of [['beach','Ocean Beach'],['bayside','Bayside'],['gellhorn','Gellhorn']]){
    const anchor=world.places.find(p=>p.id===anchorId);if(!anchor)continue;
    const p=parcel(world,anchor,courts);if(!p)continue;
    const id=anchorId+'-court',name=label+' Community Court';world.markSite(p.x,p.z,22);
    const site={...p,id,name,kind:'basketball'};
    const at=mountCourt(g,site,world.solids,world.lights);
    site.point=at(0,8);
    site.hoop=at(0,13.56);
    courts.push(site);sites.push(site,{...p,id:anchorId+'-fitness',name:label+' Fitness Station',kind:'workout',point:at(11.4,3)});
    world.places.push({...p.road,id,name,recreation:true});
  }
  const alleys=[];
  if(world.lights)for(const [anchorId,district] of [['beach','Ocean Beach'],['bayside','Bayside'],['gellhorn','Gellhorn']]){
    const anchor=world.places.find(p=>p.id===anchorId);
    if(!anchor)continue;
    const p=parcel(world,anchor,courts.concat(alleys));
    if(!p)continue;
    world.markSite(p.x,p.z,20);
    const id=anchorId+'-lanes',name='Palm Lanes · '+district;
    const site={...p,id,name,kind:'bowling'};
    site.point=bowlingAlley(g,site,world);
    sites.push(site);alleys.push(site);
    world.places.push({...p.road,id,name,recreation:true});
  }
  for(const d of world.docks||[]){
    if(!['eastbasin','juniperpier','marina','waningwater'].includes(d.id))continue;
    const point={x:d.x+d.fx*(d.len-2),z:d.z+d.fz*(d.len-2)},water={x:d.x+d.fx*(d.len+7),z:d.z+d.fz*(d.len+7)};
    if(world.terrain(water.x,water.z)!=='water')continue;
    const original=world.places.find(p=>p.id===d.id),id=d.id+'-angling',name=(original?.name||'Coastal pier')+' Fishing';
    const site={id,name,kind:'fishing',point,water,road:original||{x:d.x,z:d.z},baseY:d.y};sites.push(site);
    world.places.push({...site.road,id,name,recreation:true});
    // A tackle box and resting rod mark the casting spot without obstructing it.
    const x=point.x+d.rx*.85,z=point.z+d.rz*.85;
    g.box(x,d.y+.18,z,.40,.36,.30,'#657c70');g.cyl(x,d.y+1.15,z,.018,.012,2,'#b7b6a0',5);
  }
  if(!world.docks?.length){
    const marina=world.places.find(p=>p.id==='marina');
    if(marina)sites.push({id:'key-lento-angling',name:'Key Lento Shore Fishing',kind:'fishing',point:{x:-70,z:314},water:{x:-81,z:310},road:marina,baseY:0});
  }
  const parcels=courts.concat(alleys);
  const reserved=(x,z,r=0)=>parcels.some(s=>Math.hypot(x-s.x,z-s.z)<23+r);
  return {sites,reserved};
}
