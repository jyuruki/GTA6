import test from 'node:test';
import assert from 'node:assert/strict';
import {createStreetCombat} from '../street-combat.js';
import {createGame} from '../sim.js';
import {finishVehicleTransition} from './helpers/vehicle-transition.js';

const sim=(g,seconds)=>{for(let i=0;i<seconds*60;i++)g.update(1/60)};
const road={x1:0,z1:-420,x2:0,z2:420,w:12};
function world(extra={}){
  return {kind:'state',spawn:{x:0,z:20,a:0},bounds:{minX:-520,maxX:520,minZ:-550,maxZ:550},
    roads:[road],blocks:[],places:[],ground:()=>'land',terrain:()=>'city',...extra};
}
test('all eight melee moves have a visible wind-up, with one hit per landed animation',()=>{
  const player={x:0,z:0,a:0};let time=0;
  const impacts=[],events=[];
  const combat=createStreetCombat({player,time:()=>time,clear:()=>true,walkable:()=>true,available:()=>true,
    crime(){},damage(){},signal:v=>events.push(v),engage(){},impact:(p,v)=>impacts.push(v)});
  const tick=t=>{for(let i=0;i<t*100;i++){time+=.01;combat.tick(.01)}};
  const poses=new Set();
  for(const kind of ['punch','punch','punch','punch','heavy','heavy','heavy','punch']){
    const p={x:player.x,z:player.z-1,a:0,health:100};
    if(impacts.length===7)p.duel={phase:'fall',start:time-.8,end:time+3};
    const n=impacts.length;
    assert(combat.strike(kind,{heading:0},[p],[p]));poses.add(combat.playerPose().pose);
    assert.equal(impacts.length,n);tick(.95);
    assert.equal(impacts.length,n+1);assert(p.health<100);
  }
  assert.deepEqual(poses,new Set(['jab','cross','hook','bodyshot','shove','uppercut','frontkick','stomp']));
  assert.equal(events.filter(e=>e==='heavy-impact').length,3);assert.equal(events.filter(e=>e==='stomp-impact').length,1);
  const missed={x:player.x,z:player.z-.9,health:100};
  assert(combat.strike('heavy',{heading:0},[missed],[]));missed.z-=4;tick(1);
  assert.equal(missed.health,100);assert.equal(impacts.length,8);
});
test('shots clear low street furniture but stop at a taller surface',()=>{
  const g=createGame(world({blocks:[{x:43,z:54,w:3,d:.7,h:.6},{x:46,z:54,w:3,d:.7,h:3}],
    venuePeopleAt:()=>[{x:43,z:51,id:'across-bench'},{x:46,z:51,id:'behind-wall'}]}));
  try{
    g.start('free');g.act('interact');finishVehicleTransition(g);
    for(const [x,id,shouldHit] of [[43,'across-bench',true],[46,'behind-wall',false]]){
      Object.assign(g.player,{x,z:57,a:0});
      const p=g.streetActors().find(q=>q.id===id);assert.equal(g.clearStreetLine(g.player,p,true),shouldHit);
      assert.equal(g.aimTarget('sidearm',{heading:0})===p,shouldHit);
    }
  }finally{g.destroy()}
});
test('vehicle impact damages a street pedestrian and leaves a person above zero health in recovery',()=>{
  const g=createGame(world());g.start('free');
  try{
    const v=g.vehicle,p=g.people.find(a=>a.life);assert(p);
    const dx=Math.sin(v.a),dz=-Math.cos(v.a);
    Object.assign(p,{x:v.x+dx*1.45,z:v.z+dz*1.45});
    v.speed=15;g.update(1/60);assert(p.health<100&&p.health>0);assert.equal(p.duel.phase,'fall');
    assert.equal(g.lastImpact.pose,'vehicle');assert.equal(g.lastImpact.actor,p);assert(p.blood);
  }finally{g.destroy()}
});
test('wounded residents retain their condition across state streaming and an away-from-scene reload',()=>{
  const storage=new Map(),old=globalThis.localStorage;globalThis.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
  const w=world();let g;
  try{
    g=createGame(w);g.start('free');g.act('interact');finishVehicleTransition(g);
    const p=g.people.find(p=>p.life);assert(p);Object.assign(g.player,{x:p.x,z:p.z+1,a:0});
    const home={x:p.x,z:p.z};assert(g.fireWeapon('sidearm',{heading:0,focus:p}));
    assert.equal(p.health,54);Object.assign(g.player,{x:390,z:390,a:Math.PI});sim(g,1.15);
    assert(!g.people.some(a=>a.id===p.id));g.destroy();g=createGame(w);g.start('free');
    Object.assign(g.player,home);sim(g,1.2);const found=g.people.filter(a=>a.id===p.id);
    assert.equal(found.length,1);assert.equal(found[0].health,54);assert(found[0].blood);
  }finally{g?.destroy();if(old)globalThis.localStorage=old;else delete globalThis.localStorage}
});
test('an incapacitated dispatcher is unavailable and a saved package can be collected at the physical locker',()=>{
  const w=world({places:[{id:'beach',name:'Beach',x:0,z:-87},{id:'cuba',name:'Market',x:0,z:62},{id:'port',name:'Port',x:0,z:200}]});
  const storage=new Map(),old=globalThis.localStorage;globalThis.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
  let g;
  try{
    g=createGame(w);g.start('free');g.act('courier-market');g.act('interact');finishVehicleTransition(g);
    let site=g.courier.target;assert(site?.bin);
    Object.assign(g.player,{x:site.x+Math.sin(site.a)*1.7,z:site.z-Math.cos(site.a)*1.7,a:site.a+Math.PI});
    const clerk=g.streetActors().find(p=>p.id===site.actor.id);assert(clerk);
    for(let i=0;i<3;i++){assert(g.fireWeapon('sidearm',{heading:g.player.a,focus:clerk}));sim(g,.43)}
    assert(clerk.incapacitated);assert.equal(g.courier.label,'Collect from locker');assert(!g.courier.counterAt(g.player));
    g.destroy();g=createGame(w);g.start('free');site=g.courier.target;assert.equal(g.courier.label,'Collect from locker');
    const front={x:site.bin.x+Math.sin(site.a)*.81,z:site.bin.z-Math.cos(site.a)*.81};
    assert.equal(g.courier.handoff(front,null,true),false,'the wanted restriction still applies');
    assert.equal(g.courier.handoff(site.road,null,false),false);assert(g.courier.interact(front,null,false));assert(g.courier.carrying);
    assert.equal(g.courier.label,'Hand over parcel');
  }finally{g?.destroy();if(old)globalThis.localStorage=old;else delete globalThis.localStorage}
});
