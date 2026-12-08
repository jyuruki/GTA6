import {progressSaveKey} from '../save-slots.js';
import {finishVehicleTransition} from './helpers/vehicle-transition.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {createGame} from '../sim.js';
import {buildWorld} from '../world.js';
import {buildStateWorld} from '../state-world.js';
import {hasSeatedDriver} from '../vehicle-cabin.js';

const geometry={box(){},cyl(){},tri(){},quad(){},water(){}};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const officers=g=>g.cars.filter(v=>v.driver==='police');
const responding=g=>officers(g).filter(v=>v.policeDuty==='response');
function advance(g,seconds,check=()=>{}){
  for(let i=0;i<Math.round(seconds*20);i++){g.update(.05);check();}
}
function stationWorld(){
  const road=(x1,z1,x2,z2)=>({x1,z1,x2,z2,w:12});
  return {kind:'state',spawn:{x:2,z:-95,a:0},ground:()=>'land',terrain:()=>'city',
    places:[{id:'test',name:'Test square',x:0,z:-96}],venues:[],blocks:[],solids:[],
    bounds:{minX:-190,maxX:160,minZ:-130,maxZ:130},
    roads:[road(-150,70,0,70),road(0,70,0,-100),road(0,-100,120,-100)],
    policeStations:[{id:'precinct',road:{x:-110,z:70},door:{x:-110,z:82},bay:{x:-110,z:78,a:Math.PI/2}}]};
}

test('street patrols and staffed reserves exist before the report, then dispatch the same cruisers after a radio delay',()=>{
  for(const builder of [buildWorld,buildStateWorld]){
    const g=createGame(builder(geometry));g.start('free');
    try{
      const units=officers(g),positions=new Map(units.map(v=>[v,{x:v.x,z:v.z}]));
      assert.ok(units.length>=5);
      const desk=units.find(v=>v.policeDuty==='station');
      assert.ok(desk);assert.equal(responding(g).length,0);
      advance(g,3);
      assert.equal(distance(desk,positions.get(desk)),0);
      assert.ok(units.filter(v=>distance(positions.get(v),v)>4).length>=3);
      g.act('fire');assert.equal(g.heat,1);assert.equal(g.wantedState,'DISPATCH');
      advance(g,6.9,()=>{assert.equal(responding(g).length,0);assert.equal(g.health,100);});
      advance(g,.25);assert.equal(responding(g).length,1);
      assert.ok(positions.has(responding(g)[0]));
      assert.deepEqual(officers(g).map(v=>v.id),units.map(v=>v.id));
    }finally{g.destroy();}
  }
});

test('a reachable street patrol gets a local call before a closer reserve, while a long road detour favors the station',()=>{
  for(const local of [true,false]){
    const w=stationWorld();
    w.policeStations=[{id:'precinct',road:{x:15,z:-100},door:{x:15,z:-110},bay:{x:15,z:-108,a:-Math.PI/2}}];
    if(local)w.places.push({id:'beach',name:'Beat',x:-115,z:70});
    else{
      // Across the canal on the map, but connected by a bridge 420 m east.
      w.bounds.maxX=520;
      w.roads=[[0,-60,420,-60],[420,-60,420,-100],[420,-100,0,-100]]
        .map(([x1,z1,x2,z2])=>({x1,z1,x2,z2,w:12}));
      w.places.push({id:'beach',name:'Beat',x:46,z:-60});
    }
    const g=createGame(w);g.start('free');
    try{
      const patrol=officers(g).find(v=>v.policeDuty==='patrol'),reserve=officers(g).find(v=>v.policeDuty==='station');
      assert.ok(patrol&&reserve);
      g.act('fire');advance(g,6.95);
      assert.ok(distance(patrol,g.player)>distance(reserve,g.player));
      assert.ok(distance(patrol,g.player)<500);
      advance(g,.15);
      assert.deepEqual(responding(g),[local?patrol:reserve]);
    }finally{g.destroy();}
  }
});

