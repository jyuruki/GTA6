import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../sim.js';
import {createLoadout} from '../loadout.js';
import {finishVehicleTransition} from './helpers/vehicle-transition.js';

const world={spawn:{x:0,z:0,a:0},bounds:{minX:-160,maxX:160,minZ:-160,maxZ:160},
  roads:[{x1:0,z1:-120,x2:0,z2:120,w:12}],blocks:[{x:54,z:61,w:6,d:1,h:4}],ground:()=>'land',places:[]};
const tick=(g,seconds)=>{for(let i=0;i<Math.ceil(seconds*60);i++)g.update(1/60)};
test('street combat uses camera aim, line of sight and one shared magazine for rival and civilian hits',()=>{
  const g=createGame(world);g.start('free');const gear=createLoadout(g,world,()=>{});
  try{
    assert.equal(gear.fire(),false);g.act('interact');assert.equal(gear.fire(),false);finishVehicleTransition(g);
    Object.assign(g.player,{x:54,z:63,a:Math.PI});
    const people=g.people.filter(p=>p.life);assert(people.length>=3);
    const [behindWall,visible,farther]=people;
    Object.assign(behindWall,{x:54,z:58});const view={heading:0,pitch:0};
    assert.equal(gear.aim(view),null,'opaque wall blocks selection');
    Object.assign(visible,{x:57.5,z:63});Object.assign(farther,{x:59,z:63});
    const right={heading:Math.PI/2,pitch:0};assert.equal(gear.aim(right),visible);
    assert.equal(gear.aim({...right,pitch:.9}),null);
    assert(gear.fire(right));assert.equal(visible.duel.phase,'fall');assert.equal(farther.duel.phase,'flee');assert.match(gear.ammo,/11 \/ 36/);
    assert.equal(gear.fire(right),false);assert.equal(g.heat,1);
    assert(gear.reload());assert.equal(gear.fire(right),false);gear.tick(1.1);assert.match(gear.ammo,/12 \/ 35/);
    assert.equal(g.fireWeapon('sidearm',view),false); // still in the same simulation instant
    assert.equal(behindWall.duel,undefined);
  }finally{g.destroy()}
});
test('a nearby civilian counters, guards absorb that contact, and a clean follow-up leads to recovery',()=>{
  const g=createGame(world);g.start('free');
  try{
    g.act('interact');finishVehicleTransition(g);Object.assign(g.player,{x:-45,z:60,a:0});
    const p=g.people.find(p=>p.life);Object.assign(p,{x:-45,z:58.5});
    assert(g.punch({heading:0}));assert.equal(p.duel.phase,'hit');tick(g,.6);g.guard(true);
    tick(g,1.18);assert.equal(g.health,100);assert.equal(g.people.find(a=>a.lead===g.protagonist).pose,'block');
    g.guard(false);tick(g,1.65);assert(g.health<100,'a second counter should connect when unguarded');
    assert(g.punch({heading:0}));assert.equal(p.duel.phase,'fall');tick(g,2.7);assert.equal(p.pose,'rise');
    tick(g,1);assert.equal(p.duel.phase,'flee');
  }finally{g.destroy()}
});
