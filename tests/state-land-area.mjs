import assert from 'node:assert/strict';
import test from 'node:test';
import {buildStateWorld,stateTerrainCell} from '../state-world.js';
import {surveyState} from '../scripts/survey-state.mjs';

const sink={quad(){},tri(){},box(){},cyl(){},water(){}};
const world=buildStateWorld(sink);
const chart=(u,v)=>[(u-310)*stateTerrainCell.width*2,(v-425)*stateTerrainCell.depth*2];

test('native collision terrain contains about 125 square kilometres of dry land',()=>{
  const audit=surveyState(world);
  assert.ok(Math.abs(audit.dryLandKm2-125)<.5,audit.dryLandKm2);
  assert.ok(audit.largestLandmassKm2>108&&audit.largestLandmassKm2<110);
  assert.ok(audit.roadConnectedLandKm2>120,'continuous GPS roads reach the mainland and inhabited islands');
  assert.ok(audit.cityKm2>24.8&&audit.heightKm>24);
  assert.ok(audit.chartKm2>audit.dryLandKm2*2.5,'offshore water stays separate from the land measurement');
});

test('northern terrain distinguishes the two towns, cultivated land, lakes and canal banks',()=>{
  for(const [u,v] of [[175,43],[315,-52]])assert.equal(world.terrain(...chart(u,v)),'city');
  for(const [u,v] of [[219,29],[220,34],[366,1]])assert.equal(world.terrain(...chart(u,v)),'farmland');
  for(const [u,v] of [[227,-49],[369,26],[280,69],[278,54],[206,46],[224,46],[274,46]]){
    assert.equal(world.terrain(...chart(u,v)),'water',u+','+v);
  }
  for(let u=211;u<277;u+=3){
    assert.notEqual(world.terrain(...chart(u,43)),'water','north canal bank');
    assert.notEqual(world.terrain(...chart(u,49)),'water','south canal bank');
  }
  assert.equal(world.terrain(...chart(411,36)),'water','open tidal inlet');
});
