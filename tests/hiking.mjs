import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHiking,trailPoint,noteStops,fieldNotes} from '../hiking.js';
import {remainingTrail} from '../hike-navigation.js';
import {buildStateWorld} from '../state-world.js';
import {trailFixture} from '../highland-art.js';
import {trailPhotos,lensAngle} from '../storm-watch.js';
import {createGame} from '../sim.js';
import {progressSaveKey} from '../save-slots.js';

const world=buildStateWorld({tri(){},box(){},cyl(){},quad(){},water(){},material(){}});
const bluff=world.trails.find(t=>t.id==='red-bluff');
function unit(trail){
  const player={...trail.trailhead,speed:2.32},state={protagonist:'Lucia',player};
  let saves=0,ready=true;
  const notes=[];
  const h=createHiking(world,state,{save(){saves++},notify:m=>notes.push(m),sound(){},available:()=>ready});
  function walk(meters,dt=.12){
    Object.assign(player,trailPoint(trail,meters));
    h.step(dt);
  }
  return {h,state,player,notes,walk,count:()=>saves,set:v=>ready=v};
}

test('the six surveyed routes each grant a distinct stamp and three local field notes in order',()=>{
  const peaks=[...world.peaks];
  for(const t of world.trails){
    const {h,notes,count,walk}=unit(t);
    const peak=peaks.find(p=>Math.hypot(p.x-t.lookout.x,p.z-t.lookout.z)<.01);
    if(peak)peaks.splice(peaks.indexOf(peak),1);
    assert.equal(h.label,'Trail guide');
    for(let m=0;m<=t.length;m+=.3)walk(m);
    for(let m=t.length;m>0;m-=.84)walk(m);
    assert.equal(h.record(t).visits,1);
    assert.equal(h.record(t).notes,3);
    assert(h.record(t).best>t.length/3);
    assert.equal(count(),4);
    assert.deepEqual(notes.slice(0,3).map(s=>s.split(' · ')[1]),fieldNotes[t.id]);
    assert(notes[3].includes(t.name));
    assert.equal(new Set(fieldNotes[t.id]).size,noteStops.length);
  }
  assert.equal(peaks.length,0,'every named mountain should have a summit trail');
});

test('stamps cannot be claimed from the deck, after a jump, by driving or with another lead’s partial hike',()=>{
  const {h,walk,state,set}=unit(bluff);
  walk(bluff.length);
  assert.equal(h.record(bluff).visits,0);
  for(let m=0;m<1024;m++)walk(m);
  const saved=JSON.parse(JSON.stringify(h.snapshot()));
  set(false);for(let m=1024;m<=bluff.length;m++)walk(m);
  assert.equal(h.record(bluff).notes,1);
  set(true);walk(1400);walk(bluff.length);assert.equal(h.record(bluff).visits,0);
  state.protagonist='Jason';
  for(let m=1024;m<=bluff.length;m++)walk(m);
  assert.equal(h.record(bluff).notes,0);
  h.restore(saved);state.protagonist='Lucia';
  assert(Math.abs(h.record(bluff).furthest-1023)<.001);
  for(let m=1024;m<bluff.length;m+=.75)walk(m);
  assert.equal(h.record(bluff).visits,1);
  h.restore(null);assert.equal(h.record(bluff).notes,0);
});

test('the guide leaves input untouched on manual movement, a blocked path or during other activities',()=>{
  const {h,set,player}=unit(bluff);
  const move={moveX:.38};
  assert(h.begin(bluff));assert.equal(h.controls(.02,move),move);assert(!h.guide);
  assert(h.begin(bluff));
  const assisted=h.controls(.02,{sprint:true});
  assert(assisted.moveY>.48&&Number.isFinite(assisted.viewAngle));
  player.speed=0;
  for(let i=0;i<84;i++)h.step(1/60);
  assert(!h.guide);
  assert(h.begin(bluff));set(false);assert.equal(h.controls(.02,move),move);
  assert(!h.guide&&!h.label);assert(!h.begin(bluff));
});

