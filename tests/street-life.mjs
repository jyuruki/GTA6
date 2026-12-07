import assert from 'node:assert/strict';
import test from 'node:test';
import {createGame} from '../sim.js';

const world=kind=>({kind,spawn:{x:2.5,z:2,a:0},bounds:{minX:-400,maxX:400,minZ:-400,maxZ:400},
  roads:[{x1:0,z1:-260,x2:0,z2:260,w:12},{x1:40,z1:-260,x2:40,z2:260,w:12}],
  places:[],blocks:[],solids:[{x:-7.3,z:12,r:.32,h:3}],ground:()=>'land',terrain:()=>'city'});
const names=g=>g.people.filter(p=>p.life);
const point=p=>[p.x,p.z];
for(const kind of ['campaign','state']){
  test(kind+' residents keep names, shifts and usable sidewalk errands across a save',()=>{
    const previous=globalThis.localStorage,store=new Map();let g;
    globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
    try{
      g=createGame(world(kind));g.start('free');
      const locals=names(g);assert(locals.length>5);assert(new Set(locals.map(p=>p.occupation)).size>=3);
      const nearby=locals.filter(p=>Math.hypot(p.x-g.player.x,p.z-g.player.z)<35);
      assert(nearby.length>=2);
      const seen=new Map(nearby.map(p=>[p.id,new Set([p.activity])]));
      const extremes=new Map(nearby.map(p=>[p.id,[p.z,p.z]]));
      let working=false;
      for(let n=0;n<880;n++){
        g.update(.14);
        for(const p of nearby){
          seen.get(p.id).add(p.activity);
          const ex=extremes.get(p.id);ex[0]=Math.min(ex[0],p.z);ex[1]=Math.max(ex[1],p.z);
          assert(Math.hypot(p.x+7.3,p.z-12)>.60,'walked into the lamp');
          assert(Math.abs(p.x)>5.9,'walked into the road');
          assert(p.greeting&&p.name&&p.activity);
        }
        if(names(g).some(p=>['Sorting parcels','Restocking the stand','Handling the luggage','Checking the late shift','Watching the light','Preparing the order'].includes(p.activity)&&!p.walk))working=true;
      }
      assert([...seen.values()].some(s=>s.size>=3));assert([...extremes.values()].some(([a,b])=>b-a>15));
      assert(working);
      const original=nearby[0],snapshot={name:original.name,activity:original.activity,position:point(original),goal:original.life.goal,wait:original.life.wait};
      g.destroy();g=createGame(world(kind));g.start('free');
      const restored=names(g).filter(p=>p.id===original.id);assert.equal(restored.length,1);
      const p=restored[0];assert.deepEqual({name:p.name,activity:p.activity,position:point(p),goal:p.life.goal,wait:p.life.wait},snapshot);
    }finally{g?.destroy();if(previous)globalThis.localStorage=previous;else delete globalThis.localStorage}
  });
}

test('a resident saved while falling finishes getting up, flees, and resumes the same errand',()=>{
  const store=new Map(),old=globalThis.localStorage;
  globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
  const w=world('campaign');let g;
  try{
    g=createGame(w);g.start('free');g.act('interact');
    for(let i=0;i<100&&g.boarding;i++)g.update(.10);
    for(let i=0;i<42;i++)g.update(.1);
    const p=names(g).find(p=>Math.hypot(p.x-g.player.x,p.z-g.player.z)<25);
    assert(p);g.player.x=p.x;g.player.z=p.z+1.38;
    assert(g.fireWeapon('sidearm',{heading:0,pitch:0}));assert.equal(p.duel?.phase,'fall');
    for(let i=0;i<8;i++)g.update(.10);
    p.life.chatAt=g.time+1.7;
    const age=g.time-p.duel.start,remaining=p.duel.end-g.time;
    const pose=p.pose,goal=p.life.goal,who=p.id;
    g.destroy();g=createGame(w);g.start('free');const same=names(g).find(o=>o.id===who);
    assert.equal(same.duel?.phase,'fall');assert.equal(same.pose,pose);
    assert(Math.abs(g.time-same.duel.start-age)<1e-6);assert(Math.abs(same.duel.end-g.time-remaining)<1e-6);
    assert(Math.abs(same.life.chatAt-g.time-1.7)<1e-6);assert.equal(same.life.goal,goal);
    const phases=new Set();
    for(let i=0;i<94;i++){g.update(.1);phases.add(same.pose);phases.add(same.duel?.phase)}
    assert(phases.has('rise')&&phases.has('flee'));assert(!same.duel);
    assert.equal(same.pose,same.life.pose);
  }finally{g?.destroy();if(old)globalThis.localStorage=old;else delete globalThis.localStorage}
});
