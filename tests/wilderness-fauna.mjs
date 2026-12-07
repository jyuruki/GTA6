import test from 'node:test';
import assert from 'node:assert/strict';
import {buildStateWorld} from '../state-world.js';
import {animalTriangles,createWildernessFauna,faunaSpecies} from '../wilderness-fauna.js';
const world=buildStateWorld({box(){},cyl(){},tri(){},quad(){},water(){}});
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const point=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);

test('all wild species use finite, articulated, two-detail original surfaces in both renderer paths',()=>{
  assert.equal(faunaSpecies.length,48);
  for(const s of faunaSpecies){
    const a={id:s.id,species:s.id,x:116,y:4.1,z:-208,a:.36,scale:1,phase:.13,behavior:s.gait==='flier'||s.gait==='flutter'||s.gait==='soarer'?'fly':'walk',airborne:['flier','flutter','soarer'].includes(s.gait)};
    function frame(t,lod){
      const vertices=[];
      const count=animalTriangles(a,t,lod,(p,q,r,c)=>{
        assert.match(c,/^#[0-9a-f]{6}$/i,s.name);
        for(const v of [p,q,r]){assert.ok(v.length===3&&v.every(Number.isFinite));vertices.push(v.slice());}
      });
      assert.equal(vertices.length,count*3);return vertices;
    }
    const p=frame(.11,0),q=frame(1.04,0),low=frame(.11,1);
    assert.ok(p.length<=2040&&low.length<=620,s.name+' triangle budget');
    assert.ok(low.length<p.length,s.name+' distance detail');
    const moved=p.some((v,i)=>Math.abs(point(v,p[0])-point(q[i],q[0]))>.000007);
    assert.ok(moved,s.name+' articulated local anatomy');
  }
});

test('all 48 species live outside venues and all five real trailheads have an introduction within 25 metres',()=>{
  const fauna=createWildernessFauna(world),outside=new Set(),trails=new Map();
  function sample(p){
    const list=fauna.update(.04,p,3,.82);
    assert.ok(list.length<=19);
    for(const [i,a] of list.entries()){
      if(i)assert.ok(a.range>=list[i-1].range);
      assert.ok(fauna.habitatAt(a.x,a.z),a.name+' ground clearance');
      assert.notEqual(world.terrain(a.x,a.z),'city');
      assert.notEqual(world.surface(a.x,a.z),'paved');
      assert.equal(world.venueReserved(a.x,a.z,.45),false);
      assert.equal(a.water,world.ground(a.x,a.z)==='water');
      if(!a.trail)outside.add(a.species);
    }
    return list;
  }
  for(const t of world.trails){
    const group=sample(t.trailhead).filter(a=>a.trail===t.id);
    assert.ok(group.length>0&&group[0].range<25,t.name);
    trails.set(t.id,group[0].species);
    for(let i=0;i<t.points.length;i+=3)sample(t.points[i]);
  }
  assert.equal(trails.size,5);
  // Sample forest, coast, fresh water, open sea, cities and protected venue
  // footprints, including hundreds of locations away from the tourist trails.
  const b=world.bounds;
  for(let z=b.minZ+220;z<b.maxZ;z+=709)for(let x=b.minX+220;x<b.maxX;x+=733)sample({x,z});
  assert.deepEqual([...outside].sort(),faunaSpecies.map(s=>s.id).sort());
});

test('close approaches cause flight and group members remain grounded while roaming independently',()=>{
  const fauna=createWildernessFauna(world),twice=createWildernessFauna(world),trail=world.trails.find(t=>t.id==='kalaga-summit'),p=trail.trailhead;
  const start=fauna.update(0,p,0,.42),copy=twice.update(0,p,0,.42);
  assert.deepEqual(start.map(a=>[a.id,a.x,a.z]),copy.map(a=>[a.id,a.x,a.z]));
  const deer=start.find(a=>a.trail===trail.id&&a.species==='whiteTailedDeer');assert.ok(deer);
  const origin={x:deer.x,z:deer.z},observer={x:deer.x+.9,z:deer.z+1};
  let reacted=false;
  for(let i=0;i<130;i++){
    fauna.update(.05,observer,i*.05,.42);
    const a=fauna.animals.find(a=>a.id===deer.id);assert.ok(a);
    if(a.behavior==='flee')reacted=true;
    assert.ok(Math.abs(a.y-world.landHeightAt(a.x,a.z))<.09);
    assert.ok(fauna.habitatAt(a.x,a.z),a.name+' stayed out of solid geometry');
  }
  assert.ok(reacted&&dist(origin,deer)>2.8);
  const wet=world.trails.find(t=>t.id==='grassriver-walk');
  const birds=fauna.update(.05,wet.trailhead,13,.45);
  const spoon=birds.find(a=>a.species==='roseateSpoonbill');assert.ok(spoon);
  const watcher={x:spoon.x+.45,z:spoon.z+.52};
  for(let i=0;i<16;i++)fauna.update(.07,watcher,13+i*.07,.45);
  assert.equal(spoon.airborne,true);assert.ok(spoon.y-world.landHeightAt(spoon.x,spoon.z)>.85);
  fauna.dispose();assert.deepEqual(fauna.animals,[]);
});

test('a wild deer accelerates into its escape stride and blends out of its grazing pose',()=>{
  const fauna=createWildernessFauna(world),trail=world.trails.find(t=>t.id==='kalaga-summit');
  const a=fauna.update(0,trail.trailhead,0,.42).find(a=>a.trail===trail.id&&a.species==='whiteTailedDeer');
  assert(a);a.behavior='forage';a.forageWeight=1;
  const observer={x:a.x+.7,z:a.z+.8};
  const weights=[],poses=[];
  for(let i=0;i<28;i++){
    const x=a.x,z=a.z,previous=a.gaitPhase;
    fauna.update(.05,observer,i*.05,.42);
    const covered=Math.hypot(a.x-x,a.z-z);
    assert(Math.abs((a.gaitPhase-previous)*faunaSpecies.find(s=>s.id===a.species).speed*a.scale-covered)<1e-7);
    weights.push(a.gaitWeight);poses.push(a.forageWeight);
  }
  assert(weights[0]<.3&&Math.max(...weights)>1);
  assert(poses[0]>.7&&poses[0]<1&&poses.at(-1)<.03);
  fauna.dispose();
});
