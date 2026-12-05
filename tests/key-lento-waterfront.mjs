import test from 'node:test';
import assert from 'node:assert/strict';
import {buildStateWorld} from '../state-world.js';
import {createCollisionWorld} from '../physics.js';

const sink={tri(){},quad(){},box(){},cyl(){},water(){}};
const world=buildStateWorld(sink),sim=createCollisionWorld(world),quay=world.keyLento;
const dock=world.docks.find(d=>d.id==='keyquay');
const at=(u,v)=>({x:dock.x+dock.rx*u+dock.fx*v,z:dock.z+dock.rz*u+dock.fz*v});
function trace(points,visit){
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z,steps=Math.ceil(Math.hypot(dx,dz)/.4);
    for(let j=0;j<=steps;j++)visit({x:a.x+dx*j/steps,z:a.z+dz*j/steps,a:Math.atan2(dx,-dz)});
  }
}
test('Key Lento visitors can walk from the arrival road to the office, both slips and the boat',()=>{
  const start=world.places.find(p=>p.id==='keyquay');
  const approach=[start,at(2,-46),quay.parking,quay.office];
  const paths=[approach,[quay.office,...quay.officeWalk,quay.boarding],
    [quay.boarding,at(.6,20.8),at(-16.4,20.8),quay.planeBoarding],
    [quay.office,at(-9.4,-19.8),at(-9.4,-16)]];
  for(const route of paths)trace(route,p=>{
    assert.equal(world.ground(p.x,p.z),'land');
    assert.equal(Boolean(sim.hit(p,.39)),false,'blocked path at '+JSON.stringify(p));
  });
  assert.ok(sim.canPlace({...quay.parking,style:'sport'},[],'land'));
  assert.ok(Math.hypot(quay.boarding.x-quay.berth.x,quay.boarding.z-quay.berth.z)<3.5);
});
test('Key Lento is navigable through its marked channel and the floatplane slip',()=>{
  assert.ok(quay.channel.length>2);
  for(const [style,route] of [['boat',quay.channel],['seaplane',[quay.plane,at(-24.1,135)]]]){
    trace(route,p=>assert.ok(sim.canPlace({...p,style},[],'water'),style+' at '+JSON.stringify(p)));
  }
  for(const p of [quay.boarding,quay.planeBoarding])assert.ok(world.heightAt(p.x,p.z)>=.59);
  assert.ok(world.roadside.lightsNear(quay.office.x,quay.office.z).some(p=>quay.lights.includes(p)));
});
test('workers carry gear, tend the stall and fish, and regulars arrive for the afternoon return',()=>{
  const first=quay.peopleAt(7),later=quay.peopleAt(12),busy=quay.peopleAt(7,true);
  assert.ok(first.some(p=>p.role==='owner')&&first.some(p=>p.pose==='fish')&&first.some(p=>p.pose==='carry'));
  assert.ok(busy.length>first.length);
  assert.ok(busy.some(p=>p.pose==='sit'));
  const a=first.find(p=>p.id==='marina-hand'),b=later.find(p=>p.id===a.id);
  assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>.2);
  for(const p of busy)assert.equal(world.ground(p.x,p.z),'land');
});
