import test from 'node:test';
import assert from 'node:assert/strict';
import {buildWorld} from '../world.js';
import {buildStateWorld} from '../state-world.js';
import {createCollisionWorld} from '../physics.js';
import {createGame} from '../sim.js';
import {createFieldJobs} from '../field-jobs.js';
import {storySaveKey,stateSaveKey} from '../save-slots.js';
import {ferryFilm} from '../matinee-screen.js';
const mesh={box(){},cyl(){},quad(){},tri(){},water(){},material(){}};
const compact=buildWorld(mesh),state=buildStateWorld(mesh);
const spot=(world,id)=>world.fieldSites.find(s=>s.id===id);
function storage(){
  const store=new Map();globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
  return store;
}
function visit(g,p){Object.assign(g.player,{x:p.x,z:p.z,speed:0});g.update(1/60)}
function openOnFoot(w,store,at){
  const key=w===state?stateSaveKey:storySaveKey;
  store.set(key,JSON.stringify({v:3,...at,a:0,style:null,health:100,cash:180,crew:'Lucia',day:.35,story:2,stage:0,missionOn:false}));
  const g=createGame(w);g.resume();return g;
}
for(const w of [compact,state]){
  test(w.kind+' local jobs have a clear walking approach, physical hosts and connected driving routes',()=>{
    const collision=createCollisionWorld(w);
    const g=createGame(w);
    try{
      assert.equal(w.fieldSites.length,w===state?9:3);
      for(const s of w.fieldSites){
        assert.ok(w.places.some(p=>p.id===s.id&&p.fieldSite));
        assert.ok(g.roadRoute(w.spawn,s.road).length>=2,s.name);
        assert.ok(w.venuePeopleAt(1,s.point).some(p=>p.name===s.contact&&p.id===s.id+'-host'));
        for(const p of [s.task,s.actor,s.point,...(s.kind==='reels'?[s.red,s.blue]:[])]){
          assert.equal(collision.hit(p,.34),false,s.name+' prop/actor');
        }
        for(let i=0;i<=48;i++){
          const t=i/48,p={x:s.road.x+(s.point.x-s.road.x)*t,z:s.road.z+(s.point.z-s.road.z)*t};
          assert.notEqual(w.ground(p.x,p.z),'water');assert.equal(collision.hit(p,.30),false,s.name+' from roadway');
        }
      }
    }finally{g.destroy(true)}
  });
}
test('Matinee requires an in-person start, distinguishes cans and keeps the restored, animated screening across saves in each world',()=>{
  const store=storage();
  for(const w of [compact,state]){
    const start=spot(w,'cadencedrivein'),library=spot(w,'splicelibrary'),radio=spot(w,'tinearradio');
    let g=openOnFoot(w,store,start.point);
    assert.equal(g.fieldJobs.active,false);assert.equal(g.fieldJobs.offers.length,w===state?3:1);
    assert.equal(g.fieldJobs.offers[0].completions,0);
    assert.equal(g.fieldJobs.label,'Meet Delia Moss');
    g.act('interact');assert.equal(g.missionTitle,'The Last Matinee');assert.equal(g.sideActive,true);
    assert.equal(g.storyContact,null);assert.equal(g.targetName,'Splice House film cans');
    g.act('mission');assert.equal(g.missionActive,false);
    visit(g,library.blue);g.act('interact');assert.match(g.toast,/COMING ATTRACTIONS/);
    visit(g,library.red);g.act('interact');assert.equal(g.fieldJobs.road.id,radio.id);
    g.destroy();g=createGame(w);g.resume();assert.equal(g.fieldJobs.road.id,radio.id);
    visit(g,radio.task);g.act('interact');visit(g,start.task);g.act('interact');
    assert.equal(g.cash,470);assert.equal(g.sideCount,1);assert.equal(g.completed,2);
    assert.equal(g.fieldJobs.active,false);assert.equal(g.fieldJobs.offers[0].completions,1);
    assert.ok(g.items.some(p=>p.type==='matinee-screen'));
    g.destroy();g=createGame(w);g.resume();
    assert.equal(g.cash,470);assert.equal(g.fieldJobs.offers[0].completions,1);
    assert.ok(g.items.some(p=>p.type==='matinee-screen'));g.destroy();
  }
  assert.ok(store.has(stateSaveKey)&&store.has(storySaveKey));
  assert.notDeepEqual(ferryFilm(0),ferryFilm(10));
});
test('field gauging accepts either station first, interrupts a moving reading, and persists each finished observation',()=>{
  const store=storage(),start=spot(state,'highwateroffice'),first=spot(state,'houndweir'),second=spot(state,'reedfloat');
  let g=openOnFoot(state,store,start.point);g.act('interact');
  visit(g,first.task);g.act('interact');g.update(.1);visit(g,first.road);assert.match(g.toast,/float moved/);
  visit(g,first.task);g.act('interact');for(let i=0;i<43;i++)g.update(.1);
  assert.equal(g.fieldJobs.snapshot().run.samples[0],first.id);g.destroy();
  g=createGame(state);g.resume();assert.equal(g.fieldJobs.road.id,second.id);
  visit(g,second.task);g.act('interact');for(let i=0;i<43;i++)g.update(.1);
  assert.equal(g.fieldJobs.road.id,start.id);visit(g,start.point);g.act('interact');
  assert.equal(g.cash,415);assert.equal(g.completed,2);assert.equal(g.fieldJobs.offers[1].completions,1);g.destroy();
});
test('rally starts at a stopped car, times two driven legs and awards its precision bonus once',()=>{
  let p={},car=false,paid=0;const club=spot(state,'splittime');
  const jobs=createFieldJobs(state.fieldSites,(a,b)=>[a,b],{available:()=>true,blocked:()=>false,onFoot:()=>!car,roadCar:()=>car,
    player:()=>p,unavailable:()=>false,notify(){},signal(){},changed(){},pay:n=>paid+=n});
  p=club.point;jobs.interact();assert.equal(jobs.label,'');
  p={...club.road,speed:4};car=true;assert.equal(jobs.label,'');p.speed=0;jobs.interact();
  assert.equal(jobs.road.id,'citrusarch');
  for(const id of ['citrusarch','claykiln']){
    const par=jobs.snapshot().run.par;p={...spot(state,id).road};car=false;jobs.tick(par-.01);
    assert.equal(jobs.road.id,id);car=true;jobs.tick(.01);
  }
  assert.equal(jobs.road.id,club.id);p=club.point;car=false;jobs.interact();jobs.interact();
  assert.equal(paid,390);assert.equal(jobs.offers[2].completions,1);
});
