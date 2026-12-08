import assert from 'node:assert/strict';
import test from 'node:test';
import {buildStateWorld} from '../state-world.js';
import {createCollisionWorld} from '../physics.js';

const sink={box(){},tri(){},quad(){},cyl(){},water(){}};
const world=buildStateWorld(sink),collision=createCollisionWorld(world);
const streetRoads=world.roads.filter(r=>r.streetDistrict);
const key=(x,z)=>x+','+z;

test('all platted blocks join the statewide road graph with exact at-grade endpoints',()=>{
  const junctions=new Map();
  for(const r of world.roads){
    const a=key(r.x1,r.z1),b=key(r.x2,r.z2);
    if(!junctions.has(a))junctions.set(a,[]);
    if(!junctions.has(b))junctions.set(b,[]);
    junctions.get(a).push(b);if(!r.oneWay)junctions.get(b).push(a);
  }
  const origin=world.roads.find(r=>r.rank===2&&r.z1>0),start=key(origin.x1,origin.z1);
  const queue=[start],reachable=new Set(queue);
  for(let i=0;i<queue.length;i++)for(const next of junctions.get(queue[i])){
    if(!reachable.has(next)){queue.push(next);reachable.add(next)}
  }
  for(const r of streetRoads){
    assert.ok(reachable.has(key(r.x1,r.z1))&&reachable.has(key(r.x2,r.z2)),r.streetName);
    assert.ok(junctions.get(key(r.x1,r.z1)).length>=2&&junctions.get(key(r.x2,r.z2)).length>=2,r.streetName);
  }
  for(const [id,minKm] of [['bayfrontrow',7],['redlandexchange',7],['cypresssquare',9]]){
    const place=world.places.find(p=>p.id===id),local=streetRoads.filter(r=>r.streetDistrict===place.name);
    assert.ok(local.some(r=>r.roadClass==='collector')&&local.some(r=>r.roadClass==='local'));
    assert.ok(local.reduce((m,r)=>m+r.lengthMetres,0)>minKm*1000);
    assert.ok(world.trafficSignals.some(j=>j.arms.some(a=>a.road.streetDistrict===place.name)));
    assert.ok(world.blocks.filter(b=>b.frontage&&Math.hypot(b.x-place.x,b.z-place.z)<250).length>60);
  }
  assert.ok(world.roadside.counts.streetSign>=20);
  // Check that the actual near-detail streetscape contains painted blade lettering.
  const place=world.places.find(p=>p.id==='cypresssquare'),size=world.sceneryTileSize;
  const sign=world.trafficSignals.filter(j=>j.arms.some(a=>a.road.streetDistrict===place.name))
    .sort((a,b)=>Math.hypot(a.x-place.x,a.z-place.z)-Math.hypot(b.x-place.x,b.z-place.z))[0];
  let lettering=0;
  const draw={...sink,quad(a,b,c,d,color){if(color==='#f4f4de')lettering++}};
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
    world.drawSceneryTile(draw,Math.floor(sign.x/size)+i,Math.floor(sign.z/size)+j,0);
  assert.ok(lettering>50);
  const seat=streetRoads.filter(r=>r.streetDistrict==='Cypress Square');
  for(const prefix of ['NE','NW','SE','SW']){
    const avenue=seat.find(r=>r.streetName===prefix+' 1st Avenue'),street=seat.find(r=>r.streetName===prefix+' 1st Street');
    assert.equal(avenue.x1,avenue.x2);assert.equal(street.z1,street.z2);
  }
});

test('car lanes throughout every new urban plat stay on dry, unobstructed asphalt',()=>{
  for(const r of streetRoads){
    assert.ok(!r.deck,r.streetName);
    const n=Math.ceil(r.lengthMetres/7),ux=(r.x2-r.x1)/r.lengthMetres,uz=(r.z2-r.z1)/r.lengthMetres;
    for(let i=0;i<=n;i++)for(const offset of [-r.w*.32,0,r.w*.32]){
      const x=r.x1+(r.x2-r.x1)*i/n-uz*offset,z=r.z1+(r.z2-r.z1)*i/n+ux*offset;
      assert.equal(world.surface(x,z),'paved',r.streetName);
      assert.notEqual(world.terrain(x,z),'water',r.streetName);
      assert.equal(world.venueReserved(x,z,.85),false,r.streetName);
      assert.equal(collision.hit({x,z},.85),false,r.streetName);
    }
  }
});
