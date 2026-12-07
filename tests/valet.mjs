import {finishVehicleTransition} from './helpers/vehicle-transition.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {buildStateWorld} from '../state-world.js';
import {createGame} from '../sim.js';
import {valetFare} from '../valet-job.js';

const mesh={tri(){},quad(){},box(){},cyl(){},water(){},material(){}};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const bearing=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

test('walk, retrieve, park, hand-load two cases and reach the ferry through physics and save restores',()=>{
  const world=buildStateWorld(mesh),site=world.oceanHotel;
  const storage=new Map(),previous=globalThis.localStorage;
  globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
  let g=createGame(world);
  function reload(){
    const phase=g.valetPhase,count=g.valetCompletions,crew=g.protagonist,car=!!g.vehicle,cash=g.cash;
    g.save();g.destroy();g=createGame(world);g.resume();
    assert.equal(g.valetPhase,phase);assert.equal(g.valetCompletions,count);
    assert.equal(g.protagonist,crew);assert.equal(!!g.vehicle,car);assert.equal(g.cash,cash);
    if(phase>0)assert.equal(g.cars.filter(c=>c.hotelTicket).length,1);
  }
  function walk(q,r=.77){
    for(let n=0;n<60*18&&dist(g.player,q)>r;n++)g.update(1/60,{moveY:1,viewAngle:bearing(g.player,q),sprint:true});
    assert.ok(dist(g.player,q)<=r,'walking '+JSON.stringify([g.player,q,g.actionLabel]));
  }
  function drive(q,r=2.7,top=8){
    for(let n=0;n<60*70&&dist(g.player,q)>r;n++){
      const v=g.vehicle,d=dist(v,q),delta=wrap(bearing(v,q)-v.a);
      const speed=Math.min(top,Math.max(2.2,d*.58))*(1-Math.min(.65,Math.abs(delta)*.37));
      g.update(1/60,{throttle:v.speed<speed-.13?1:0,brake:v.speed>speed+.12?1:0,steer:Math.max(-1,Math.min(1,delta*2.65))});
    }
    assert.ok(dist(g.player,q)<=r,'driving '+JSON.stringify([g.player,q,g.vehicle.speed,g.actionLabel]));
  }
  function stop(){
    for(let i=0;i<120&&g.vehicle.speed>.35;i++)g.update(1/60,{brake:1});
  }
  function interact(label){
    assert.equal(g.actionLabel,label,'at '+JSON.stringify(g.player));g.act('interact');finishVehicleTransition(g);
  }
  try{
    g.start('free');const cash=g.cash;g.act('lateCheckout');assert.equal(g.valetPhase,0);assert.equal(g.valetDeskVisit(),false);
    const personal={...g.vehicle};
    g.act('interact');finishVehicleTransition(g);
    walk(site.door,2.9);assert.equal(g.actionLabel,'Enter Palm Court lobby');assert.ok(g.valetDeskVisit());
    const porter=g.protagonist;let handlingSave;reload();
    walk(site.cart,2.1);interact('Tag suitcases');g.act('skip');
    assert.equal(g.valetPhase,2);assert.notEqual(g.protagonist,porter);
    assert.ok(g.people.some(p=>p.lead===porter&&dist(p,site.cart)<3.4));reload();
    assert.equal(g.travelTo('pelicanpier'),false);
    const trail=g.valetWalkRoute.slice(1);
    for(const q of trail)if(g.actionLabel!=='Collect guest coupe')walk(q,q===trail.at(-1)?4.0:.9);
    interact('Collect guest coupe');assert.equal(g.valetPhase,3);assert.equal(g.vehicle.color,'#e7ddc6');reload();
    const driver=g.protagonist;g.act('switch');assert.equal(g.protagonist,driver);
    interact('Exit');assert.equal(g.vehicle,null);assert.equal(g.targetName,'Guest coupe');reload();
    interact('Collect guest coupe');assert.ok(g.vehicle.hotelTicket);assert.equal(g.valetPhase,3);
    assert.equal(g.valetRoadGoal,null);assert.ok(g.valetDriveRoute.length>=3);
    drive(site.garageExit);drive(site.approach,3.8);drive(site.curb,2.5);stop();
    interact('Park at the curb');assert.equal(g.valetPhase,4);assert.equal(g.protagonist,porter);assert.equal(g.vehicle,null);
    const bags=()=>g.items.filter(i=>i.type==='hotel-case');
    assert.equal(bags().length,2);reload();
    for(let i=0;i<2;i++){
      walk(site.cart,2.2);interact('Take suitcase');reload();
      if(i===0)handlingSave=[...storage.values()][0];
      assert.ok(bags().some(b=>dist(b,g.player)<.6));assert.ok(g.people.some(p=>p.lead===porter&&p.pose==='handlebags'));
      walk(g.target,2.7);interact('Stow suitcase');g.update(.15,{});
      assert.ok(bags().some(b=>b.y>.3));reload();
      for(let n=0;n<65;n++)g.update(1/60,{});
      assert.equal(bags().length,1-i);
    }
    assert.equal(g.valetPhase,5);g.act('skip');reload();assert.ok(g.vehicle.hotelTicket);
    assert.equal(g.protagonist,driver);g.act('switch');assert.equal(g.protagonist,driver);
    g.act('interact');finishVehicleTransition(g);assert.equal(g.valetRoadGoal,null);assert.equal(g.valetPhase,5);reload();
    interact('Collect guest coupe');assert.equal(g.valetPhase,5);
    const road=g.valetRoadGoal;assert.ok(road&&dist(g.vehicle,road)>420);
    assert.ok(g.startAutoDrive(road));
    for(let i=0;i<60*185&&g.autoDriving;i++)g.update(1/60,{});
    assert.ok(dist(g.player,road)<28,'autodrive '+JSON.stringify([g.player,road]));
    drive(site.dropoff,3.1);stop();interact('Let guest out');
    assert.equal(g.valetCompletions,1);assert.ok(g.valetLastPay>=220&&g.valetLastPay<=300);
    assert.equal(g.cash,cash+g.valetLastPay);assert.ok(g.people.some(p=>p.role==='guest'&&p.pose==='luggage'));
    g.act('interact');finishVehicleTransition(g);reload();assert.equal(g.cash,cash+g.valetLastPay);assert.equal(g.valetCompletions,1);
    assert.ok(g.cars.some(c=>c.style===personal.style&&c.color===personal.color&&dist(c,personal)<1),'parked personal car survives streaming and save');
    g.act('switch');assert.equal(g.protagonist,porter);
    g.act('lateCheckout');assert.equal(g.valetPhase,0);g.act('roam');assert.equal(g.valetPhase,-1);
    g.act('keyLento');assert.equal(g.marinaPhase,0);g.act('lateCheckout');assert.equal(g.valetPhase,-1);
    // On a different playthrough, abandon the ticket with a suitcase in hand.
    // The guest car at the curb must never replace the player's own vehicle.
    g.destroy();storage.set([...storage.keys()][0],handlingSave);g=createGame(world);g.resume();
    assert.equal(g.valetPhase,4);g.act('roam');reload();
    assert.equal(g.valetPhase,-1);assert.equal(g.cash,cash);assert.equal(g.valetCompletions,0);
    assert.ok(!g.items.some(i=>i.type==='hotel-case'));assert.ok(!g.cars.some(c=>c.hotelTicket));
    assert.equal(g.people.filter(p=>p.lead).length,2);
    walk(site.door,2.8);assert.ok(g.valetDeskVisit());reload();
    assert.equal(g.valetPhase,1);assert.equal(g.cars.filter(c=>c.hotelTicket).length,1);
    const replay=JSON.parse([...storage.values()][0]).valet;
    assert.equal(replay.personal.color,personal.color);assert.ok(dist(replay.personal,personal)<.05);
  }finally{g.destroy();if(previous)globalThis.localStorage=previous;else delete globalThis.localStorage;}
});

