import test from 'node:test';
import assert from 'node:assert/strict';
import {buildStateWorld} from '../state-world.js';
import {createCollisionWorld} from '../physics.js';

const mesh={tri(){},quad(){},box(){},cyl(){},water(){}};
const world=buildStateWorld(mesh),hotel=world.oceanHotel,physics=createCollisionWorld(world);
const delta=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
function trace(points,visit){
  for(let i=1;i<points.length;i++){
    const p=points[i-1],q=points[i],count=Math.max(1,Math.ceil(delta(p,q)/.28));
    for(let j=0;j<=count;j++){
      const t=j/count;
      visit({x:p.x+(q.x-p.x)*t,z:p.z+(q.z-p.z)*t,a:Math.atan2(q.x-p.x,p.z-q.z)});
    }
  }
}
function walk(p){
  assert.equal(world.ground(p.x,p.z),'land','unwalkable at '+JSON.stringify(p));
  assert.ok(!physics.hit(p,.39),'blocked pedestrian at '+JSON.stringify(p));
}
function drive(p){
  assert.equal(world.surface(p.x,p.z),'paved');
  assert.ok(physics.canPlace({...p,style:'coupe'},[],'land'),'blocked car at '+JSON.stringify(p));
}
test('both motor courts connect the public road, signed parking bays and entrances',()=>{
  assert.ok(delta(hotel.curb,hotel.dropoff)>400);
  for(const [name,points] of Object.entries({
    hotel:[hotel.parking,...hotel.lobbyWalk,hotel.door,hotel.cart,...hotel.garageWalk,hotel.garage],
    loading:[hotel.cart,hotel.guest],
    arrival:[hotel.dropGuest,hotel.ferryDoor]
  })) trace(points,p=>{try{walk(p)}catch(error){throw new Error(name+': '+error.message)}});
  for(const [name,points] of Object.entries({
    lot:[hotel.garage,hotel.garageExit,hotel.curb],
    street:[hotel.curb,hotel.curbRoad],
    ferry:[hotel.dropRoad,hotel.dropoff]
  })) trace(points,p=>{try{drive(p)}catch(error){throw new Error(name+': '+error.message)}});
  for(const spot of [hotel.parking,hotel.curb,hotel.garage,hotel.dropoff])drive(spot);
});
test('the ferry boardwalk reaches a solid overwater berth with dry pedestrian access',()=>{
  const crossing={x:hotel.ferryRoad.x,z:hotel.pierHead.z};
  trace([crossing,hotel.pierHead],walk);
  const p=hotel.pierHead;
  assert.equal(world.terrain(p.x,p.z),'water');
  assert.ok(world.heightAt(p.x,p.z)>.6);
  assert.equal(world.ground(p.x,p.z-5),'water');
  assert.ok(world.roadside.lightsNear(hotel.door.x,hotel.door.z).some(l=>hotel.lights.includes(l)));
});
test('visitors walk clear of fixtures and each site only supplies its own nearby cast',()=>{
  let hauling=false;
  for(const focus of [hotel.door,hotel.dropoff])for(let t=0;t<90;t+=.5){
    const cast=hotel.peopleAt(t,-1,focus);
    assert.ok(cast.length>=2);
    for(const actor of cast){
      assert.ok(delta(actor,focus)<40);
      try{walk(actor)}catch(error){throw new Error(actor.id+' at '+t+': '+error.message)}
      if(actor.pose==='luggage'&&actor.walk)hauling=true;
    }
  }
  assert.ok(hauling);assert.deepEqual(hotel.peopleAt(9,-1,world.keyLento.office),[]);
});