test('a station car physically drives both legs of the route and returns to its own bay after the search',()=>{
  const g=createGame(stationWorld());g.start('free');
  try{
    const v=officers(g)[0],bay={x:v.x,z:v.z};
    g.cars.splice(0,g.cars.length,g.vehicle,v);g.act('fire');
    advance(g,6.95);assert.equal(distance(v,bay),0);
    let east=false,south=false,previous={...v};
    advance(g,37,()=>{
      if(v.x>-80&&v.x<-10&&Math.abs(v.z-70)<12)east=true;
      if(v.z<25&&Math.abs(v.x)<9)south=true;
      assert.ok(distance(v,previous)<1.5,'no position jumps');previous={x:v.x,z:v.z};
    });
    assert.ok(east&&south);assert.ok(distance(v,g.player)<12,JSON.stringify([v.x,v.z,g.player.x,g.player.z,v.speed,g.status,g.heat,v.responsePath]));assert.equal(g.wantedState,'PURSUIT');
    // A regional traffic refresh can park other cars across both exit doors in this small test intersection.
    g.cars.splice(0,g.cars.length,g.vehicle,v);
    g.act('interact');finishVehicleTransition(g);assert.equal(g.vehicle,null);
    const pose={x:35,z:-92,y:0,a:0};assert.ok(g.syncInterior(pose,{id:'test-building'}));
    advance(g,19);assert.equal(g.heat,1);assert.equal(g.wantedState,'SEARCH');
    advance(g,14);assert.equal(g.heat,0);assert.ok(['regroup','return'].includes(v.policeDuty));
    until(g,()=>v.policeDuty==='station',95);assert.ok(g.cars.includes(v));assert.equal(v.policeDuty,'station',JSON.stringify([v.x,v.z,v.speed,v.a,v.responsePath,v.stationBay,v.detour]));assert.ok(distance(v,bay)<1.3);
  }finally{g.destroy();}
});

test('resuming a report keeps the patrol location and the remaining dispatch interval',()=>{
  const before=globalThis.localStorage,memory=new Map();
  globalThis.localStorage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
  try{
    let g=createGame(stationWorld());g.start('free');g.act('fire');advance(g,4);g.save();g.destroy();
    g=createGame(stationWorld());g.start('free');assert.equal(g.heat,1);assert.equal(g.wantedState,'DISPATCH');
    advance(g,2.9);assert.equal(responding(g).length,0);
    advance(g,1);assert.equal(responding(g).length,1);const p={...responding(g)[0]};g.save();g.destroy();
    g=createGame(stationWorld());g.start('free');assert.equal(responding(g).length,1);
    assert.ok(distance(p,responding(g)[0])<.001);assert.equal(p.postId,responding(g)[0].postId);
    g.destroy();
  }finally{if(before)globalThis.localStorage=before;else delete globalThis.localStorage;}
});

function until(g,condition,seconds=45,input){
  for(let i=0;i<seconds*20&&!condition();i++)g.update(.05,input);
  assert.ok(condition(),'simulation did not reach the expected police state');
}

test('one officer moves through an open door, approaches on foot, and arrests only after sustained contact',()=>{
  const w=stationWorld(),g=createGame(w);g.start('free');
  try{
    const v=officers(g)[0];
    g.cars.splice(0,g.cars.length,g.vehicle,v);
    g.act('interact');finishVehicleTransition(g);assert.equal(g.vehicle,null);
    g.act('fire');
    until(g,()=>v.officerOnFoot?.doorAngle>.5);
    const actor=v.officerOnFoot.actor;
    assert.ok(actor.officer&&actor.dutyOfficer);
    assert.equal(actor.pose,'unboard');assert.equal(hasSeatedDriver(v),false);
    assert.equal(g.people.filter(p=>p.dutyOfficer).length,1);
    assert.equal(g.custodyProgress,0);assert.equal(g.health,100);
    const parked={x:v.x,z:v.z};
    until(g,()=>v.officerOnFoot?.phase==='pursue');
    const door=pointOf(actor);
    until(g,()=>g.custodyProgress>.02);
    assert.ok(distance(v,parked)<.01);assert.ok(distance(actor,door)>3);
    assert.ok(distance(actor,g.player)<1.3);assert.equal(actor.pose,'restrain');
    assert.equal(g.health,100);
    actor.fallen=1.2;
    const down=pointOf(actor);advance(g,.8);
    assert.equal(g.custodyProgress,0);assert.deepEqual(pointOf(actor),down);
    const cash=g.cash;
    until(g,()=>g.status==='scene',9);assert.equal(g.scene.title,'Released from custody');
    assert.deepEqual(g.lastBooking,{name:'Police precinct',station:'precinct',bail:50,stars:1,voluntary:false});
    assert.ok(distance(g.player,w.policeStations[0].door)<8);assert.equal(g.cash,cash-50);
    assert.equal(g.vehicle,null);assert.equal(g.heat,0);
  }finally{g.destroy();}
});
function pointOf(p){return {x:p.x,z:p.z}}