test('the public hotel link parks in visitor parking and walking directions clear an existing parked car',()=>{
  const world=buildStateWorld(mesh),site=world.oceanHotel,storage=new Map(),previous=globalThis.localStorage;
  globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
  let g=createGame(world);
  function approach(){
    g.act('lateCheckout');g.act('interact');finishVehicleTransition(g);assert.equal(g.vehicle,null);
    for(let i=0;i<60*35&&!g.valetAtHotel;i++){
      const way=g.valetWalkRoute[1];
      g.update(1/60,{moveY:1,sprint:true,viewAngle:bearing(g.player,way)});
    }
    assert.ok(g.valetAtHotel,'entrance reached following the route from '+JSON.stringify(g.player));
    assert.equal(g.actionLabel,'Enter Palm Court lobby');
    assert.ok(g.valetDeskVisit());assert.equal(g.valetPhase,1);
  }
  try{
    g.start('free');g.act('switch');const car=g.vehicle;assert.ok(g.travelTo('oceanhotel'));
    assert.equal(g.vehicle,car);assert.ok(dist(car,site.parking)<.05);approach();assert.equal(g.protagonist,'Jason');
    const waiting=g.cars.find(v=>v.hotelTicket);
    g.act('roam');assert.equal(g.valetPhase,-1);assert.equal(g.cars.filter(v=>v.hotelTicket).length,0);
    assert(g.cars.includes(waiting),'the cancelled ticket leaves the coupe parked at the hotel');
    assert.ok(g.valetDeskVisit());assert.equal(g.cars.filter(v=>v.hotelTicket).length,1);
    assert.equal(g.cars.find(v=>v.hotelTicket),waiting);
    const key=[...storage.keys()][0],saved=JSON.parse(storage.get(key));
    g.destroy();
    // A pre-hotel save on the other side of the boulevard. The driver gets out
    // east of their car. The hotel is west, directly behind its collision hull.
    Object.assign(saved,{x:5620.2823,z:438.8111,a:.0666067,style:'sport',parkedCar:null,side:null});
    delete saved.valet;storage.set(key,JSON.stringify(saved));
    g=createGame(world);g.resume();assert.equal(g.valetPhase,-1);approach();
  }finally{g.destroy();if(previous)globalThis.localStorage=previous;else delete globalThis.localStorage;}
});

test('fare pays the full tip for an undamaged car and values cosmetic and mechanical damage separately',()=>{
  assert.equal(valetFare({damaged:0}),300);
  const scuff=valetFare({damaged:0,panelDepths:[.04,0,0,0]});
  const hit=valetFare({damaged:.22,panelDepths:[.23,.15,.1,.03]});
  assert.ok(scuff<300&&scuff>hit&&hit>220);
  assert.equal(valetFare({damaged:1,panelDepths:[1,1,1,1]}),220);
});
