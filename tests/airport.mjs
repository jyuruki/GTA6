import test from 'node:test';
import assert from 'node:assert/strict';
import {geometry} from '../interior.js';
import {airportCampus} from '../airport-campus.js';
import {createCityServices} from '../city-services.js';
import {clearLeg,openFloor,routeToNode} from '../venue-routes.js';
import {buildStateWorld} from '../state-world.js';

const atlas=(width,height)=>({width,height,getContext:()=>null});
test('a passenger can walk to every gate and service through six terminal sections',()=>{
  const campus=airportCampus(),gateStops=new Set(),services=new Set();
  for(const room of campus.sections){
    const scene=room.build(geometry(false,true),atlas);assert(scene.liveActors.length>0);
    for(const stop of [...scene.nodes,...scene.gates]){
      assert(openFloor(scene,stop.x,stop.z),stop.label);
      let from=scene.spawn;const route=routeToNode(scene,from,stop);
      assert(route,room.name+' '+stop.label);
      for(const to of route){assert(clearLeg(scene,from,to));from=to}
      if(stop.action?.startsWith('airport-gate-'))gateStops.add(stop.action.slice(13));
      if(stop.zone)services.add(stop.zone);
    }
    if(room.id==='entry'){
      const before=scene.faces.map(f=>f.pts[0][0]);scene.animate(8,{x:10,z:2});
      assert(scene.faces.some((f,i)=>Math.abs(f.pts[0][0]-before[i])>1),'bags run around the reclaim belt');
    }
  }
  assert.equal(campus.sections.length,6);assert.equal(gateStops.size,16);
  for(const zone of ['Ticket counter','Bag drop','Family restrooms','Baggage reclaim','Passenger screening','Transfer tunnel','Passenger lounge','Aircraft door'])assert(services.has(zone),zone);
});
test('transfer tunnel belts convey in opposite directions and the center aisle stays still',()=>{
  const scene=airportCampus().sections.find(r=>r.id==='transfer').build(geometry(false,true),atlas);
  assert(scene.floorMotion(-2.39,0).z>0);assert(scene.floorMotion(2.39,0).z<0);
  for(const [x,z] of [[0,0],[4.5,0],[-2.39,-4.7],[2.39,4.71]])assert.equal(scene.floorMotion(x,z),null);
  const treads=scene.faces.filter(f=>f.pts.length===4&&f.pts.every(p=>Math.abs(p[1]-.024)<.0001));
  assert.equal(treads.length,38);
  scene.animate(0);const before=treads.map(f=>f.ctr[2]);scene.animate(.1);
  assert(treads[8].ctr[2]>before[8]);assert(treads[28].ctr[2]<before[28]);
});
test('boarding passes belong to the passenger and baggage rewards are paid once on a matched claim',()=>{
  let changed=0;const s={protagonist:'Lucia',cash:123},airport={type:'airport',id:'airport'};
  const city=createCityServices(s,()=>null,()=>changed++),use=a=>city.use('airport-'+a,airport);
  assert.match(use('board'),/B8/);assert.equal(changed,0);
  use('checkin');use('bag');assert.equal(city.record.airport.Lucia.step,'baggage');
  assert.match(use('gate-B8'),/screening/);use('screen');assert.match(use('gate-A4'),/lists B8/);
  city.restore(JSON.parse(JSON.stringify(city.record)));s.protagonist='Jason';
  assert.match(use('screen'),/Collect/);s.protagonist='Lucia';use('gate-B8');use('board');
  assert.equal(city.record.airport.Lucia.step,'boarded');assert.equal(city.record.airport.Jason.step,'new');
  use('lost');use('findbag');use('lost');assert.equal(s.cash,141);
  city.restore(JSON.parse(JSON.stringify(city.record)));use('lost');assert.equal(s.cash,141);
});
test('airport parking, stands and concourses occupy one parcel by the existing terminal approach',()=>{
  const w=buildStateWorld({box(){},cyl(){},tri(){},quad(){},water(){},material(){}}),v=w.venues.find(p=>p.type==='airport');
  assert.equal(w.places.filter(p=>p.id===v.id).length,1);
  const approach=w.places.find(p=>p.id==='airportservice');
  assert(Math.hypot(approach.x-v.road.x,approach.z-v.road.z)<20);
  assert.equal(v.parkingBays.length,6);assert(v.parkingBays.some(b=>b.kind==='taxi'));assert(v.parkingBays.some(b=>b.kind==='accessible'));
  for(const wing of v.footprints.filter(s=>s.id.startsWith('concourse'))){
    for(const side of [-1,1]){
      const p=wing.toWorld({x:side*38.2,z:0});
      assert(v.reserved(p.x,p.z));assert.equal(w.ground(p.x,p.z),'land');
      assert(w.blocks.some(b=>Math.hypot(b.x-p.x,b.z-p.z)<1),'apron aircraft is physically present');
    }
  }
});
