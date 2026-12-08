import assert from 'node:assert/strict';
import test from 'node:test';
import {legacyPlacement,storyRoomMarks} from '../legacy-sites.js';
import {buildWorld} from '../world.js';
import {buildStateWorld} from '../state-world.js';
import {createGame} from '../sim.js';
import {finishVehicleTransition} from './helpers/vehicle-transition.js';

const mesh={box(){},tri(){},quad(){},cyl(){},water(){}};
function memory(t){
  const values=new Map();
  const previous=globalThis.localStorage;
  globalThis.localStorage={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
  t.after(()=>{if(previous)globalThis.localStorage=previous;else delete globalThis.localStorage});
  return values;
}
function walkTo(g,p){Object.assign(g.player,{x:p.x,z:p.z,speed:0});g.update(.016)}
function driveTo(g,p){
  Object.assign(g.vehicle,{x:p.x,z:p.z,speed:0,lateral:0});
  Object.assign(g.player,{x:p.x,z:p.z,speed:0});g.update(.016);
}
function getOut(g){
  if(!g.vehicle)return;
  g.vehicle.speed=0;g.act('interact');finishVehicleTransition(g);assert.equal(g.vehicle,null);
}
function meet(g){
  getOut(g);const offer=g.storyContact;
  assert.ok(offer);walkTo(g,offer);assert.ok(g.canMeetStory,offer.name);
  assert.equal(g.missionActive,false);g.act('interact');assert.equal(g.scene.title,offer.title);
  g.act('skip');
}
function roll(g,seconds,input={}){for(let i=0;i<Math.ceil(seconds/.1);i++)g.update(.1,input)}
function dial(g,direction){
  g.act('interact');const {target}=g.storyRadio;
  g.act('radio-send');assert.ok(g.storyRadio.message.includes('Static'));
  for(let i=0;i<3;i++)g.act('radio-'+direction);
  assert.deepEqual([g.storyRadio.frequency,g.storyRadio.locked],[target,true]);g.act('radio-send');
  assert.equal(g.storyRadio,null);
}
for(const regional of [false,true]){
  test((regional?'expanded state':'compact city')+' plays the three radio episodes, preserves a checkpoint and delivers the chosen edition',t=>{
    const saves=memory(t),world=regional?buildStateWorld(mesh):buildWorld(mesh);
    const key=regional?'leonida-drive.state.1':'leonida-drive.campaign.3';
    if(!regional)saves.set(key,JSON.stringify({v:3,...world.spawn,crew:'Lucia',cash:600,health:100,style:'sport',story:6,missionOn:false}));
    const heard=[];
    let game=createGame(world,{event:e=>heard.push(e)});
    function reload(){game.save();game.destroy();game=createGame(world,{event:e=>heard.push(e)});game.start(regional?'free':'story')}
    game.start(regional?'free':'story');assert.equal(game.nextMission,'The Last Broadcast');
    assert.equal(game.missionActive,false);game.act('mission');assert.equal(game.missionActive,false);
    const baseline=game.cash;
    // Selecting Continue and walking or parking on the offer cannot accept the episode.
    reload();assert.equal(game.missionActive,false);driveTo(game,game.storyContact.road);
    game.act('mission');assert.equal(game.missionActive,false);meet(game);
    walkTo(game,game.target);assert.equal(game.actionLabel,'Record harbor bell');
    game.act('interact');roll(game,.4);assert.ok(game.objective.startsWith('Recording'));
    walkTo(game,{x:game.target.x+12,z:game.target.z});assert.equal(game.stageIndex,0);assert.ok(!game.objective.startsWith('Recording'));
    walkTo(game,game.target);game.act('interact');roll(game,3.2);assert.equal(game.stageIndex,1);
    walkTo(game,game.target);game.act('interact');roll(game,4.2);assert.equal(game.scene.beat,'meeting');
    game.act('next');const line=game.scene.text;reload();assert.equal(game.scene.text,line);
    game.act('skip');walkTo(game,game.target);game.act('interact');assert.equal(game.scene.beat,'outro');
    assert.equal(game.cash,baseline+620);reload();assert.equal(game.scene.beat,'outro');game.act('skip');
    assert.equal(game.missionActive,false);assert.equal(game.cash,baseline+620);
    assert.ok(heard.includes('harbor-bell'));
    meet(game);walkTo(game,game.target);game.act('interact');finishVehicleTransition(game);
    assert.equal(game.vehicle?.style,'van');assert.equal(game.stageIndex,1);
    driveTo(game,game.target);dial(game,'up');assert.equal(game.stageIndex,2);
    reload();assert.equal(game.vehicle?.style,'van');assert.ok(game.remainingTime>5);
    // Re-open the last relay with its timer nearly out, then retry from the van checkpoint.
    const saved=JSON.parse(saves.get(key));game.destroy();saves.set(key,JSON.stringify({...saved,timer:4.1}));
    game=createGame(world);game.resume();roll(game,4.5);assert.equal(game.status,'failed');
    game.act('retry');assert.ok(game.remainingTime>20);driveTo(game,game.target);dial(game,'down');
    assert.equal(game.scene.title,'Borrowed Time');game.act('skip');assert.equal(game.cash,baseline+1500);
    meet(game);walkTo(game,game.target);game.act('interact');
    assert.equal(game.storyAlternates.length,1);assert.ok(game.target.name.includes('Pier crew'));
    assert.ok(game.storyAlternates[0].name.includes('Farm order'));
    const first=regional?game.storyAlternates[0]:game.target;
    walkTo(game,first);game.act('interact');assert.equal(game.storyAlternates.length,0);
    assert.equal(game.actionLabel===(regional?'Deliver pier copies':'Deliver farm order'),false);
    reload();walkTo(game,game.target);assert.equal(game.actionLabel,regional?'Deliver pier copies':'Deliver farm order');
    game.act('interact');assert.equal(game.lastStoryResult.reward,regional?1070:950);
    assert.equal(game.scene.beat,'outro');game.act('skip');assert.equal(game.storyContact.title,'The Bent Corner');assert.equal(game.missionActive,false);
    assert.equal(game.cash,baseline+(regional?2570:2450));
    assert.equal(game.completed,regional?3:9);game.destroy();
  })
}
test('the first two episodes hand off once and a legacy free-roam save stays in free play',t=>{
  const values=memory(t),world=buildWorld(mesh),key='leonida-drive.campaign.3';
  const base={v:3,...world.spawn,cash:700,health:100,style:null,crew:'Lucia'};
  values.set(key,JSON.stringify({...base,missionOn:true,story:0,stage:3}));
  let g=createGame(world);g.start('story');walkTo(g,g.target);g.act('interact');assert.equal(g.status,'play');
  const mark={...storyRoomMarks.apartment,a:0};
  g.syncInterior(legacyPlacement(world,'apartment').toWorld(mark),{...mark,id:'apartment',section:'entry',legacy:true});g.act('interact');
  assert.equal(g.scene.beat,'outro');g.destroy();g=createGame(world);g.start('story');g.act('skip');
  assert.equal(g.scene.title,'Getaway Driver');assert.equal(g.scene.beat,'intro');g.destroy();
  values.set(key,JSON.stringify({...base,missionOn:false,story:2}));
  g=createGame(world);g.start('story');assert.equal(g.missionActive,false);assert.equal(g.storyContact.title,'Dead Air');
  walkTo(g,g.storyContact);roll(g,.2);assert.equal(g.missionActive,false);
  g.act('interact');assert.equal(g.scene.title,'Dead Air');g.destroy();
});
