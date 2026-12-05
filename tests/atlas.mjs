import assert from 'node:assert/strict';
import test from 'node:test';
import {buildStateWorld} from '../state-world.js';
import {createGame} from '../sim.js';

const mesh={box(){},quad(){},tri(){},cyl(){},water(){},material(){}};
const world=buildStateWorld(mesh);

test('every atlas destination has a continuous driving route from Ocean Beach',()=>{
  const game=createGame(world);
  try {
    for(const place of world.places) {
      const route=game.roadRoute(world.spawn,place);
      assert.ok(route.length>=2,place.name);
      for(let i=1;i<route.length;i++) {
        const a=route[i-1],b=route[i];
        const count=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/25));
        for(let j=0;j<=count;j++) {
          const x=a.x+(b.x-a.x)*j/count,z=a.z+(b.z-a.z)*j/count;
          const lane=game.snapToRoad({x,z});
          assert.ok(Math.hypot(lane.x-x,lane.z-z)<3.1,'GPS left the road to '+place.name);
          assert.notEqual(world.ground(x,z),'water','Missing road surface to '+place.name);
        }
      }
    }
  } finally {game.destroy()}
});
test('all named destinations allow fast travel and acceleration from a standstill',()=>{
  const game=createGame(world);
  try {
    game.start('free');
    const original=game.vehicle;
    for(const place of world.places) {
      assert.ok(game.travelTo(place),place.name);
      assert.equal(game.vehicle,original);
      for(let i=0;i<30;i++)game.update(1/60,{throttle:1});
      assert.ok(game.player.speed>.75,'Blocked arrival at '+place.name);
    }
  } finally {game.destroy()}
});

test('the Keys route crosses open channels on drivable decks and returns to inhabited islands',()=>{
  const game=createGame(world);
  try{
    const place=id=>world.places.find(p=>p.id===id);
    const causeway=place('keybridge');
    assert.equal(world.terrain(causeway.x,causeway.z),'water');
    assert.equal(world.ground(causeway.x,causeway.z),'land');
    assert.ok(world.heightAt(causeway.x,causeway.z)>4,'causeway must have a raised deck');
    const route=game.roadRoute(place('marina'),place('milezeroapron'));
    let waterMetres=0,channels=0,wasWater=false;
    for(let i=1;i<route.length;i++){
      const a=route[i-1],b=route[i],length=Math.hypot(b.x-a.x,b.z-a.z);
      const count=Math.max(1,Math.ceil(length/15));
      for(let j=0;j<count;j++){
        const t=j/count,x=a.x+t*(b.x-a.x),z=a.z+t*(b.z-a.z);
        const overWater=world.terrain(x,z)==='water';
        if(overWater&&!wasWater)channels++;
        if(overWater){
          assert.equal(world.ground(x,z),'land');
          waterMetres+=length/count;
        }
        wasWater=overWater;
      }
    }
    assert.ok(channels>=3 && waterMetres>1000,'the offshore route must cross multiple channels');
    assert.equal(world.terrain(place('milezeroapron').x,place('milezeroapron').z),'city');
    const quay=place('gellhornquay');
    let coastAhead=false;
    for(let m=0;m<55;m+=3){
      if(world.terrain(quay.x+m*Math.sin(quay.a),quay.z-m*Math.cos(quay.a))==='water')coastAhead=true;
    }
    assert.ok(coastAhead,'the west-coast waterfront approach must terminate on the shore');
  }finally{game.destroy();}
});

test('a street shared by multiple routes has one physical road surface',()=>{
  const seen=new Set();
  for(const road of world.roads){
    const key=[road.x1+','+road.z1,road.x2+','+road.z2].sort().join('|');
    assert.ok(!seen.has(key),'duplicated street surface at '+key);
    seen.add(key);
  }
});

test('driving directions can use the forward block loop for a waypoint behind the car',()=>{
  const road=(x1,z1,x2,z2)=>({x1,z1,x2,z2,w:8});
  const streets=[road(0,0,100,0),road(100,0,100,14),road(100,14,0,14),road(0,14,0,0)];
  const spawn={x:50,z:0,a:Math.PI/2},goal={x:35,z:0};
  for(const roads of [streets,streets.slice(0,1)]){
    const game=createGame({bounds:{minX:-40,minZ:-40,maxX:150,maxZ:60},
      roads,spawn,places:[],blocks:[],solids:[],ground:()=>'land'});
    try{
      game.start('free');
      const path=game.waypointRoute(goal).filter(p=>Math.hypot(p.x-game.player.x,p.z-game.player.z)>.35);
      assert.ok(path.length);
      if(roads.length>1){
        assert.ok(path[0].x>spawn.x && path.some(p=>p.z===14),'turn at the next junction');
      }else{
        assert.equal(path[0].x,goal.x,'retain the U-turn on a dead-end street');
      }
    }finally{game.destroy()}
  }
});

test('an open-water causeway carries traffic with dry roadside parking and walkers',()=>{
  const g=createGame(world);
  try{
    g.start('free');g.travelTo('downtown');const townCars=g.cars.length;
    assert.ok(g.travelTo('keybridge'));
    assert.ok(g.cars.length>=2 && g.cars.length<townCars);
    for(const c of g.cars)if(c!==g.vehicle&&!c.driver){
      if(c.style==='boat'||c.style==='seaplane')assert.equal(world.ground(c.x,c.z),'water');
      else assert.notEqual(world.terrain(c.x,c.z),'water');
    }
    for(const p of g.people)assert.notEqual(world.terrain(p.x,p.z),'water');
  }finally{g.destroy()}
});