test('pause and load keep a partially opened police door, officer identity, and curb position',()=>{
  const storage=globalThis.localStorage,values=new Map();
  globalThis.localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
  let g=createGame(stationWorld());g.start('free');
  try{
    let v=officers(g)[0];g.cars.splice(0,g.cars.length,g.vehicle,v);g.act('fire');
    until(g,()=>v.officerOnFoot?.doorAngle>.45);
    const f=v.officerOnFoot,t=f.elapsed,where=pointOf(f.actor),id=f.actor.id;
    g.act('pause');advance(g,.75);assert.equal(f.elapsed,t);g.save();g.destroy();
    g=createGame(stationWorld());g.start('free');v=officers(g)[0];
    assert.equal(v.officerOnFoot.phase,'exit');assert.equal(v.officerOnFoot.elapsed,t);
    assert.equal(v.officerOnFoot.actor.id,id);assert.deepEqual(pointOf(v.officerOnFoot.actor),where);
    assert.equal(g.people.filter(p=>p.dutyOfficer).length,1);assert.equal(hasSeatedDriver(v),false);
    until(g,()=>v.officerOnFoot?.phase==='pursue');advance(g,1.3);
    const sidewalk=pointOf(v.officerOnFoot.actor),bay=pointOf(v);g.save();g.destroy();
    g=createGame(stationWorld());g.start('free');v=officers(g)[0];
    assert.deepEqual(pointOf(v.officerOnFoot.actor),sidewalk);assert.deepEqual(pointOf(v),bay);
    assert.equal(v.officerOnFoot.actor.id,id);
  }finally{g.destroy();if(storage)globalThis.localStorage=storage;else delete globalThis.localStorage;}
});

test('a driver pulling away sends the officer back through the door before the cruiser can move',()=>{
  const w=stationWorld();w.bounds.minZ=-550;w.roads[1].z2=-450;
  const g=createGame(w);g.start('free');
  try{
    const v=officers(g)[0],lead=g.vehicle;
    g.cars.splice(0,g.cars.length,lead,v);g.act('fire');
    // Keep passing cars from shunting the waiting player off the test lane.
    until(g,()=>{g.cars.splice(0,g.cars.length,lead,v);return v.officerOnFoot?.phase==='pursue'});
    const bay=pointOf(v);let approached=false,reboarded=false;
    for(let i=0;i<450&&v.officerOnFoot;i++){
      // Keep this straight test lane clear of unrelated regional traffic.
      g.cars.splice(0,g.cars.length,lead,v);g.update(.05,{throttle:1});
      if(v.officerOnFoot?.phase==='regroup')approached=true;
      if(v.officerOnFoot?.phase==='enter')reboarded=true;
      if(v.officerOnFoot)assert.ok(distance(v,bay)<.02);
    }
    assert.ok(approached&&reboarded);assert.equal(v.officerOnFoot,undefined);assert.ok(hasSeatedDriver(v));
    assert.equal(g.people.filter(p=>p.dutyOfficer).length,0);assert.equal(g.custodyProgress,0);
    advance(g,1.3);assert.ok(distance(v,bay)>1);
  }finally{g.destroy();}
});

