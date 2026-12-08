import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../sim.js';
import {createLoadout,salesCounter,clerkPosition} from '../loadout.js';
import {buildStateWorld} from '../state-world.js';
import {buildWorld} from '../world.js';
import {finishVehicleTransition} from './helpers/vehicle-transition.js';

const mesh={box(){},quad(){},tri(){},cyl(){},water(){},material(){}};
for(const [name,build,count] of [['campaign',buildWorld,1],['state',buildStateWorld,2]]){
  test(name+' sells ammunition only inside a staffed shop and preserves the buyer’s balance and inventory',t=>{
    const old=globalThis.localStorage,data=new Map();
    globalThis.localStorage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
    t.after(()=>{if(old)globalThis.localStorage=old;else delete globalThis.localStorage});
    const w=build(mesh),shops=w.venues.filter(v=>v.type==='gunshop');assert.equal(shops.length,count);
    let g=createGame(w);t.after(()=>g.destroy());g.start('free');
    let gear=createLoadout(g,w,()=>{});const shop=gear.shop;
    assert(shops.includes(shop));assert(!gear.restock());
    g.act('interact');finishVehicleTransition(g);
    Object.assign(g.player,shop.threshold);assert(!gear.restock());assert(!gear.purchase('moreland'));
    const floor=shop.footprints[0],enter=p=>g.syncInterior(floor.toWorld(p),{id:shop.id,section:'entry',...p});
    enter(shop.entryLocal);assert(!gear.inRange);
    enter(salesCounter);g.cash=375;assert(gear.inRange);
    const clerk={...floor.toWorld(clerkPosition),id:'store-clerk',role:'shopkeeper',indoorSite:shop.id,pose:'talk',health:100};
    w.indoorPeopleAt=()=>[clerk];g.update(.05);assert(gear.staffed);
    const live=g.streetActors().find(p=>p.role==='shopkeeper');live.duel={phase:'flee',start:0,end:9};
    assert(!gear.restock());assert.equal(g.cash,375);delete live.duel;
    g.act('pause');assert(gear.purchase('moreland'));assert.equal(g.cash,25);
    assert(gear.restock('sidearm'));assert.equal(gear.spares('sidearm'),72);
    assert.equal(gear.spares('moreland'),18);assert.equal(g.cash,0);
    assert(!gear.restock('moreland'));assert(!gear.restock('mediator'));assert.equal(g.cash,0);
    g.act('resume');g.save();g.destroy();g=createGame(w);g.start('free');gear=createLoadout(g,w,()=>{});
    assert.equal(g.interior.id,shop.id);assert.equal(gear.spares('sidearm'),72);assert.equal(gear.equipped,'moreland');assert.equal(g.cash,0);
  });
}
