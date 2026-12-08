import {finishVehicleTransition} from './helpers/vehicle-transition.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {buildStateWorld} from '../state-world.js';
import {createCollisionWorld} from '../physics.js';
import {createGame} from '../sim.js';

const world=buildStateWorld({box(){},cyl(){},tri(){},quad(){},water(){}});
const phys=createCollisionWorld(world),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

test('all public venues have connected road approaches, clear customer parking, and reachable doors',()=>{
  const g=createGame(world);g.start('free');
  try{
    const counts={};
    for(const v of world.venues){
      counts[v.type]=(counts[v.type]||0)+1;
      const atlas=world.places.find(p=>p.id===v.id);
      assert.ok(atlas&&dist(atlas,v.road)<.1,v.name);
      assert.equal(world.ground(v.door.x,v.door.z),'land',v.name);
      for(let i=0;i<=24;i++){
        const f=i/24,p={x:v.road.x+(v.parking.x-v.road.x)*f,z:v.road.z+(v.parking.z-v.road.z)*f,a:v.parking.a};
        assert.ok(phys.canPlace({...p,style:'coupe'},[],'land'),'driveway '+v.name+' '+f);
      }
      assert.ok(g.travelTo(v.id),v.name);
      assert.ok(dist(g.player,v.parking)<.2,v.name);
      g.act('interact');finishVehicleTransition(g);assert.equal(g.vehicle,null,v.name);
      for(let i=0;i<60*10&&dist(g.player,v.door)>1;i++){
        const p=g.player,next=g.walkRouteTo(v.door)[1];g.update(1/60,{moveY:1,sprint:true,viewAngle:Math.atan2(next.x-p.x,p.z-next.z)});
      }
      assert.ok(dist(g.player,v.door)<1.1,'walk from parking into '+v.name+' '+JSON.stringify(g.player));
      // Return to the same parked vehicle for the next venue in the tour.
      const u={x:v.parking.x+Math.cos(v.parking.a)*2.3,z:v.parking.z+Math.sin(v.parking.a)*2.3};
      for(let i=0;i<60*8&&dist(g.player,u)>.55;i++){
        const p=g.player;g.update(1/60,{moveY:1,sprint:true,viewAngle:Math.atan2(u.x-p.x,p.z-u.z)});
      }
      g.act('interact');finishVehicleTransition(g);assert.ok(g.vehicle,v.name);
      if(v.type==='gas')assert.ok(v.pumps.length===2&&v.pumps.some(p=>dist(p,v.parking)<6));
    }
    assert.deepEqual(counts,{zoo:1,aquarium:1,mall:1,hospital:2,police:2,grocery:2,convenience:2,gas:2,gunshop:3,airport:1});
  }finally{g.destroy()}
});

test('staff and shoppers stay on accessible ground and are culled outside each venue',()=>{
  assert.deepEqual(world.venuePeopleAt(0,world.keyLento.boardwalk),[]);
  for(const v of world.venues){
    const observed=new Set();
    for(let t=0;t<=36;t+=.6){
      const cast=world.venuePeopleAt(t,v.door);assert.ok(cast.length>=3,v.name);
      for(const p of cast){
        if(!p.id.startsWith(v.id+'-'))continue;
        assert.equal(phys.hit(p,.36),false,'obstructed visitor '+p.id+' '+t);
        assert.equal(world.ground(p.x,p.z),'land');
        if(p.walk)observed.add(p.id);
      }
    }
    assert.ok(observed.size>=2,v.name);
  }
});
