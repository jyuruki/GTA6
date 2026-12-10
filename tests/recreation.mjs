import test from 'node:test';
import assert from 'node:assert/strict';
import {createRecreation} from '../recreation.js';
import {buildStateWorld} from '../state-world.js';
import {buildWorld} from '../world.js';
import {createCollisionWorld} from '../physics.js';
import {createGame} from '../sim.js';
import {progressSaveKey} from '../save-slots.js';
const mesh={box(){},tri(){},quad(){},cyl(){},water(){}};
function rig(kind){
  const point={x:0,z:0},site={id:kind,kind,point:{...point},water:{x:0,z:12},hoop:{x:0,z:5.6},baseY:.3};
  let available=true,health=0,message='';
  const game=createRecreation([site],{available:()=>available,onFoot:()=>true,player:()=>point,notify:t=>message=t,recover:n=>health+=n});
  return {game,point,get health(){return health},get message(){return message},disable(){available=false}};
}
function advance(g,seconds){for(let t=0;t<seconds-.001;t+=.02)g.update(.02)}
test('basketball uses release timing, travels through the hoop, counts five-shot rounds and cancels on departure',()=>{
  const {game:g,point:p}=rig('basketball');assert.equal(g.label,'Play basketball');g.interact();
  for(let i=0;i<5;i++){
    g.interact();advance(g,.76);assert.match(g.label,/Release/);g.interact();
    assert.equal(g.performance.pose,'basketball');assert.ok(g.performance.actionT>=.61);
    const start=g.items()[0];assert.equal(start.type,'recreation-ball');advance(g,.6);
    assert.ok(g.items()[0].y>start.y+1);advance(g,.62);
  }
  assert.equal(g.active,false);assert.equal(g.record.baskets,5);assert.equal(g.record.bestRound,5);assert.deepEqual(g.items(),[]);
  g.interact();g.interact();p.x=30;g.update(.02);assert.equal(g.active,false);assert.equal(g.label,'');
});
test('fishing has a limited bite window, line tension, and records a catch only after reeling it in',()=>{
  const r=rig('fishing'),g=r.game;g.interact();assert.equal(g.performance.pose,'fish');g.interact();assert.match(r.message,/Wait/);
  advance(g,3.02);assert.match(g.label,/Bite!/);advance(g,1.4);assert.equal(g.active,false);assert.equal(g.record.fish,0);
  g.interact();advance(g,3.02);g.interact();for(let i=0;i<4;i++)g.interact();assert.match(r.message,/snapped/);assert.equal(g.record.fish,0);
  g.interact();advance(g,3.02);g.interact();
  for(let i=0;i<6;i++){g.interact();advance(g,.9)}
  assert.equal(g.active,false);assert.equal(g.record.fish,1);assert.equal(g.record.biggest,1.2);assert.match(r.message,/caught and released/);
  g.restore({...g.snapshot(),bestRound:99});assert.equal(g.record.bestRound,5);assert.deepEqual(g.items(),[]);
});
test('workout rejects rapid taps and stops immediately when a mission or vehicle blocks recreation',()=>{
  const r=rig('workout'),g=r.game;g.interact();assert.equal(g.performance.pose,'exercise');g.interact();g.interact();assert.match(r.message,/Slow down/);
  for(let i=0;i<5;i++){advance(g,.8);g.interact()}
  assert.equal(r.health,8);assert.equal(g.record.workouts,1);
  g.interact();r.disable();g.update(.02);assert.equal(g.active,false);
});
test('recreation sites are physical, walkable and hooked into shared game actions and saved records',()=>{
  const state=buildStateWorld(mesh),compact=buildWorld(mesh);
  for(const w of [state,compact]){
    const collision=createCollisionWorld(w),sites=w.recreationSites;
    assert.equal(sites.filter(s=>s.kind==='basketball').length,3);
    assert.equal(sites.filter(s=>s.kind==='workout').length,3);
    assert.ok(sites.some(s=>s.kind==='fishing'));
    for(const site of sites){
      assert.equal(collision.hit(site.point,.34),false,site.name+' accessible interaction');
      if(site.kind==='fishing'){assert.equal(w.ground(site.water.x,site.water.z),'water');if(w.kind==='state')assert.ok(w.heightAt(site.point.x,site.point.z)>.4)}
    }
    const store=new Map();globalThis.localStorage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
    const gym=sites.find(s=>s.kind==='workout');
    store.set(progressSaveKey,JSON.stringify({v:3,...gym.point,a:0,style:null,health:60,cash:180,crew:'Lucia',day:.35,story:2,stage:0,missionOn:false}));
    let g=createGame(w);g.resume();g.update(.02);
    assert.equal(g.actionLabel,'Start workout');g.act('interact');assert.equal(g.recreation.active,true);
    g.act('interact');for(let i=0;i<5;i++){advance(g,.8);g.act('interact')}
    assert.equal(g.health,68);assert.equal(g.recreation.record.workouts,1);g.save();g.destroy();
    g=createGame(w);g.resume();assert.equal(g.recreation.record.workouts,1);assert.equal(g.recreation.active,false);g.destroy();
  }
});
