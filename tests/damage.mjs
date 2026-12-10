import test from 'node:test';
import assert from 'node:assert/strict';
import {damageVehicle} from '../damage.js';
import {createGame} from '../sim.js';
import {createCollisionWorld} from '../physics.js';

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
    damageVehicle(v,19,-x,-z);
    const first=v.crush[0];
    assert.ok(first>.58&&first<.68);
    assert.ok(v.crush.slice(1).every(n=>n<1e-10));
    damageVehicle(v,23,-x,-z);
    assert.equal(v.crush[0],1);
    damageVehicle(v,7,x,z);
    assert.ok(v.crush[1]>.03&&v.crush[1]<.05);
    damageVehicle(v,19,-z,x);
    assert.ok(v.crush[2]>.45&&v.crush[3]<1e-10);
    damageVehicle(v,19,z,-x);
    assert.ok(v.crush[3]>.45);
  }
});
test('a wall strike dents only the front, sustained contact does not grind it, and a second hard crash destroys the car',()=>{
  const game=roadGame({x:0,z:27,a:0},[wall]);
  const car=game.vehicle;
  drive(game,200,{throttle:1});
  const first=car.crush.slice();
  assert.ok(first[0]>.36&&first[0]<.95);
  assert.deepEqual(first.slice(1),[0,0,0]);
  drive(game,90,{throttle:1});
  assert.deepEqual(car.crush,first,'holding the throttle against the wall must not grind through the body');
  drive(game,440,{brake:1});
  for(let i=0;i<500&&!car.destroyed;i++)game.update(dt,{throttle:1});
  // Fatal wear invokes the explosion system, which deliberately deforms every
  // panel into a wreck. Check that transition instead of treating it as a hit
  // to an unrelated panel. The first crash above still verifies collision sides.
  assert.equal(car.destroyed,true);
  assert.ok(car.crush[0]>first[0]+.10);
  assert.equal(car.damaged,1);
  assert.deepEqual(car.crush,[1,1,1,1]);
  assert.equal(car.speed,0);
  assert.equal(game.sky.bursts.filter(b=>b.kind==='vehicle').length,1);
  drive(game,30,{throttle:1});
  assert.equal(game.sky.bursts.filter(b=>b.kind==='vehicle').length,1,'a wreck cannot explode again while the accelerator is held');
  game.destroy();
});
test('reversing into a wall bends the rear at attainable reverse speed',()=>{
  const game=roadGame({x:0,z:-11,a:0},[wall]);
  drive(game,200,{brake:1});
  const [front,rear,left,right]=game.vehicle.crush;
  assert.ok(rear>.04&&rear<.065);
  assert.ok(game.vehicleHealth>=95&&game.vehicleHealth<100);
  assert.deepEqual([front,left,right],[0,0,0]);
});
test('rear-ending a parked car damages the facing panels on both vehicles',()=>{
  const game=roadGame({x:0,z:8,a:0});
  const car=game.vehicle,parked={id:300,style:'sedan',x:0,z:0,a:0,speed:0,damaged:0};
  game.cars.push(parked);
  car.speed=16;
  for(let i=0;i<45&&!car.crush?.[0];i++)game.update(dt,{});
  assert.ok(car.crush[0]>.05&&car.crush[0]<.09);
  assert.ok(parked.crush[1]>.035&&parked.crush[1]<car.crush[0], 'the heavier sedan loses less velocity than the sports car');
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
  assert.ok(dents[2]>.04&&dents[2]<.08);
  assert.ok([dents[0],dents[1],dents[3]].every(value=>value<1e-10));
  assert.ok(traffic.crush[0]>.01&&traffic.crush[0]<dents[2]);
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

test('parking taps, even with the accelerator kept down, leave the car in working order',()=>{
  const game=roadGame({x:0,z:2.40,a:0},[wall]),car=game.vehicle;
  car.speed=2.25; // 5 mph
  drive(game,600,{throttle:1});
  assert.equal(game.vehicleHealth,100);
  assert.deepEqual(car.crush||[0,0,0,0],[0,0,0,0]);
  assert.equal(game.health,100);
});

test('repeated minor impacts can only dent a panel shallowly',()=>{
  const car={a:0};
  for(let n=0;n<100;n++)damageVehicle(car,4.47,0,1);
  assert.ok(car.crush[0]>0&&car.crush[0]<.012,'ten-mph bumps have a small finite crush budget');
  assert.equal(car.damaged,0);
  damageVehicle(car,24.6,0,1);
  assert.ok(car.crush[0]>.95&&car.damaged>.55,'a 55 mph barrier strike still crushes the nose');
  const depth=car.crush[0],wear=car.damaged;
  damageVehicle(car,4.47,0,1);
  assert.equal(car.crush[0],depth);assert.equal(car.damaged,wear);
});

test('brushing a wall at road speed causes damage only at the inward speed',()=>{
  const a=Math.PI/2-.075,game=roadGame({x:-8,z:1.70,a},[wall]),car=game.vehicle;
  car.speed=21;
  drive(game,45,{});
  assert.ok(car.x>5&&car.z>1.20,'the bumper touched the wall and continued parallel to it');
  assert.equal(game.vehicleHealth,100);
  assert.deepEqual(car.crush||[0,0,0,0],[0,0,0,0]);
});

test('closing speeds split between two cars but a hard head-on collision still crushes both',()=>{
  for(const [movingSpeed,otherSpeed,crash] of [[16,14,false],[16,-22,true]]){
    const game=roadGame({x:0,z:4.60,a:0}),car=game.vehicle;
    const parked={id:302,style:car.style,x:0,z:0,a:otherSpeed>0?0:Math.PI,speed:Math.abs(otherSpeed),damaged:0};
    car.speed=movingSpeed;game.cars.push(parked);
    drive(game,2,{});
    if(crash){
      assert.ok(car.crush[0]>.44&&parked.crush[0]>.44);
      assert.ok(car.damaged>.2&&parked.damaged>.2);
    }else{
      assert.equal(car.damaged,0);assert.equal(parked.damaged,0);
      assert.deepEqual(car.crush||[0,0,0,0],[0,0,0,0]);
    }
  }
});

test('an offset contact spins a traffic car, keeps its hull solid, and hands it back to its driver',()=>{
  const city={bounds:{minX:-200,maxX:200,minZ:-200,maxZ:200},blocks:[],ground:()=>'land'};
  const spatial=createCollisionWorld(city);
  for(const side of [-1,1]){
    const game=roadGame({x:side*5,z:1.5,a:-side*Math.PI/2}),car=game.vehicle;
    const from={x:-2.1,z:100},to={x:-2.1,z:-100};
    const npc={id:302,style:'sedan',x:0,z:0,a:0,speed:3,cruise:3,driver:'traffic',
      nav:{from,to,edge:{length:200,w:12},t:100,lateralOffset:2.1}};
    game.cars.push(npc);car.speed=16;
    let headingChange=0,hadMotion=false;
    for(let i=0;i<230;i++){
      game.update(dt,{});
      headingChange=Math.max(headingChange,side*npc.a);
      hadMotion||=!!npc.impactMotion;
      assert.ok(spatial.canPlace(car,[npc]),'the rotating body cannot clip through its neighbour');
    }
    assert.ok(headingChange>Math.PI/3,'the two offsets produce visibly opposite rotations');
    assert.ok(hadMotion&&!npc.impactMotion,'the driver regains vehicle control as the slide settles');
    assert.equal(npc.driver,'traffic');
    assert.ok(Math.abs((100-npc.z)-npc.nav.t)<3,'lane progress restarts at the displaced car');
  }
});

test('traffic can also rotate the player, while a centred bumper hit has no yaw',()=>{
  const game=roadGame({x:0,z:0,a:0}),player=game.vehicle;
  const from={x:-100,z:0},to={x:100,z:0},offset=1.6;
  const npc={id:303,style:'sedan',x:-4.8,z:offset,a:Math.PI/2,speed:16,cruise:16,driver:'traffic',
    nav:{from,to,edge:{length:200,w:12},t:95.2,lateralOffset:offset}};
  game.cars.push(npc);
  drive(game,45,{});
  assert.ok(Math.abs(player.a)>.48&&Math.abs(player.x)>1,'the player chassis translates and rotates from the incoming hit');
  const straight=roadGame({x:0,z:8,a:0}),car=straight.vehicle;
  const parked={id:304,style:'sedan',x:0,z:0,a:0,speed:0};
  straight.cars.push(parked);car.speed=16;drive(straight,24,{});
  assert.ok(Math.abs(parked.a)<.01&&parked.z<-1);
});