test('reverse navigation projects from the current bend and ends at the trailhead',()=>{
  const p=trailPoint(bluff,bluff.length*.62);
  const path=remainingTrail(bluff.points,p,true);
  assert.equal(path.at(-1),bluff.trailhead);
  assert(Math.hypot(path[1].x-p.x,path[1].z-p.z)<1e-6);
  for(let i=3;i<path.length;i++)assert(path[i].s<path[i-1].s);
  assert.equal(bluff.points[0],bluff.trailhead);
});

test('a full simulation walks to the coast, reloads halfway and follows the same trail back to the roadside',t=>{
  const trail=world.trails.find(t=>t.biome==='coastal'),previous=globalThis.localStorage;
  let saved=JSON.stringify({v:3,...trail.trailhead,a:0,cash:99,day:.42,health:100});
  globalThis.localStorage={getItem:k=>k===progressSaveKey?saved:null,setItem(k,v){if(k===progressSaveKey)saved=v},removeItem(){}};
  const events=[];
  let game=createGame(world,{event:m=>events.push(m)});
  t.after(()=>{game.destroy(true);globalThis.localStorage=previous});
  game.start('free');
  assert.equal(game.actionLabel,'Trail guide');
  game.act('interact');assert(events.includes('open-trail'));
  assert(game.hiking.begin(trail));
  for(let i=0;i<495;i++)game.update(.16,{sprint:true});
  assert.equal(game.hiking.record(trail).notes,2);
  game.act('pause');const meters=game.hiking.near().meters;
  game.update(.16,{});assert.equal(game.hiking.near().meters,meters);
  game.destroy();
  game=createGame(world);game.start('free');
  assert(!game.hiking.guide);
  assert.equal(game.hiking.record(trail).notes,2);
  assert(Math.abs(game.hiking.near().meters-meters)<.1);
  for(const back of [false,true]){
    assert(game.hiking.begin(trail,back));
    for(let i=0;i<1200&&game.hiking.guide;i++)game.update(.16,{sprint:true});
    assert(!game.hiking.guide);
    assert(Math.abs(game.hiking.near().meters-(back?0:trail.length))<.6);
    assert.equal(game.hiking.record(trail).visits,1);
  }
});

test('every camera sits past its own viewer lens and every park prop has a cheaper silhouette',()=>{
  const shots=trailPhotos(world);
  assert.equal(shots.length,6);
  assert.equal(new Set(shots.map(p=>p.id)).size,6);
  for(const {trail,mount,pitch,yaw,ready} of shots){
    const viewer=trail.markers.find(p=>p.kind==='viewer');
    assert(ready({rain:1}));
    assert(Math.abs((mount.x-viewer.x)*Math.sin(yaw)-(mount.z-viewer.z)*Math.cos(yaw)-.435)<1e-6);
    assert.equal(mount.y,trail.lookout.y+1.52);
    assert(pitch<0&&pitch>-.5);
    const counts=[0,1].map(lod=>{
      let n=0;
      function face(...args){
        const [tag,color]=args.splice(-2).reverse();
        assert(tag>=0&&tag<=1);
        assert.match(color,/^#[a-f0-9]{6}$/i);
        assert(args.flat().every(Number.isFinite));n+=args.length-2;
      }
      trailFixture({tri:face,quad:face},viewer,trail,lod);
      return n;
    });
    assert(counts[0]>counts[1]*4&&counts[1]>10);
  }
});

test('the camera projects a fixed subject at the indicated optical magnification',()=>{
  const distance=8,size=2;
  const projected=mag=>size/(distance*Math.tan(lensAngle(mag)*Math.PI/360));
  for(const zoom of [1,1.5,3]){
    assert(lensAngle(zoom)>=20&&lensAngle(zoom)<=64.001);
    assert(Math.abs(projected(zoom)/projected(1)-zoom)<1e-8);
  }
});
