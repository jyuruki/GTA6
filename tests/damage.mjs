import test from 'node:test';
import assert from 'node:assert/strict';
import {damageVehicle} from '../damage.js';
import {createGame} from '../sim.js';

const dt=1/60;
const wall={x:0,z:0,w:70,d:.2};
function roadGame(spawn,blocks=[]){
  const game=createGame({
    bounds:{minX:-200,maxX:200,minZ:-200,maxZ:200},
    roads:[{x1:0,z1:-180,x2:0,z2:180,w:28}],blocks,places:[],spawn,ground:()=>'land'
  });
  game.start('free');
  game.cars.splice(0,game.cars.length,game.vehicle);
  return game;
}
function drive(game,frames,input){
  for(let i=0;i<frames;i++)game.update(dt,input);
}
test('impact normals select the struck end and side at different headings',()=>{
  for(const a of [0,.88,Math.PI/2,Math.PI]){
    const v={a};
    damageVehicle(v,2,0,1);
    assert.equal(v.crush,undefined);
    const x=Math.sin(a),z=-Math.cos(a);
    damageVehicle(v,15,-x,-z);
    const first=v.crush[0];
    assert.ok(first>.45&&first<.55);
    assert.ok(v.crush.slice(1).every(n=>n<1e-10));
    damageVehicle(v,20,-x,-z);
    assert.equal(v.crush[0],1);
    damageVehicle(v,7,x,z);
    assert.ok(v.crush[1]>.16&&v.crush[1]<.22);
    damageVehicle(v,15,-z,x);
    assert.ok(v.crush[2]>.45&&v.crush[3]<1e-10);
    damageVehicle(v,15,z,-x);
    assert.ok(v.crush[3]>.45);
  }
});
test('driving into a wall crushes the front once; another run-up deepens it',()=>{
  const game=roadGame({x:0,z:19,a:0},[wall]);
  const car=game.vehicle;
  drive(game,200,{throttle:1});
  const first=car.crush.slice();
  assert.ok(first[0]>.36&&first[0]<.95);
  assert.deepEqual(first.slice(1),[0,0,0]);
  drive(game,90,{throttle:1});
  assert.deepEqual(car.crush,first,'holding the throttle against the wall must not grind through the body');
  drive(game,140,{brake:1});
  drive(game,260,{throttle:1});
  assert.ok(car.crush[0]>first[0]+.10);
  assert.deepEqual(car.crush.slice(1),[0,0,0]);
});
test('reversing into a wall bends the rear at attainable reverse speed',()=>{
  const game=roadGame({x:0,z:-11,a:0},[wall]);
  drive(game,200,{brake:1});
  const [front,rear,left,right]=game.vehicle.crush;
  assert.ok(rear>.12&&rear<.25);
  assert.deepEqual([front,left,right],[0,0,0]);
});
test('rear-ending a parked car damages the facing panels on both vehicles',()=>{
  const game=roadGame({x:0,z:8,a:0});
  const car=game.vehicle,parked={id:300,style:'sedan',x:0,z:0,a:0,speed:0,damaged:0};
  game.cars.push(parked);
  car.speed=16;
  for(let i=0;i<45&&!car.crush?.[0];i++)game.update(dt,{});
  assert.ok(car.crush[0]>.48&&car.crush[0]<.6);
  assert.ok(Math.abs(car.crush[0]-parked.crush[1])<.001);
  assert.deepEqual(car.crush.slice(1),[0,0,0]);
  assert.deepEqual([parked.crush[0],...parked.crush.slice(2)],[0,0,0]);
});
test('cross traffic striking a stationary player dents the correct door and its own nose',()=>{
  const game=roadGame({x:0,z:0,a:0});
  const from={x:-100,z:-2.1},to={x:100,z:-2.1};
  const traffic={id:301,style:'sedan',x:-3.35,z:0,a:Math.PI/2,speed:15,cruise:15,driver:'traffic',
    nav:{from,to,edge:{length:200,w:10},t:99}};
  game.cars.push(traffic);
  drive(game,4,{});
  const dents=game.vehicle.crush;
  assert.ok(dents[2]>.3&&dents[2]<.56);
  assert.ok([dents[0],dents[1],dents[3]].every(value=>value<1e-10));
  assert.ok(Math.abs(traffic.crush[0]-dents[2])<.001);
});
test('saved panels reload, repair clears them, and older saves retain visible wear',()=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  const values=new Map();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)
  }});
  try{
    const origin={x:0,z:19,a:0};
    const first=roadGame(origin,[wall]);
    drive(first,200,{throttle:1});
    const damage=first.vehicle.crush.slice();
    first.save();
    const second=roadGame(origin,[wall]);
    assert.deepEqual(second.vehicle.crush,damage);
    second.serviceVehicle();
    const third=roadGame(origin,[wall]);
    assert.deepEqual(third.vehicle.crush,[0,0,0,0]);
    assert.equal(third.vehicleHealth,100);
    const [key,value]=[...values][0];
    const legacy=JSON.parse(value);
    delete legacy.crush;
    legacy.damage=.4;
    values.set(key,JSON.stringify(legacy));
    const restored=roadGame(origin,[wall]);
    assert.deepEqual(restored.vehicle.crush,[.4,.4,.4,.4]);
    restored.act('repair');
    assert.deepEqual(restored.vehicle.crush,[0,0,0,0]);
  }finally{
    if(original)Object.defineProperty(globalThis,'localStorage',original);
    else delete globalThis.localStorage;
  }
});
