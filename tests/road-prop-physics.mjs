import test from 'node:test';
import assert from 'node:assert/strict';
import {createRoadProps} from '../road-prop-physics.js';
import {createCollisionWorld} from '../physics.js';
import {createSceneryStream} from '../state-scenery.js';
import {buildStateWorld} from '../state-world.js';
import {createGame} from '../sim.js';

const mesh={tri(){},quad(){},box(){},cyl(){},water(){},material(){}};
function fixture(wall=false){
  const world={heightAt:()=>0,ground:()=>'land',bounds:{minX:-200,maxX:200,minZ:-200,maxZ:200},
    spawn:{x:0,z:10,a:0},roads:[{x1:0,z1:-175,x2:0,z2:175,w:26}],places:[],
    blocks:wall?[{x:0,z:-5,w:8,d:.4,h:3}]:[],solids:[{x:0,z:0,r:.14,h:7.2}]};
  const props=world.roadProps=createRoadProps(world.heightAt),item={kind:'lamp',x:0,y:0,z:0,h:7.2};
  props.add(item,world.solids[0],(g,o)=>{g.cyl(o.x,o.y+3.6,o.z,.14,.09,7.2,'#77838a',6);g.box(o.x+.6,o.y+7.2,o.z,1.5,.2,.4,'#ffe9c4',0,29)});
  return {world,item,props,phys:createCollisionWorld(world),car:{style:'sedan',a:0,x:0,z:6,speed:15}};
}
test('a parking nudge keeps the mount, but a swept strike releases it and still stops at the wall behind',()=>{
  const {world,props,phys,item,car}=fixture(true);
  car.speed=2;assert.equal(phys.move(car,0,0,-9,[]).length,1);assert.equal(item.loose,undefined);
  car.z=6;car.speed=15;
  const contacts=phys.move(car,0,0,-15,[]);
  assert.ok(item.loose);assert.equal(contacts.length,1);assert.equal(contacts[0].obstacle.z,world.blocks[0].z);
  assert.ok(car.z<0&&car.z>-5);assert.equal(phys.hitAtHeight({x:0,z:0},.1,6),false);
  for(let i=0;i<240;i++)props.update(1/60);
  assert.equal(props.movingCount,0);props.restore(props.save());assert.equal(props.movingCount,0,'resting furniture stays asleep on reload');
  assert.ok(item.loose.mesh.world.every(p=>p[1]>=-.001&&p[1]<1.2),'the actual mesh rests on the ground');
  assert.ok(!item.loose.mesh.faces.some(f=>f[4]===29),'disconnected bulbs stop glowing');
  let drawn=0;props.drawNear(200,200,24,()=>drawn++);assert.equal(drawn,0);
  props.drawNear(0,0,24,()=>drawn++);assert.ok(drawn>=12);
});
test('a settled lamp can be nudged again, and a game save resumes the fallen furniture',()=>{
  const {world,item,props,phys,car}=fixture();phys.move(car,0,0,-9,[]);
  for(let i=0;i<240;i++)props.update(1/60);
  const center=item.loose.collider;
  const previous=item.loose.x;
  Object.assign(car,{x:center.x-5,z:center.z,a:Math.PI/2,speed:12});
  assert.equal(phys.move(car,car.a,8,0,[]).length,0);
  for(let i=0;i<45;i++)props.update(1/60);
  assert.ok(item.loose.x>previous+.15,'second impact moves the loose body');

  const storage=new Map(),prior=globalThis.localStorage;
  globalThis.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
  try{
    const game=createGame(world);game.start('free');game.save();game.destroy();
    const other=fixture();const resumed=createGame(other.world);resumed.start('free');
    assert.deepEqual(other.props.save(),props.save());
    other.props.restore();assert.ok(!other.item.loose);assert.ok(other.phys.hit({x:0,z:0},.1));
    resumed.destroy();
  }finally{if(prior)globalThis.localStorage=prior;else delete globalThis.localStorage}
});
test('actual statewide lamp tiles drop the upright mesh and cached light pool without moving the camera',()=>{
  const world=buildStateWorld(mesh),props=world.roadProps;
  assert.ok(world.roadside.counts.lamp>4000&&world.roadside.counts.bin>100&&world.roadside.counts.beachLamp>0&&world.roadside.counts.bench>0&&world.roadside.counts.bend>0);
  const pole=world.solids.find(s=>s.prop?.kind==='lamp').prop;
  const tx=Math.floor(pole.x/world.sceneryTileSize),tz=Math.floor(pole.z/world.sceneryTileSize);
  const lights=world.roadside.lightsNear(pole.x,pole.z),lamp=lights.find(l=>Math.abs(l.y-(pole.y+pole.h+.04))<.01&&Math.hypot(l.x-pole.x,l.z-pole.z)<4);
  assert.ok(lamp,'real roadside lamp projects a light pool');
  const shining=()=>world.roadside.lighting(pole.x,pole.z).at(lamp.x,lamp.z).includes(lamp);
  assert.equal(shining(),true);
  function draw(x,z,lod){
    let upright=0;
    world.drawSceneryTile({...mesh,street(p){
      if(p.item!==pole)return;
      assert.equal(p.x,pole.x);assert.equal(p.z,pole.z);
      assert.ok(['Broadway','Local'].includes(p.model.key));upright++;
    }},x,z,lod);
    return upright;
  }
  let removed=0;
  const stream=createSceneryStream(world,draw,()=>removed++,0);
  stream.update(pole.x,pole.z);let before;stream.forEach(n=>before=n);assert.ok(before>0);
  assert.ok(props.strike({prop:pole},{style:'sport',speed:12},1,0,{nx:-1,nz:0}));
  stream.update(pole.x,pole.z);let after;stream.forEach(n=>after=n);assert.equal(after,0);assert.equal(removed,1);
  assert.equal(draw(tx,tz,1),0);assert.ok(!world.roadside.lightsNear(pole.x,pole.z).includes(lamp));
  assert.equal(shining(),false);
  props.restore();assert.equal(shining(),true);stream.update(pole.x,pole.z);stream.forEach(n=>assert.equal(n,before));stream.dispose();
});
