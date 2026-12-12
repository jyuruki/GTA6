import assert from 'node:assert/strict';
import test from 'node:test';
import {motorCatalog,availableColors,seriesFor,carSpec} from '../motor-catalog.js';
import {createGame} from '../sim.js';
import {getSoftwareVehicleGeometry} from '../render.js';
import {assembleMotor} from '../studio-motor.js';
import {pavedTopSpeed,roadStats} from '../vehicle-handling.js';

const road={roads:[{x1:0,z1:-180,x2:0,z2:180,w:12}],bounds:{minX:-190,maxX:190,minZ:-190,maxZ:190},ground:()=>'land',spawn:{x:0,z:0,a:0},places:[],blocks:[]};
const color=availableColors[1][1];

test('each fleet model has real geometry, a matching cabin class and a reduced traffic model',()=>{
  assert.equal(new Set(motorCatalog.map(v=>v.name)).size,48);
  assert.equal(new Set(motorCatalog.map(v=>v.shell)).size,19);
  for(const def of motorCatalog){
    const v={style:def.style,model:def.name};
    assert.equal(carSpec(v),def);
    assert.equal(pavedTopSpeed(v),def.handling[0]);
    assert.deepEqual(roadStats(v),def.handling);
    assert.equal(seriesFor(def.style,-2),seriesFor(def.style,2));
    const raw=getSoftwareVehicleGeometry(v.style,color,null,null,v.model),mats=new Set();
    assert(raw.every(Number.isFinite));
    for(let i=9;i<raw.length;i+=10)mats.add(raw[i]);
    for(const k of [1,34,38,39,4,19,23,24])assert(mats.has(k),v.model+' material '+k);
    let far=0;
    assembleMotor({tri(){far++}},def,color,'far');
    assert(far>100&&far<raw.length/30*.06);
  }
});

test('rentals check funds, preserve the original car and restore name, paint and handling',t=>{
  const prev=globalThis.localStorage,saved=new Map();
  globalThis.localStorage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)};
  t.after(()=>globalThis.localStorage=prev);
  let game=createGame(road);
  t.after(()=>game.destroy());
  game.start('free');game.act('pause');
  let start=game.vehicle;
  assert(game.rentVehicle('invalid',color).error);
  assert(game.rentVehicle('Cenit V12','invalid').error);
  game.cash=10;assert(game.rentVehicle('Cenit V12',color).error);
  assert.equal(game.cash,10);assert.equal(game.vehicle,start);
  game.cash=180;
  assert.equal(game.rentVehicle('Cenit V12',color).fee,68);
  assert(game.cars.includes(start)&&!start.occupied);
  assert.equal(game.cash,112);
  assert.equal(game.vehicleLabel,'Cenit V12');
  assert.equal(game.vehicle.color,color);
  const count=game.cars.length;
  game.save();game.destroy();
  game=createGame(road);game.start('free');
  assert.equal(game.vehicleLabel,'Cenit V12');
  assert.equal(game.vehicle.color,color);assert.equal(pavedTopSpeed(game.vehicle),52);
  const other=game.vehicle;
  assert(game.rentVehicle('Alloy E4',color).model);
  assert.equal(game.vehicleLabel,'Alloy E4');
  assert(!game.cars.includes(other));assert(game.cars.length<=count+1);
  game.vehicle.speed=game.player.speed=4;
  assert(game.rentVehicle('Paloma GT',color).error);
  assert.equal(game.vehicleLabel,'Alloy E4');
});

test('Free Play allows all 48 deliveries without leaking vehicles or taking cash',()=>{
  const g=createGame(road,{freePlay:true});
  try{
    g.start('free');
    const start=g.cars.length;
    for(const def of motorCatalog){
      const result=g.rentVehicle(def.name,color);
      assert.equal(result.fee,0);
      assert.equal(g.vehicleLabel,def.name);
      assert.equal(g.cars.length,start+1);
      assert.equal(g.cash,180);
    }
  }finally{g.destroy()}
});
