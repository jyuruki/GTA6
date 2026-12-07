import test from 'node:test';
import assert from 'node:assert/strict';
import {buildVenueSites} from '../venue-sites.js';
import {loadCampus} from '../venue-campus.js';
import {geometry} from '../interior.js';
import {campusWalk} from '../walkable-world.js';

const {venues}=buildVenueSites({box(){},tri(){},quad(){},cyl(){}},[],[]);
const atlas=(width,height)=>({width,height,getContext:()=>null});
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

test('visitors step and strafe freely between every pair of halls in both directions',async()=>{
  for(const venue of venues.filter(v=>v.links.length)){
    const rooms=new Map(),campus=await loadCampus(venue);
    const walk=campusWalk(venue,id=>{
      if(!rooms.has(id))rooms.set(id,campus.sections.find(s=>s.id===id).build(geometry(false),atlas,venue));
      return rooms.get(id);
    });
    for(const link of venue.links)for(const [from,to] of [[link.a,link.b],[link.b,link.a]]){
      let place=venue.sectionsById.get(from),feet=place.gates.get(to);
      const forward=to===link.b?-1:1;
      let sideStep=false;
      for(let i=0;i<90&&place.id!==to;i++){
        const prior=place.toWorld(feet),step=walk.advance(place,feet,0,.08*forward);
        place=step.place;feet=step.local;
        assert(Math.abs(gap(place.toWorld(feet),prior)-.08)<1e-7,venue.id+' '+from+' to '+to+' step '+i);
        if(step.link&&!sideStep){
          const left=walk.advance(place,feet,-.61,0);assert.equal(left.link,link);
          assert(Math.abs(left.local.x-feet.x+.61)<1e-7);
          feet=left.local;sideStep=true;
        }
      }
      assert.equal(place.id,to);assert(sideStep);
      assert(Math.abs(feet.x-place.gates.get(from).x+.61)<1e-7);
    }
  }
});
test('connector rails constrain lateral motion without pulling a visitor onto the centre line',()=>{
  const venue=venues.find(v=>v.type==='aquarium'),place=venue.footprints[0],[a,b]=venue.links[0].points;
  const mid={x:(a.x+b.x)/2,z:(a.z+b.z)/2};
  const walk=campusWalk(venue,id=>({bounds:venue.sectionsById.get(id).bounds,obstacles:[]}));
  let p=place.toLocal(mid);
  for(let i=0;i<90;i++)p=walk.advance(place,p,.063,0).local;
  assert(p.x>1.4&&p.x<=1.55);
  const saved=walk.where(place.toWorld(p),place);
  assert(saved.link&&gap(saved.local,p)<1e-8);
});

test('old surveys recover inside the saved hall, while current connector saves retain exact position',async()=>{
  const {restoreVenuePosition}=await import('../venue-visit.js');
  const venue=venues.find(v=>v.type==='aquarium'),place=venue.footprints[0],next=venue.footprints[1],gate=place.gates.get(next.id);
  const scenes=new Map(),campus=await loadCampus(venue);
  function sceneAt(id){
    if(!scenes.has(id))scenes.set(id,campus.sections.find(s=>s.id===id).build(geometry(false),atlas,venue));
    return scenes.get(id);
  }
  const scene=sceneAt(place.id),walk=campusWalk(venue,sceneAt);
  const [door,otherDoor]=venue.links[0].points,width=gap(door,otherDoor);
  const midpoint={x:(door.x+otherDoor.x)/2,y:door.y,z:(door.z+otherDoor.z)/2,a:1.25};
  const safe={...scene.spawn,id:venue.id,section:place.id,layoutVersion:1,a:.3};
  const stale={to:next.id,start:{x:500000,z:500000,y:0},s:.12,heading:.8};
  const restored=restoreVenuePosition(venue,place,scene,walk,{...safe,passage:stale});
  assert.equal(restored.place,place);assert(!restored.link);
  assert(gap(restored.local,safe)<1e-7,'a stale absolute start must never displace the local save');
  for(const passage of [stale,{...stale,start:{...door,y:NaN}},{...stale,start:door,s:NaN}]){
    const at=restoreVenuePosition(venue,place,scene,walk,{...safe,layoutVersion:2,passage});
    assert(gap(at.local,safe)<1e-7);
  }
  const current={...safe,layoutVersion:2,...place.toLocal(midpoint)};
  for(const record of [
    {...current,connector:{to:next.id}},
    {...safe,layoutVersion:2,x:gate.x,z:gate.z,passage:{to:next.id,start:door,s:width/2,heading:midpoint.a}}
  ]){
    const at=restoreVenuePosition(venue,place,scene,walk,record);
    assert.equal(at.link,venue.links[0]);
    const world=at.place.toWorld(at.local);assert(gap(world,midpoint)<1e-7);assert(Math.abs(world.a-midpoint.a)<1e-7);
  }
  const staleConnector=restoreVenuePosition(venue,place,scene,walk,{...current,layoutVersion:1,connector:{to:next.id}});
  assert(!staleConnector.link);assert.equal(staleConnector.place,place);
});
