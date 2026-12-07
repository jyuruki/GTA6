import {finishVehicleTransition} from './helpers/vehicle-transition.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {buildStateWorld} from '../state-world.js';
import {createGame} from '../sim.js';

const mesh={tri(){},quad(){},box(){},cyl(){},water(){},material(){}};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const bearing=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

test('crew walks into the state marina, boards, works the line, returns, and gets paid once through reloads',()=>{
  const w=buildStateWorld(mesh),yard=w.keyLento,store=new Map();
  const old=globalThis.localStorage;
  globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
  let g=createGame(w);
  function reload(){
    const phase=g.marinaPhase,count=g.marinaCompletions;
    g.save();g.destroy();g=createGame(w);g.resume();
    assert.equal(g.marinaPhase,phase);assert.equal(g.marinaCompletions,count);
    assert.equal(g.cars.filter(v=>v.marinaId==='boat').length,1);
    assert.equal(g.cars.filter(v=>v.marinaId==='plane').length,1);
  }
  function walk(q){
    for(let n=0;n<60*30&&dist(g.player,q)>.65;n++)g.update(1/60,{moveY:1,viewAngle:bearing(g.player,q),sprint:true});
    assert.ok(dist(g.player,q)<.8,'walk '+JSON.stringify([g.player,q]));
  }
  function sail(target,action){
    for(let i=0;i<60*100&&g.actionLabel!==action;i++){
      const v=g.vehicle,delta=wrap(bearing(v,target)-v.a),range=dist(v,target);
      const speed=Math.min(14,Math.max(1.5,(range-3)*.48))*(1-Math.min(.7,Math.abs(delta)*.25));
      g.update(1/60,{throttle:v.speed<speed-.18?1:0,brake:v.speed>speed+.18?1:0,steer:Math.max(-1,Math.min(1,delta*2.7))});
    }
    assert.equal(g.actionLabel,action,'sail '+JSON.stringify([g.player,target,g.actionLabel]));
  }
  try{
    g.start('free');const cash=g.cash;g.act('keyLento');g.act('keyLento');assert.equal(g.marinaPhase,0);
    assert.equal(g.marinaOfficeVisit(),false);
    assert.ok(g.travelTo('keyquay'));const car={...g.vehicle};g.act('interact');finishVehicleTransition(g);
    walk(yard.officeWalk[0]);walk(yard.door);assert.equal(g.actionLabel,'Enter dock office');assert.ok(g.marinaOfficeVisit());reload();
    for(const p of yard.officeWalk)walk(p);walk(yard.boarding);
    assert.equal(g.actionLabel,'Board marina launch');g.act('interact');assert.equal(g.vehicle.marinaId,'boat');reload();
    const starter=g.protagonist;assert.equal(g.routeMode,'direct');
    sail(yard.pickup,'Hand over helm');g.act('interact');g.act('skip');reload();
    assert.ok(g.marinaBusy);g.update(.04,{});assert.ok(g.people.some(p=>p.lead===starter&&p.pose==='line'));
    assert.equal(g.actionLabel,'Hook sample line');g.act('interact');reload();
    const rig=g.items.find(v=>v.type==='sample-case');assert.ok(g.items.some(v=>v.type==='sample-line'));
    for(let i=0;i<110;i++)g.update(1/60,{throttle:1});assert.equal(g.vehicle.speed,0);
    assert.ok(dist(g.items.find(v=>v.type==='sample-case'),rig)>1);
    assert.equal(g.actionLabel,'Haul sample');g.act('interact');g.act('skip');assert.notEqual(g.protagonist,starter);reload();
    sail(yard.berth,'Tie up');g.act('interact');g.act('skip');assert.equal(g.marinaPhase,5);assert.equal(g.vehicle,null);reload();
    for(const p of [...yard.officeWalk].reverse())walk(p);walk(yard.door);
    assert.ok(g.marinaOfficeVisit());reload();assert.equal(g.cash,cash+260);assert.equal(g.marinaCompletions,1);
    assert.ok(g.cars.some(v=>v.style===car.style&&dist(v,car)<2),'The original parked road car survives the boat trip');
    assert.ok(g.marinaOfficeVisit());assert.equal(g.marinaPhase,1);assert.equal(g.cash,cash+260);
  }finally{g.destroy();if(old)globalThis.localStorage=old;else delete globalThis.localStorage;}
});

test('both statewide watercraft are usable off mission and the airborne floatplane resumes at its saved altitude',()=>{
  const w=buildStateWorld(mesh),yard=w.keyLento,store=new Map(),old=globalThis.localStorage;
  globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
  let g=createGame(w);
  try{
    g.start('free');g.travelTo('keyquay');g.act('interact');finishVehicleTransition(g);
    const dock=w.docks.find(d=>d.id==='keyquay');
    const dockPoint=(u,v)=>({x:dock.x+dock.rx*u+dock.fx*v,z:dock.z+dock.rz*u+dock.fz*v});
    for(const q of [yard.officeWalk[0],...yard.officeWalk.slice(1),dockPoint(0,20.8),dockPoint(-16.4,20.8),yard.planeBoarding]){
      for(let i=0;i<60*25&&dist(q,g.player)>.68;i++)g.update(1/60,{moveY:1,sprint:true,viewAngle:bearing(g.player,q)});
      assert.ok(dist(q,g.player)<.85,'reachable slip '+JSON.stringify(q));
    }
    assert.equal(g.actionLabel,'Board floatplane');g.act('interact');assert.equal(g.vehicle.marinaId,'plane');
    for(let i=0;i<60*5;i++)g.update(1/60,{throttle:1});
    assert.ok(g.vehicle.y>8);assert.equal(g.marinaActive,false);
    const height=g.vehicle.y,position={...g.player};
    assert.equal(g.travelTo('keyquay'),false);
    g.save();g.destroy();g=createGame(w);g.resume();
    assert.equal(g.vehicle.marinaId,'plane');assert.equal(g.vehicle.y,height);assert.ok(dist(g.player,position)<.02);
    assert.equal(g.cars.filter(c=>c.marinaId==='plane').length,1);
    assert.equal(g.cars.filter(c=>c.marinaId==='boat').length,1);
  }finally{g.destroy();if(old)globalThis.localStorage=old;else delete globalThis.localStorage;}
});
