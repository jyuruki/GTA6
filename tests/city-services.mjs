import test from 'node:test';
import assert from 'node:assert/strict';
import {createCityServices} from '../city-services.js';
import {buildStateWorld} from '../state-world.js';
import {createGame} from '../sim.js';

test('purchases, healing, visits and reports survive restore without charging for refused services',()=>{
  const s={cash:100,health:62},car={style:'sedan',damaged:.1,x:5,z:1,fuel:.40};
  let saves=0;const city=createCityServices(s,()=>car,()=>saves++),hospital={id:'h',type:'hospital'},station={id:'p',type:'police'};
  city.visit('h');city.visit('h');city.stop('h','Desk');city.stop('h','Desk');
  city.use('treatment',hospital);assert.equal(s.health,100);assert.equal(s.cash,82);
  city.use('treatment',hospital);assert.equal(s.cash,82);
  city.use('groceries',{id:'g'});assert.equal(s.cash,70);assert.equal(city.record.provisions,3);
  city.consume('provisions');assert.equal(city.record.provisions,3);s.health=70;city.consume('provisions');assert.equal(s.health,92);assert.equal(city.record.provisions,2);
  city.use('drink',{id:'g'});assert.equal(city.record.drinks,1);assert.equal(city.record.provisions,2);
  city.use('report',station);city.use('report',station);assert.equal(city.record.reports,1);
  city.arcade(4);city.arcade(1);assert.equal(city.record.best,4);
  const saved=JSON.parse(JSON.stringify(city.record));city.restore(saved);assert.deepEqual(city.record.visits,['h']);assert.deepEqual(city.record.stops,['h/Desk']);assert.equal(city.record.best,4);
  s.cash=1;city.use('book',{id:'mall'});assert.equal(s.cash,1);assert.equal(city.record.books,0);assert.ok(saves>=7);
});
test('refueling checks the actual forecourt and restores the purchased fuel on reload',()=>{
  const previous=globalThis.localStorage,storage=new Map();
  globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
  const world=buildStateWorld({box(){},cyl(){},tri(){},quad(){},water(){}});
  let game=createGame(world);const v=world.venues.find(s=>s.type==='gas');
  try{
    game.start('free');const cash=game.cash;game.city.use('fuel',v);assert.equal(game.cash,cash);
    assert.ok(game.travelTo(v.id));const price=game.city.price('fuel',v);assert.ok(price>0);game.city.use('fuel',v);
    assert.equal(game.fuel,100);assert.equal(game.cash,cash-price);game.city.use('fuel',v);assert.equal(game.cash,cash-price);
    game.save();game.destroy();game=createGame(world);game.resume();assert.equal(game.fuel,100);assert.equal(game.cash,cash-price);
    game.vehicle.fuel=0;assert.ok(game.emergencyFuel());assert.equal(game.fuel,12);assert.equal(game.emergencyFuel(),false);
  }finally{game.destroy();if(previous)globalThis.localStorage=previous;else delete globalThis.localStorage}
});

test('the optional station till job triggers a wanted star and cannot be collected twice on reload',()=>{
  const g={cash:50,elapsedSeconds:15,sideActive:false};let alarms=0,saves=0;
  const service=createCityServices(g,()=>null,()=>saves++,()=>alarms++);
  const venue={id:'gulfstar',type:'gas'};
  service.use('till',venue);assert.equal(g.cash,85);assert.equal(alarms,1);
  service.restore(JSON.parse(JSON.stringify(service.record)));service.use('till',venue);assert.equal(g.cash,85);
  g.elapsedSeconds=950;g.sideActive=true;service.use('till',venue);assert.equal(g.cash,85);
  g.sideActive=false;service.use('till',venue);assert.equal(g.cash,120);assert.equal(saves,2);
});
