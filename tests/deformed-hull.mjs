import {finishVehicleTransition} from './helpers/vehicle-transition.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createCollisionWorld} from '../physics.js';
import {damageVehicle,repairVehicleDamage,restoreVehicleDamage} from '../damage.js';
import {panelDepth,vehicleDamageProfile} from '../bodywork.js';

const bounds={minX:-100,minZ:-100,maxX:100,maxZ:100};
const scene=(blocks=[],solids=[],ground=()=>'land')=>createCollisionWorld({bounds,blocks,solids,ground});
const sport=(x,z,crush,a=0)=>({x,z,a,style:'sport',crush});
const front=[.9,0,0,0],side=[0,0,.9,0];
const near=(a,b,tol=.005)=>assert.ok(Math.abs(a-b)<tol,`${a} is outside ${tol} of ${b}`);

test('a shortened nose clears real walls and shoreline, and repair restores its original reach',()=>{
  const wall=scene([{x:0,z:0,w:90,d:.05}]);
  const coast=scene([],[],(x,z)=>z<0?'water':'land');
  for(const terrain of [wall,coast]){
    const car=sport(0,8);
    terrain.move(car,0,0,-50);const clean=car.z;
    car.z=8;car.crush=front.slice();
    terrain.move(car,0,0,-50);const damaged=car.z;
    assert.ok(clean-damaged>.40&&clean-damaged<.60);
    car.z=8;repairVehicleDamage(car);
    terrain.move(car,0,0,-50);near(car.z,clean);
  }
  const car=sport(0,-8,front.slice());wall.move(car,0,0,50);
  near(car.z,-2.2465); // A frontal collision does not shorten the trunk.
});

test('a crushed door admits a pole and an on-foot player while the tyres still block them',()=>{
  const empty=scene(),car=sport(0,0,side.slice()),post=scene([],[{x:-.8,z:0,r:.06}]);
  const door={x:-.8,z:0},tyre={x:-.93,z:-1.37};
  assert.ok(empty.touchesVehicle(tyre,.07,car));
  assert.equal(empty.touchesVehicle(door,.07,car),false);
  assert.ok(post.canPlace(car));
  car.x=3;const [hit]=post.move(car,0,-6,0);
  assert.ok(hit.t>.52); // The post is inside the original door outline at first contact.
  repairVehicleDamage(car);car.x=car.z=0;
  assert.ok(empty.touchesVehicle(door,.07,car));
  assert.equal(post.canPlace(car),false);
});

test('actor-to-actor sweeps and placement use the live hull for either participant',()=>{
  const city=scene();
  const target=sport(0,0,front.slice()),moving=sport(0,-8);
  const [h]=city.move(moving,0,0,18,[target]);
  assert.equal(h.obstacle.actor,target);
  near(moving.z,-3.9594);
  moving.z=-4.10;
  assert.ok(city.canPlace(moving,[target]));
  assert.ok(city.canPlace(target,[moving]));
  repairVehicleDamage(target);
  assert.equal(city.canPlace(moving,[target]),false);
  assert.equal(city.canPlace(target,[moving]),false);
  const advancing=sport(0,8,front.slice()),parked=sport(0,0);
  city.move(advancing,0,0,-18,[parked]);near(advancing.z,3.9594);
});

test('turning past a wall uses the deformed leading corner and keeps the rotation pivot fixed',()=>{
  const city=scene([{x:2.15,z:-1,w:.1,d:8}]);
  const intact=sport(0,0),crushed=sport(0,0,front.slice());
  city.move(intact,Math.PI/2,0,0);city.move(crushed,Math.PI/2,0,0);
  assert.ok(intact.a<.7);
  near(crushed.a,Math.PI/2);near(crushed.x,0);near(crushed.z,0);
});

test('left and right pole strikes leave different visible and physical bumper corners',()=>{
  for(const sx of [-1,1]){
    const post=scene([],[{x:.82*sx,z:0,r:.13}]),car=sport(0,8);
    const [hit]=post.move(car,0,0,-20);
    damageVehicle(car,25,hit.nx,hit.nz,0,hit.point);
    near(hit.point.x,.82*sx);near(hit.point.z,.13);
    const profile=vehicleDamageProfile(car);
    assert.ok(panelDepth(profile,0,sx)>panelDepth(profile,0,-sx)*3);
    car.x=car.z=0;
    const matching={x:.8*sx,z:-1.90},opposite={x:-.8*sx,z:-1.90};
    const empty=scene();
    assert.equal(empty.touchesVehicle(matching,.02,car),false);
    assert.equal(empty.touchesVehicle(opposite,.02,car),true);
    const saved={damage:car.damaged,crush:car.crush.slice(),panelDepths:car.panelDepths.slice()};
    const restored=sport(0,0);
    restoreVehicleDamage(restored,JSON.parse(JSON.stringify(saved)));
    assert.equal(empty.touchesVehicle(matching,.02,restored),false);
    assert.deepEqual(vehicleDamageProfile(restored),profile);
    const before=restored.panelDepths.slice();
    damageVehicle(restored,12,0,1,0,{x:-sx*.8,z:-1.9,span:.10});
    assert.ok(before.every((depth,i)=>restored.panelDepths[i]>=depth),'another strike cannot unfold earlier dents');
    repairVehicleDamage(restored);
    assert.equal(empty.touchesVehicle(matching,.02,restored),true);
  }
});

import {createGame} from '../sim.js';

test('parked and occupied saves restore damaged clearance; service safely expands the footprint',()=>{
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage'),saved=new Map();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)
  }});
  try{
    const world={bounds,blocks:[{x:0,z:0,w:60,d:.15}],solids:[],places:[],
      roads:[{x1:0,z1:-90,x2:0,z2:90,w:20}],spawn:{x:0,z:32,a:0},ground:()=>'land'};
    const newGame=()=>{const g=createGame(world);g.start('free');return g;};
    const first=newGame(),v=first.vehicle;
    first.cars.splice(0,first.cars.length,v);
    for(let i=0;i<280;i++)first.update(1/60,{throttle:1});
    assert.ok(v.crush[0]>.4);
    first.save();
    const parkedPosition={x:v.x,z:v.z},depths=v.panelDepths.slice();
    const seated=newGame();
    near(seated.vehicle.x,parkedPosition.x);near(seated.vehicle.z,parkedPosition.z);
    seated.act('interact');finishVehicleTransition(seated);assert.equal(seated.vehicle,null);
    const renewed=newGame();
    assert.equal(renewed.vehicle,null);
    renewed.act('interact');finishVehicleTransition(renewed);const restored=renewed.vehicle;
    assert.equal(restored.style,v.style);assert.deepEqual(restored.panelDepths,depths);
    near(restored.x,parkedPosition.x);near(restored.z,parkedPosition.z);
    const city=createCollisionWorld(world),hypothetical={...restored,crush:null};
    assert.equal(city.canPlace(hypothetical),false,'repairing in place would put the straight bumper through the wall');
    assert.ok(renewed.serviceVehicle('#765432'));
    assert.deepEqual(restored.crush,[0,0,0,0]);assert.equal(restored.panelDepths,undefined);
    assert.ok(city.canPlace(restored,renewed.cars));
    const afterService=newGame();
    near(afterService.vehicle.x,restored.x);near(afterService.vehicle.z,restored.z);
    assert.equal(afterService.vehicle.color,'#765432');
  }finally{
    if(old)Object.defineProperty(globalThis,'localStorage',old);else delete globalThis.localStorage;
  }
});
