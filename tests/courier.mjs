import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../sim.js';
import {createLoadout} from '../loadout.js';
import {buildWorld} from '../world.js';
import {buildStateWorld} from '../state-world.js';
import {finishVehicleTransition} from './helpers/vehicle-transition.js';
const geo={box(){},quad(){},tri(){},cyl(){},water(){},material(){}};
for(const [mode,build] of [['Story',buildWorld],['Explore',buildStateWorld]]){
  test(mode+' has working delivery contracts, both handoffs survive a save and payment happens once',()=>{
    const old=globalThis.localStorage,data=new Map();
    globalThis.localStorage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
    const w=build(geo);let g;
    function reopen(){g?.destroy();g=createGame(w);g.start('free')}
    function approach(){
      const t=g.courier.target;
      Object.assign(g.player,{x:t.x,z:t.z});g.update(.016);
      assert.equal(g.actionLabel,g.courier.label);
      assert(g.courier.actors(g.player,g.time).some(a=>a.id===t.actor.id));
      g.act('interact');
    }
    try{
      reopen();const before=g.cash;g.act('courier-round');
      const first=g.courier.target;assert(g.sideActive&&first);
      g.act('interact');finishVehicleTransition(g);approach();
      assert(g.courier.carrying);const second=g.courier.target;assert.notEqual(second.id,first.id);
      g.save();reopen();assert.equal(g.courier.target.id,second.id);assert(g.courier.carrying);
      approach();assert.notEqual(g.courier.target.id,second.id);approach();
      assert(!g.sideActive);assert.equal(g.courier.completed,1);assert.equal(g.courier.history[0].kind,'round');
      const pay=g.courier.history[0].pay;assert.equal(g.cash,before+pay);reopen();assert.equal(g.cash,before+pay);
      g.act('courier-fragile');approach();g.courier.impact(10);g.courier.impact(15,10);g.courier.impact(15,15);assert.match(g.objective,/70%/);
      const payout=g.courier.snapshot().current.payout;approach();assert.equal(g.courier.history[0].pay,payout+35);
      g.act('courier-market');g.act('roam');assert(!g.courier.active);assert.equal(g.courier.completed,2);
      if(mode==='Explore'){
        const gear=createLoadout(g,w,()=>{}),vendor=gear.shop;assert(vendor.outfitter);
        Object.assign(g.player,{x:vendor.x,z:vendor.z});assert(gear.inRange);assert.equal(gear.action,'Browse supplies');
        const balance=g.cash;assert(gear.restock());assert.equal(g.cash,balance-25);assert.match(gear.ammo,/12 \/ 72/);
      }
    }finally{g?.destroy();globalThis.localStorage=old}
  });
}