test('voluntary surrender holds the pose, charges only available cash once, and preserves the free-roam job and parked car',()=>{
  const storage=globalThis.localStorage,values=new Map();
  globalThis.localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
  const w=buildWorld(geometry);
  let g=createGame(w);g.start('free');
  try{
    g.act('job');const job=g.missionTitle;assert.equal(job,'Coast Cab');
    g.cash=13;
    const original=pointOf(g.vehicle);g.act('interact');finishVehicleTransition(g);
    assert.equal(g.canSurrender,false);g.act('surrender');assert.equal(g.surrendering,false);
    g.act('fire');until(g,()=>g.canSurrender);
    g.act('surrender');assert.ok(g.surrendering);assert.equal(g.canSurrender,false);
    const pos=pointOf(g.player);
    for(let i=0;i<7;i++)g.update(.05,{moveY:1,sprint:true});
    assert.deepEqual(pointOf(g.player),pos);assert.equal(g.people.find(p=>p.lead===g.protagonist).pose,'surrender');
    assert.equal(g.fireWeapon(),false);g.act('interact');assert.equal(g.boarding,false);
    g.save();g.destroy();g=createGame(w);g.start('continue');assert.ok(g.surrendering);
    until(g,()=>!!g.lastBooking,12);assert.equal(g.lastBooking.voluntary,true);
    assert.equal(g.lastBooking.bail,13);assert.equal(g.cash,0);assert.equal(g.heat,0);
    assert.equal(g.missionTitle,job);assert.ok(distance(g.player,w.policeStations[0].door)<8);
    assert.ok(g.cars.some(v=>v.style==='sport'&&distance(v,original)<.05));
    const record={...g.lastBooking},after=pointOf(g.player);g.save();g.destroy();
    g=createGame(w);g.start('continue');assert.ok(!g.surrendering);assert.equal(g.custodyProgress,0);
    assert.equal(g.cash,0);assert.equal(g.missionTitle,job);assert.deepEqual(g.lastBooking,record);
    assert.deepEqual(pointOf(g.player),after);advance(g,3);assert.equal(g.cash,0);
  }finally{g.destroy();if(storage)globalThis.localStorage=storage;else delete globalThis.localStorage;}
});

test('arrest during a campaign episode offers its existing retry checkpoint without taking bail',()=>{
  const g=createGame(buildWorld(geometry));g.start('story');g.act('skip');
  try{
    assert.ok(g.missionActive);const stage=g.stageIndex,title=g.missionTitle,cash=g.cash;
    g.act('interact');finishVehicleTransition(g);g.act('fire');
    until(g,()=>g.canSurrender);g.act('surrender');until(g,()=>g.status==='failed');
    assert.match(g.failureReason,/checkpoint/);assert.equal(g.cash,cash);assert.equal(g.lastBooking,null);
    g.act('retry');assert.equal(g.status,'play');assert.equal(g.stageIndex,stage);assert.equal(g.missionTitle,title);
    assert.equal(g.heat,0);assert.equal(g.cash,cash);assert.equal(g.surrendering,false);
  }finally{g.destroy();}
});

test('an armed player gets return fire, with an aim tell and a harmless first round before damage',()=>{
  const values=new Map(),storage=globalThis.localStorage,events=[];
  globalThis.localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
  const w=stationWorld();let g=createGame(w,{event:e=>events.push(e)});
  try{
    g.start('free');
    const first=officers(g)[0];
    g.cars.splice(0,g.cars.length,g.vehicle,first);
    g.act('interact');finishVehicleTransition(g);g.act('fire');
    until(g,()=>g.canSurrender);assert.equal(g.heat,1);
    g.act('fire');assert.equal(g.heat,2);
    until(g,()=>first.officerOnFoot?.actor.pose==='aim',3);
    assert.equal(g.health,100);
    const windup=first.officerOnFoot.fire.age;
    advance(g,.3);g.save();g.destroy();
    g=createGame(w,{event:e=>events.push(e)});g.start('free');
    const saved=officers(g)[0].officerOnFoot;
    assert.equal(saved.fire.phase,'aim');assert.ok(saved.fire.age>windup);
    const soundCount=()=>events.filter(e=>e==='fire').length,before=soundCount();
    until(g,()=>g.fx.some(f=>f.type==='police-round'),3);
    assert.ok(soundCount()>before);assert.equal(g.health,100);
    // Escalation while the same officer is on scene cancels detention immediately.
    advance(g,2.1);g.act('fire');assert.equal(g.heat,3);
    assert.equal(g.canSurrender,false);g.act('surrender');assert.equal(g.surrendering,false);
    until(g,()=>g.health<100,12);assert.equal(g.custodyProgress,0);
    g.health=1;
    until(g,()=>g.status==='failed',18);
    assert.match(g.failureReason,/downed/i);assert.equal(g.lastBooking,null);
  }finally{g.destroy();if(storage)globalThis.localStorage=storage;else delete globalThis.localStorage;}
});

