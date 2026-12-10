import test from 'node:test';
import assert from 'node:assert/strict';
import {createVehicleDestruction} from '../vehicle-destruction.js';
import {createStreetCombat} from '../street-combat.js';
import {createLoadout} from '../loadout.js';
test('car damage threshold, blast chain, immediate rocket and no double explosion',()=>{
 const fleet=[{x:0,z:0,damaged:.80,speed:10,driver:'traffic'},{x:4,z:0,damaged:0,speed:8,driver:'traffic'},{x:30,z:0,damaged:0,speed:8,driver:'traffic'}],bursts=[];
 const d=createVehicleDestruction({fleet:()=>fleet,burst:b=>bursts.push(b)});
 assert.equal(d.hit(fleet[0],.13),false);
 assert.equal(d.hit(fleet[0],.02),true);
 assert.equal(fleet[1].destroyed,true);assert.notEqual(fleet[2].destroyed,true);
 assert.equal(d.detonate(fleet[0],'rpg'),false);
 assert.equal(d.hit(fleet[2],0,'rpg'),true);assert.equal(fleet[2].speed,0);
 assert.equal(bursts.length,3);
});
test('dead occupants never acquire lock-on; headshot kills driving NPC',()=>{
 const player={x:0,z:0,a:0},vehicle={driver:'traffic'};
 const dead={x:0,z:-3,health:0,incapacitated:true},driver={x:0,z:-5,health:100,vehicleRef:vehicle};
 let deadCalls=0;
 const combat=createStreetCombat({player,time:()=>0,available:()=>true,walkable:()=>true,clear:()=>true,
   crime:()=>{},signal:()=>{},damage:()=>{},engage:()=>{},impact:()=>{},onDriverDeath:()=>deadCalls++});
 assert.equal(combat.aim('sidearm',{heading:0},[dead,driver]),driver);
 assert.equal(combat.strike('sidearm',{heading:0,aspect:1,project:(p,h)=>({x:.5,y:h>1.6?.5:.59})},[dead,driver],[dead,driver]),true);
 assert.equal(driver.incapacitated,true);assert.equal(driver.headDestroyed,true);
 assert.equal(deadCalls,1);assert.equal(combat.aim('sidearm',{heading:0},[dead,driver]),null);
});
test('free-play infinite ammo does not affect campaign ammunition',()=>{
 const store=new Map(),openProgressStorage=()=>({getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)});
 // The loadout's real storage remains optional in the browser test environment.
 const fakeWorld={places:[],venues:[]};
 const game={protagonist:'Lucia',freePlaySlot:true,completed:0,missionActive:false,vehicle:null,canShoot:true,
   fireWeapon:()=>true,save:()=>{},time:0};
 const kit=createLoadout(game,fakeWorld,()=>{});
 for(let i=0;i<80;i++)assert.equal(kit.fire({heading:0}),true);
 assert.match(kit.ammo,/∞/);
 game.freePlaySlot=false;game.completed=2;
 assert.doesNotMatch(kit.ammo,/∞/);
 assert.equal(kit.fire({heading:0}),true);assert.match(kit.ammo,/11 \/ 36/);
 game.missionActive=true;assert.doesNotMatch(kit.ammo,/∞/);
});