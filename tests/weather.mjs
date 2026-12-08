import {progressSaveKey} from '../save-slots.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../sim.js';
import {createWeather} from '../weather.js';

const road=(x1,z1,x2,z2)=>({x1,z1,x2,z2,w:14});
function makeWorld(kind='campaign'){
  return {kind,spawn:{x:2.66,z:196,a:0},ground:()=>'land',surface:()=>'paved',
    roads:[road(0,240,0,0),road(0,0,170,0)],places:[],solids:[],blocks:[],
    bounds:{minX:-400,maxX:400,minZ:-400,maxZ:400}};
}
function drive(mode,run,world=makeWorld()){
  const g=createGame(world);
  try{
    g.start('free');g.cars.splice(0,g.cars.length,g.vehicle);
    assert.equal(g.setWeather(mode,true),true);
    return run(g);
  }finally{g.destroy();}
}

test('automatic fronts, delayed grip, single lightning events and exact continuation after a save',()=>{
  const weather=createWeather();
  assert.equal(weather.state.kind,'clear');
  const fronts=['cloudy','rain','storm','rain','cloudy','clear'];
  for(const kind of fronts){
    assert.equal(weather.state.forecast.kind,kind);
    weather.update(weather.state.forecast.seconds);
    assert.equal(weather.state.kind,kind);
  }
  weather.setMode('storm',true);
  weather.update(5.62);const flash=weather.state.lightningId;
  assert.ok(flash>0&&weather.state.lightning>0);
  const restored=createWeather();
  restored.restore(JSON.parse(JSON.stringify(weather.save())));
  for(let i=0;i<800;i++){
    restored.update(.037);weather.update(.037);
    assert.equal(restored.state.lightningId,weather.state.lightningId);
    for(const k of ['rain','cloud','wind','wetness','lightning']){
      assert.ok(Math.abs(restored.state[k]-weather.state[k])<1e-8);
      assert.ok(restored.state[k]>=0&&restored.state[k]<=1);
    }
  }
  assert.ok(weather.state.lightningId>flash);
  weather.setMode('clear');
  assert.equal(weather.state.wetness,1);
  weather.update(25);
  assert.ok(weather.state.rain<.02&&weather.state.wetness>.70,'road stays wet after rainfall eases');
  weather.update(350);assert.ok(weather.state.wetness<.02);
  assert.equal(weather.state.forecast.seconds,null);
  weather.setMode('rain');weather.update(4);
  assert.ok(weather.state.rain>weather.state.wetness+.16,'rain starts before the road saturates');
  assert.equal(weather.setMode('unknown'),false);assert.equal(weather.state.mode,'rain');
  weather.setMode('auto');assert.ok(weather.state.forecast.seconds>0);
});

test('weather resumes from the shared slot, and a save without a forecast starts clear',()=>{
  const previous=globalThis.localStorage,records=new Map();
  globalThis.localStorage={setItem:(k,v)=>records.set(k,v),getItem:k=>records.get(k)??null,removeItem:k=>records.delete(k)};
  try{
    for(const [kind,mode] of [['campaign','rain'],['state','storm']]){
      const w=makeWorld(kind),first=createGame(w);first.start('free');first.setWeather(mode);
      for(let i=0;i<185;i++)first.update(1/60);
      const before={...first.weather};first.act('pause');
      first.update(.15);assert.equal(first.weather.rain,before.rain);
      first.destroy();
      const g=createGame(w);g.resume();
      assert.equal(g.weather.mode,mode);
      assert.ok(Math.abs(g.weather.wetness-before.wetness)<1e-10);
      g.destroy();
    }
    assert.deepEqual([...records.keys()],[progressSaveKey]);
    const old=JSON.parse(records.get(progressSaveKey));
    old.cash=841;delete old.weather;
    records.set(progressSaveKey,JSON.stringify(old));
    const state=createGame(makeWorld('state'));state.resume();
    assert.equal(state.cash,841);assert.equal(state.weather.mode,'auto');assert.equal(state.weather.wetness,0);state.destroy();
    const city=createGame(makeWorld());city.resume();
    assert.equal(city.weather.mode,'auto');city.setWeather('rain',true);city.reset();assert.equal(city.weather.mode,'auto');city.destroy();
  }finally{if(previous)globalThis.localStorage=previous;else delete globalThis.localStorage;}
});

test('the same car needs more stopping room and turns wider on a saturated road',()=>{
  function stop(g){
    const car=g.vehicle,z=car.z;car.speed=60/3.6;
    for(let i=0;i<180&&car.speed>.05;i++)g.update(1/60,{brake:1});
    assert.ok(Math.abs(car.speed)<.32);return z-car.z;
  }
  function steering(g){
    const car=g.vehicle;car.speed=24;
    for(let i=0;i<25;i++)g.update(1/60,{steer:1});
    return car.a;
  }
  const dry=drive('clear',stop),shower=drive('rain',stop),storm=drive('storm',stop);
  assert.ok(dry*1.15<shower&&shower*1.1<storm&&storm<dry*1.8);
  assert.ok(drive('storm',steering)<drive('clear',steering)*.8);
});

test('the driver takes the same corner more slowly and brings a clean car to the waypoint in a squall',()=>{
  function route(g){
    const pin={x:145,z:0};assert.ok(g.startAutoDrive(pin));let peak=0;
    for(let i=0;i<60*75&&g.autoDriving;i++){g.update(1/60);peak=Math.max(peak,g.vehicle.speed);}
    assert.ok(Math.hypot(g.player.x-pin.x,g.player.z-pin.z)<4);
    assert.equal(g.player.speed,0);assert.equal(g.vehicleHealth,100);assert.equal(g.toast,'Arrived at waypoint');
    return peak;
  }
  assert.ok(drive('storm',route)<drive('clear',route)*.8);
});

test('wet-weather traffic and auto-drive wait behind the stop stripe and leave on green',()=>{
  const arm={x:0,z:11,dx:0,dz:-1,group:0,offset:20,back:11};
  const first={...road(0,80,0,0),signalAtEnd:arm},next=road(0,0,0,-100);
  const world={...makeWorld(),roads:[first,next],spawn:{x:2.65,z:54,a:0}};
  for(const npc of [false,true]){
    drive('storm',g=>{
      let car=g.vehicle;
      if(npc){
        const from={x:0,z:80},to={x:0,z:0,neighbors:[]},end={x:0,z:-100,neighbors:[]};
        const edge={...first,a:from,b:to,length:80},out={...next,a:to,b:end,length:100};
        to.neighbors.push({node:end,edge:out});end.neighbors.push({node:to,edge:out});
        car={id:1000,x:2.66,z:40,a:0,style:'sedan',speed:9,cruise:12,driver:'traffic',nav:{from,to,edge,t:40}};
        g.cars.push(car);
      }else assert.ok(g.startAutoDrive({x:0,z:-70}));
      let atLine=false,through=false;
      for(let i=0;i<60*52&&!through;i++){
        g.update(1/60);
        if(g.time<23.99){
          assert.ok(car.z>arm.z+2.4);
          if(car.z<arm.z+5&&car.speed<.25)atLine=true;
        }
        if(car.z<arm.z-6)through=true;
      }
      assert.ok(atLine&&through);
    },world);
  }
});
