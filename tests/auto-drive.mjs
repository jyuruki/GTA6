import assert from 'node:assert/strict';
import test from 'node:test';
import {buildWorld} from '../world.js';
import {buildStateWorld} from '../state-world.js';
import {createGame} from '../sim.js';

const sink={tri(){},quad(){},cyl(){},box(){},water(){},material(){}};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

function drive(game,seconds){
  let largestStep=0,peak=0;
  const car=game.vehicle;
  for(let i=0;i<seconds*20&&game.autoDriving;i++){
    const before={...game.player};
    game.update(.05);
    peak=Math.max(peak,game.player.speed);
    largestStep=Math.max(largestStep,distance(before,game.player));
  }
  assert.equal(game.vehicle,car);
  assert.ok(largestStep<1.6,'auto-drive travels continuously in the occupied vehicle');
  return peak;
}

for(const [mode,from,to] of [['state','keybridge','milezeroapron'],['city',null,'downtown']]){
  test('auto-drive reaches a road waypoint in live '+mode+' traffic',()=>{
    const world=(mode==='state'?buildStateWorld:buildWorld)(sink),events=[];
    const game=createGame(world,{event:e=>events.push(e)});
    try{
      game.start('free');if(from)assert.ok(game.travelTo(from));
      const dest=world.places.find(p=>p.id===to),end=game.snapToRoad(dest);
      assert.ok(game.startAutoDrive(dest));
      assert.ok(game.autoDriveRoute.length>=2);
      assert.ok(drive(game,550)>4);
      assert.ok(events.includes('auto-arrived'),game.toast);
      assert.ok(distance(end,game.player)<4);
      assert.equal(game.autoDriving,false);
      assert.equal(game.player.speed,0);
    }finally{game.destroy();}
  });
}
function fixture(){
  const world={kind:'state',spawn:{x:0,z:0,a:0},bounds:{minX:-200,maxX:200,minZ:-220,maxZ:220},
    roads:[{x1:0,z1:-190,x2:0,z2:190,w:12},{x1:80,z1:-180,x2:80,z2:180,w:10}],
    places:[{id:'road',x:0,z:-80,name:'Road'}],blocks:[],solids:[],ground:()=>'land'};
  const game=createGame(world);game.start('free');
  game.cars.splice(0,game.cars.length,game.vehicle);
  return game;
}
test('map pause, manual takeover, disconnected roads and vehicle exit',()=>{
  const g=fixture(),goal={x:0,z:-70};
  try{
    assert.equal(g.startAutoDrive({x:80,z:0}),false);
    assert.equal(g.startAutoDrive(null),false);
    g.act('pause');assert.equal(g.startAutoDrive(goal),true);
    const start={...g.player};g.update(.12);assert.deepEqual(g.player,start);g.resume();
    g.update(.1);assert.ok(g.player.speed>0);
    for(const key of ['steer','brake','throttle','handbrake']){
      assert.ok(g.startAutoDrive(goal));g.update(.03,{[key]:1});assert.equal(g.autoDriving,false,key);
    }
    assert.ok(g.startAutoDrive(goal));g.act('interact');
    assert.equal(g.vehicle,null);assert.equal(g.canAutoDrive,false);assert.equal(g.autoDriving,false);
    assert.equal(g.startAutoDrive(goal),false);
  }finally{g.destroy();}
});
test('a parked car can be passed and starting in the opposite direction can turn around',()=>{
  const g=fixture(),goal={x:0,z:77};
  try{
    g.cars.push({id:1003,x:-2.28,z:43,a:Math.PI,style:'sedan',speed:0,damaged:0});
    assert.ok(g.startAutoDrive(goal));assert.ok(drive(g,85)>4);
    assert.equal(g.toast,'Arrived at waypoint');
    assert.ok(distance(g.player,goal)<4);assert.equal(g.vehicleHealth,100);
  }finally{g.destroy();}
});
