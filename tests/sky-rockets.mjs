import test from 'node:test';
import assert from 'node:assert/strict';
import {createSkyTraffic} from '../sky-rockets.js';
import {visitSkyTraffic} from '../sky-traffic-art.js';
import {createAirSupport} from '../police-air.js';
import {createCollisionWorld} from '../physics.js';
import {createGame} from '../sim.js';
import {createLoadout} from '../loadout.js';
import {finishVehicleTransition} from './helpers/vehicle-transition.js';

function fixture(extra={}){
  return {kind:'state',heightAt:()=>0,ground:()=>'land',spawn:{x:0,z:10,a:0},
    bounds:{minX:-500,maxX:500,minZ:-500,maxZ:500},blocks:[],roads:[{x1:0,z1:-340,x2:0,z2:340,w:12}],
    places:[{id:'beach',x:20,z:20},{id:'milezeroapron',x:280,z:300}],...extra};
}
function rig(extra={}){
  const w=fixture(extra),spatial=createCollisionWorld(w),cars=[],units=[],events=[];
  const sky=createSkyTraffic(w,spatial,{cars:()=>cars,air:()=>units,disableAir:u=>{u.phase='falling'},hitCar:v=>{v.tagged=true},onImpact:(kind,p)=>events.push({kind,x:p.x,y:p.y,z:p.z})});
  const player={x:20,z:20};
  const tick=(s,enabled=true)=>{for(let n=0;n<Math.ceil(s*60);n++)sky.tick(1/60,enabled,player)};
  return {w,player,cars,units,events,sky,tick};
}
const aim=(from,to)=>({...from,tx:to.x,ty:to.y,tz:to.z});

test('a moving plane can be selected directly overhead, with a visible projectile, fall and saved recovery',()=>{
  const {sky,events,tick,player}=rig();
  tick(.02,false);assert.equal(sky.scene.planes.length,0);tick(.02);
  const [plane]=sky.scene.planes;assert.equal(sky.scene.planes.length,2);
  const cam={x:plane.x,y:3.1,z:plane.z},muzzle={x:cam.x+2,y:1.43,z:cam.z+2};
  assert(sky.launch(muzzle,0,Math.PI/2,aim(cam,plane)));
  assert.equal(sky.scene.rockets.length,1);assert.equal(events.length,0);
  let vertices=0;visitSkyTraffic(sky.scene,[cam.x,cam.y,cam.z],(a,b,c)=>{assert([...a,...b,...c].every(Number.isFinite));vertices++});assert(vertices>80);
  tick(.65);assert.equal(events[0].kind,'plane');assert.equal(plane.state,'falling');assert.equal(sky.scene.rockets.length,0);assert(sky.scene.bursts.length);
  const record=sky.snapshot(),y=plane.y;sky.restore(record);assert.equal(plane.state,'falling');assert.equal(plane.y,y);
  tick(6);assert.equal(plane.state,'away');assert(events.some(e=>e.kind==='airframe'));
  tick(39);assert.equal(plane.state,'away','restocking stays out of sight');
  player.x=900;tick(.03);assert.equal(plane.state,'flying');
});

test('camera sees over a wall but muzzle path still stops on its near face; ceiling and ground also terminate shots',()=>{
  const {sky,tick,events}=rig({blocks:[{x:0,z:0,w:12,d:.20,baseY:0,h:2.2}]});
  const car={style:'van',x:0,y:1.2,z:-12};
  sky.launch({x:0,y:1.43,z:2},0,0,aim({x:0,y:6,z:4},car));
  tick(.25);assert.equal(events[0].kind,'building');assert(events[0].z>0);
  sky.launch({x:7,y:1.4,z:3},0,-Math.PI/2);tick(.1);assert.equal(events[1].kind,'ground');
  const indoor=rig({roomRayFraction:(a,b)=>a.y<=3&&b.y>3?(3-a.y)/(b.y-a.y):1});
  indoor.sky.launch({x:0,y:1.43,z:0},0,Math.PI/2);indoor.tick(.1);assert.equal(indoor.events[0].kind,'building');
  assert(Math.abs(indoor.events[0].y-3)<.001);
});

test('road vehicles and dispatched helicopters are hit in world order; disabled units stay offline after restore',()=>{
  const f=rig(),van={style:'van',x:0,z:-5,a:0},unit={x:0,y:0,z:-14,a:0,phase:'orbit'};
  f.cars.push(van);f.units.push(unit);
  f.sky.launch({x:0,y:1.42,z:0},0,0);f.tick(.25);assert(van.tagged);assert.equal(unit.phase,'orbit');
  f.cars.length=0;f.sky.launch({x:0,y:1.42,z:0},0,0);f.tick(.25);assert.equal(unit.phase,'falling');
  assert.deepEqual(f.events.map(e=>e.kind),['vehicle','helicopter']);
  const air=createAirSupport(f.w,createCollisionWorld(f.w)),u=air.units[0];
  assert(u);air.restore([{id:u.id,x:21,y:18,z:22,a:.32,phase:'orbit'}]);
  assert(air.disable(u));const snap=air.snapshot();air.restore(snap);
  for(let i=0;i<320;i++)air.tick(.02,5,f.player,f.player,false);
  assert.equal(u.phase,'grounded');assert.equal(u.beam,null);assert.equal(u.seen,false);
  assert.equal(air.disable(u),false);
});

test('Free play inventory launches through the normal simulation with infinite ammunition and damages the struck car',()=>{
  const w=fixture(),g=createGame(w,{freePlay:true});
  try{
    g.start('free');g.act('interact');finishVehicleTransition(g);
    const gear=createLoadout(g,w,()=>{});gear.choose('launcher');assert.equal(gear.equipped,'launcher');
    const car=g.cars.find(v=>v.style==='sport');assert(car);
    Object.assign(car,{x:12,z:15,a:0,speed:0});Object.assign(g.player,{x:12,z:22,a:0,speed:0});
    assert(gear.fire({heading:0,pitch:0}));assert.equal(g.sky.rockets.length,1);
    for(let i=0;i<30;i++){g.update(1/60);gear.tick(1/60)}
    assert.equal(g.sky.rockets.length,0);assert(car.damaged>.2);assert.match(gear.ammo,/∞/);
    assert.equal(g.sky.planes.length,2);
  }finally{g.destroy()}
});
