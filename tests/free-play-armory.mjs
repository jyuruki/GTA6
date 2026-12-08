import test from 'node:test';
import assert from 'node:assert/strict';
import {createLoadout} from '../loadout.js';
import {weapons} from '../armory.js';
import {actorKey,actorGeometry} from '../actor-model.js';
import {buildStateWorld} from '../state-world.js';
import {createGame} from '../sim.js';

function store(){
 const entries=new Map();return {get length(){return entries.size},key:i=>[...entries.keys()][i],getItem:k=>entries.get(k)??null,
  setItem:(k,v)=>entries.set(k,String(v)),removeItem:k=>entries.delete(k)};
}
test('free play starts directly on the statewide streets with eight usable weapons and no campaign contacts',t=>{
 const old=globalThis.localStorage;globalThis.localStorage=store();t.after(()=>{globalThis.localStorage=old});
 const world=buildStateWorld({box(){},quad(){},tri(){},cyl(){},water(){}});
 const game=createGame(world,{freePlay:true});game.start('free');t.after(()=>game.destroy(true));
 const gear=createLoadout(game,world,()=>{});
 assert.equal(game.status,'play');assert.equal(game.missionActive,false);assert.equal(game.storyContact,null);
 assert.ok(Math.hypot(world.spawn.x-game.player.x,world.spawn.z-game.player.z)<2);
 assert.equal(game.availableEpisodes.length,0);assert.ok(game.fieldJobs.offers.length);
 assert.deepEqual(gear.owned,Object.keys(weapons));assert.equal(gear.owned.length,8);
 gear.choose('launcher');assert.equal(game.cash,180);
 const restored=createLoadout(game,world,()=>{});assert.equal(restored.equipped,'launcher');
 assert.match(gear.ammo,/Sidearm/); // Road vehicles still use the driver's sidearm.
});
test('campaign loadouts unlock after the guided pair and preserve spent ammo and the selected weapon',t=>{
 const old=globalThis.localStorage;globalThis.localStorage=store();t.after(()=>{globalThis.localStorage=old});
 const g={completed:0,protagonist:'Lucia',status:'play',canShoot:true,fireWeapon:()=>true};
 const world={places:[]},gear=createLoadout(g,world,()=>{});assert.deepEqual(gear.owned,['sidearm']);
 gear.fire();g.completed=2;gear.tick(.1);assert.equal(gear.owned.length,8);assert.match(gear.ammo,/11 \/ 36/);
 gear.choose('launcher');gear.fire();gear.tick(.2);assert.match(gear.ammo,/0 \/ 3/);
 const resumed=createLoadout(g,world,()=>{});assert.equal(resumed.equipped,'launcher');assert.match(resumed.ammo,/0 \/ 3/);
 const jason=createLoadout({...g,protagonist:'Jason'},world,()=>{});assert.equal(jason.equipped,'sidearm');assert.match(jason.ammo,/12 \/ 36/);
});
test('free play and campaign keep distinct saves, inventories, activities and reset tokens',async t=>{
 const old=globalThis.location;globalThis.location=new URL('https://example.test/?mode=free');
 const sandbox=await import('../save-slots.js?slot-check');
 globalThis.location=new URL('https://example.test/');
 const campaign=await import('../save-slots.js?campaign-check');
 t.after(()=>{if(old===undefined)delete globalThis.location;else globalThis.location=old});
 const storage=store();
 for(const slot of [sandbox,campaign]){
   storage.setItem(slot.progressSaveKey,'saved');storage.setItem(slot.progressKeys.loadout('Lucia'),'ammo');storage.setItem(slot.progressKeys.tour('zoo'),'visited');
 }
 sandbox.clearWorldProgress(storage);assert.equal(storage.getItem(sandbox.progressSaveKey),null);
 assert.equal(storage.getItem(campaign.progressSaveKey),'saved');assert.equal(storage.getItem(campaign.progressKeys.loadout('Lucia')),'ammo');
 assert.equal(storage.getItem(campaign.progressKeys.tour('zoo')),'visited');assert.equal(storage.getItem(campaign.resetStampKey()),null);
});
test('the equipped weapons use distinct cached meshes while aiming',()=>{
 const actor={lead:'Lucia',pose:'fire'};
 const meshes=Object.keys(weapons).map(weapon=>actorGeometry({...actor,weapon}));
 assert.equal(new Set(meshes).size,8);
 assert.notDeepEqual(meshes.at(-1).vertices,meshes[0].vertices);
 assert.equal(actorKey({...actor,pose:'walk',weapon:'launcher'}),actorKey({...actor,pose:'walk',weapon:'sidearm'}));
});
