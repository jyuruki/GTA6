import assert from 'node:assert/strict';
import test from 'node:test';
import {createGame} from '../sim.js';
import {buildWorld} from '../world.js';
import {buildStateWorld} from '../state-world.js';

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
    g.act('interact');assert.equal(g.vehicle,null);
    const pose={x:35,z:-92,y:0,a:0};assert.ok(g.syncInterior(pose,{id:'test-building'}));
    advance(g,19);assert.equal(g.heat,0);assert.equal(v.policeDuty,'return');
    advance(g,58);assert.ok(g.cars.includes(v));assert.equal(v.policeDuty,'station',JSON.stringify([v.x,v.z,v.speed,v.a,v.responsePath,v.stationBay,v.detour]));assert.ok(distance(v,bay)<1.3);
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