test('every wanted level raises the dispatch limit, using the existing real patrols after a radio delay',()=>{
  const w=buildWorld(geometry),storage=globalThis.localStorage;
  try{
    for(const [index,expected] of [1,2,4,6,10].entries()){
      const wanted=index+1,values=new Map();
      globalThis.localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
      let g=createGame(w);g.start('free');g.save();g.destroy();
      const key=progressSaveKey,raw=values.get(key);
      const save=JSON.parse(raw);save.heat=wanted;save.police.lastKnown=pointOf(save);
      save.police.radio=7;save.police.elapsed=0;values.set(key,JSON.stringify(save));
      g=createGame(w);g.start('free');
      try{
        const assignedAtStart=new Set(officers(g));
        assert.equal(g.heat,wanted);advance(g,6.9);assert.equal(g.policeAssigned,0);
        // Dispatch must keep working even when the road takes longer than the radio.
        until(g,()=>g.policeAssigned===expected,29);
        advance(g,2);
        assert.equal(g.policeAssigned,expected);
        assert.ok(responding(g).every(v=>assignedAtStart.has(v)));
      }finally{g.destroy()}
    }
  }finally{if(storage)globalThis.localStorage=storage;else delete globalThis.localStorage;}
});

test('losing sight starts a longer search at higher stars and resuming a case preserves its progress',()=>{
  const original=globalThis.localStorage;
  try{
    for(const [stars,seconds] of [[1,32],[3,64],[5,110]]){
      const values=new Map();globalThis.localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
      const w=stationWorld();let g=createGame(w);g.start('free');g.act('interact');finishVehicleTransition(g);
      g.syncInterior({x:35,z:-92,y:0,a:0},{id:'concealed-room'});g.save();g.destroy();
      const key=progressSaveKey,save=JSON.parse(values.get(key));
      save.heat=stars;Object.assign(save.police,{lastKnown:{x:2,z:-96},hadContact:true,radio:0,elapsed:26,unseen:0});values.set(key,JSON.stringify(save));
      g=createGame(w);g.start('free');
      try{
        advance(g,20);assert.equal(g.wantedState,'SEARCH');assert.ok(Math.abs(g.heatEscape-20/seconds)<.02);g.save();
        const fraction=g.heatEscape;g.destroy();g=createGame(w);g.start('free');assert.ok(Math.abs(g.heatEscape-fraction)<.002);
        advance(g,seconds-21);assert.equal(g.heat,stars);advance(g,2);assert.equal(g.heat,0);
      }finally{g.destroy()}
    }
  }finally{if(original)globalThis.localStorage=original;else delete globalThis.localStorage}
});

test('a passing unassigned patrol can relay a sighting and restart the search without exceeding the dispatch limit',()=>{
  const w=stationWorld();
  w.places.push({id:'beach',name:'East beat',x:70,z:-100},{id:'downtown',name:'West beat',x:-80,z:70});
  let observer=null,visible=false;
  w.roomLineClear=(from,to)=>from===observer&&visible;
  const g=createGame(w);g.start('free');
  try{
    g.act('fire');advance(g,7.4);assert.equal(g.policeAssigned,1);
    observer=officers(g).find(v=>v.policeDuty==='patrol');assert(observer);
    // Drive out of sight, then pass the second patrol's clear stretch of road.
    g.vehicle.x+=83;g.player.x=g.vehicle.x;advance(g,4);assert.equal(g.wantedState,'SEARCH');
    Object.assign(g.vehicle,{x:observer.x+5,z:observer.z+8,speed:0});
    Object.assign(g.player,{x:g.vehicle.x,z:g.vehicle.z});visible=true;
    advance(g,.35);assert.equal(g.wantedState,'PURSUIT');assert(g.heatEscape<.02);
    assert.equal(observer.policeDuty,'patrol');assert.equal(g.policeAssigned,1);
  }finally{g.destroy()}
});
