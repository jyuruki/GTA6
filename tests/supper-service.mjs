import {minutesPerSecond} from '../transit.js';
import {progressSaveKey} from '../save-slots.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {buildStateWorld} from '../state-world.js';
import {buildWorld} from '../world.js';
import {createGame} from '../sim.js';
import {createCollisionWorld} from '../physics.js';
import {locateStoryContact} from '../story-contacts.js';
import {isExposureSet,exposureMesh} from '../exposure-scenery.js';
import {legacyPlacement,kitchenStation} from '../legacy-sites.js';
import {campaignForWorld,storyStep,restoreStoryChoices} from '../campaign-stories.js';
import {finishVehicleTransition} from './helpers/vehicle-transition.js';
import {openTable,restoreTable,operateTable,tickTable,tableDial,storyRecipe,rolls,pictureLength} from '../supper-table.js';
import {cookBand} from '../kitchen.js';

test('the cutting table rejects a false ending and preserves a partial cut without trusting malformed saves',()=>{
  const st={mode:'splice'},t=openTable(st);
  for(const key of ['chair','pot','bus','moon'])operateTable(t,key);
  assert.equal(operateTable(t,'check'),undefined);
  assert.match(t.hint,/pink|ticket/);
  operateTable(t,'chair');operateTable(t,'undo');
  const partial=openTable(st,t);
  assert.deepEqual(partial.order,['pot','bus']);
  assert.deepEqual(restoreTable(st,{mode:'splice',order:['bus','bus']}).order,[]);
  assert.deepEqual(restoreTable(st,{mode:'splice',order:['bogus']}).order,[]);
  assert.equal(restoreTable({mode:'supper'},t),null);
  assert.equal(restoreTable({mode:'picture'},{mode:'picture',time:Infinity}).time,0);
  assert.deepEqual(restoreStoryChoices(campaignForWorld(false,new Map()),{screening:'other',supper:10}),{});
  operateTable(partial,'reset');
  for(const r of rolls)operateTable(partial,r.id);
  assert.equal(operateTable(partial,'check').done,true);
});
test('the donated recipe uses the kitchen timer, has assistance and never consumes the home pantry',()=>{
  const t=openTable({mode:'supper'});
  assert.equal(operateTable(t,'serve'),undefined);
  for(let i=0;i<3;i++)operateTable(t,'assist');
  assert.equal(operateTable(t,'serve').stars,2);
  operateTable(t,'retry');
  for(let i=0;i<3;i++){
    const [lo,hi]=cookBand(storyRecipe,i);
    tickTable(t,(lo+hi)*.5*(1.56-.11*i));
    assert.ok(tableDial(t)>lo&&tableDial(t)<hi);
    operateTable(t,'cook');
  }
  assert.equal(operateTable(t,'serve').stars,3);
});
const mesh={box(){},tri(){},quad(){},cyl(){},water(){},material(){}};
function walk(g,p){Object.assign(g.player,{x:p.x,z:p.z,speed:0});g.update(.016)}
function drive(g,p){Object.assign(g.vehicle,{x:p.x,z:p.z,speed:0,lateral:0});walk(g,p)}
function out(g){if(g.vehicle){g.vehicle.speed=0;g.act('interact');finishVehicleTransition(g);assert.equal(g.vehicle,null)}}
for(const regional of [false,true])test((regional?'state':'city')+' · old end saves finish both cuts, interrupted activities, branch scenes and the epilogue',t=>{
  const w=(regional?buildStateWorld:buildWorld)(mesh),places=new Map(w.places.map(p=>[p.id,p]));
  const home=legacyPlacement(w,'apartment'),key=progressSaveKey,spatial=createCollisionWorld(w);
  const prev=globalThis.localStorage,store=new Map();
  globalThis.localStorage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
  t.after(()=>{if(prev)globalThis.localStorage=prev;else delete globalThis.localStorage});
  const base=15,all=campaignForWorld(regional,places);
  assert.equal(all.length,22);
  for(const alternate of [false,true]){
    const prior={edition:alternate?'farm':'pier',galaCrew:alternate?'juniors':'dock',collection:alternate?'pier':'ridge'};
    const choices={...prior,screening:alternate?'road':'yard'};
    store.set(key,JSON.stringify({v:3,...w.spawn,crew:'Lucia',style:'sport',health:100,cash:0,story:base,storyChoices:prior}));
    let g=createGame(w);g.resume();
    const reload=()=>{g.save();g.destroy();g=createGame(w);g.resume()};
    let previous=w.spawn;
    for(const ep of all.slice(base)){
      assert.equal(g.storyFinished,false);
      const contact=g.storyContact;assert.equal(contact.title,ep.title);out(g);walk(g,contact);
      assert.equal(g.canMeetStory,true,ep.key+' walk up');g.act('interact');assert.equal(g.scene.title,ep.title);
      g.act('next');reload();assert.equal(g.scene.index,2);g.act('skip');
      for(let i=0;i<ep.steps.length;i++){
        const st=storyStep(ep,i,regional,null,choices),context=ep.key+' '+i+' '+st.mode;
        assert.equal(g.stageIndex,i,context);assert.equal(g.status,'play');
        const second=st.mode==='crewChoice'&&alternate;
        const site=places.get(second?st.alternateId:st.id);assert.ok(site,context);
        const goal=second?g.storyAlternates[0]:g.target;
        assert.ok(goal,context+' has a marker');
        const approach=locateStoryContact(w,spatial,site,{name:site.name});
        assert.ok(approach?.road,context+' reachable curb at '+site.id);
        assert.ok(g.roadRoute(previous,approach.road,true).length>=1,context+' connected to last stop');
        previous=approach.road;
        if(!st.room&&!st.missionVan&&!['van','passage'].includes(st.mode)){
          assert.ok(Math.hypot(goal.x-approach.x,goal.z-approach.z)<.1,context+' targeted at the surveyed curb');
        }
        if(st.mode==='van'){
          out(g);walk(g,goal);g.act('interact');finishVehicleTransition(g);assert.equal(g.vehicle?.style,'van',context);
        }else if(st.missionVan){
          assert.ok(g.vehicle?.storyTruck);drive(g,goal);
        }else{
          if(g.vehicle)out(g);
          walk(g,goal);
          assert.equal(g.actionLabel,second?st.alternateLabel:st.label,context);
          if(st.room){
            assert.equal(g.storyRoom,'apartment');
            g.act('interact');assert.equal(g.stageIndex,i,'the street cannot trigger the apartment goal');
            assert.equal(g.cookingAtHome,st.mode==='supper');
            // Save on the walkable floor next to the island or in front of the stove.
            const p=st.mode==='supper'&&alternate?{...kitchenStation,a:1.6}:{x:1.06,z:-1.75,a:1.63};
            assert.ok(g.syncInterior(home.toWorld(p),{...p,id:'apartment',legacy:true,section:'entry'}));
            assert.equal(g.roomTask,st.label);
          }
          if(st.mode==='passage'){
            assert.equal(g.cash,0);
            assert.ok(g.transit.buy('vice','northpoint').error);
          }
          g.act('interact');
          if(st.mode==='passage'){
            assert.equal(g.transit.active,true,context);
            assert.equal(g.transit.journey.paid,0);
            assert.deepEqual(g.transit.journey.route.rides.map(ride=>ride.service.kind),['bus','bus']);
            for(let j=0;j<18;j++)g.update(.16);
            reload();assert.equal(g.transit.active,true,'saved transfer');
            const {route}=g.transit.journey;
            if(alternate){g.act('skip');g.act('skip')}
            else{
              const limit=Math.ceil((route.arrival-g.transit.now)/minutesPerSecond/.16)+1;
              let transferred=false;
              for(let j=0;j<limit&&g.transit.active;j++){
                g.update(.16);
                if(!transferred&&g.transit.active&&g.transit.now>route.rides[0].arrival){
                  const at=g.transit.now;
                  reload();assert.equal(g.transit.now,at);
                  transferred=true;
                }
              }
              assert.equal(transferred,true);
            }
            assert.equal(g.transit.trips,1);
            assert.equal(g.transit.active,false);assert.equal(g.transit.last.id,'bayside');assert.equal(g.cash,0);
          }
          if(st.mode==='supper'){
            assert.equal(g.storyTable?.mode,st.mode,context);
            g.useTable('assist');reload();assert.equal(g.interior.id,'apartment');
            g.act('interact');assert.deepEqual(g.storyTable?.hits,[1]);
            g.useTable('assist');g.useTable('assist');g.useTable('serve');
            assert.equal(g.storyDecisions.supper,2);
          }
          if(st.mode==='splice'){
            assert.equal(g.storyTable?.mode,st.mode);
            g.useTable('bus');g.useTable('check');assert.ok(g.storyTable.hint);
            g.useTable('undo');g.useTable('moon');g.useTable('close');g.act('roam');reload();
            walk(g,g.storyContact);g.act('interact');walk(g,g.target);g.act('interact');
            assert.deepEqual(g.storyTable.order,['moon']);
            for(const key of ['bus','pot','chair','check'])g.useTable(key);
          }
          if(st.mode==='record'){
            assert.equal(g.recording?.name,st.sample);
            g.update(.08);assert.ok(g.recording.elapsed>0);
            g.act('interact');assert.equal(g.recording,null);
            g.act('interact');assert.equal(g.recording?.elapsed,0);
            for(let j=0;j<40&&g.stageIndex===i&&g.missionActive;j++)g.update(.16);
            assert.equal(g.recording,null);
          }
          if(st.mode==='cue'){
            assert.equal(g.storyCue.index,1);
            for(let j=0;g.storyCue&&j<200;j++){
              if(g.storyCue.card===g.storyCue.wanted)g.act('interact');
              else g.update(.16);
            }
            assert.equal(g.storyCue,null);
          }
          if(st.mode==='picture'){
            const display=g.items.filter(isExposureSet);
            assert.deepEqual(display.map(p=>p.type),['gala-screen','film-projector','mae-chair'],context);
            for(const item of display){
              assert.ok(!spatial.hit(item,.2));
              assert.ok(exposureMesh(item.type,item.frame).length>50);
            }
            assert.equal(g.storyTable?.mode,st.mode);
            g.useTable('finish');g.update(.1);assert.equal(g.storyTable.time,.1);
            g.useTable('toggle');g.update(.1);assert.equal(g.storyTable.time,.1);
            reload();g.act('interact');assert.equal(g.storyTable.time,.1);
            if(alternate)g.useTable('skip');
            else{
              for(let j=0;j<300;j++)g.update(.25);
              assert.equal(g.storyTable.time,pictureLength);
              g.useTable('finish');
            }
          }
        }
        if(st.talk){
          assert.equal(g.scene?.beat,'meeting',context);
          const line=g.scene.text;assert.equal(line,st.talk[0][1],context);
          reload();assert.equal(g.scene?.text,line,context+' restored branch');g.act('skip');
        }
        if(st.room&&g.status!=='scene')g.leaveInterior(home.exteriorDoor);
      }
      assert.equal(g.scene?.beat,'outro',ep.title);
      if(ep.alternateEnding)assert.equal(g.lastStoryResult.outcome,alternate?ep.alternateEnding.outcome:ep.outcome);
      const paid=g.cash;reload();assert.equal(g.scene.beat,'outro');g.act('skip');assert.equal(g.cash,paid);
      if(g.interior)g.leaveInterior(home.exteriorDoor);
      if(ep.key==='seventeenth')assert.equal(g.filmUnlocked,true);
      t.diagnostic(ep.title+' '+choices.screening+' · $'+paid);
    }
    assert.equal(g.completed,22);assert.equal(g.storyFinished,true);assert.equal(g.storyContact,null);
    assert.deepEqual(g.storyDecisions,{...choices,supper:2});reload();assert.equal(g.storyFinished,true);
    assert.equal(g.filmUnlocked,true);assert.equal(g.missionActive,false);
    g.reset();assert.equal(g.storyFinished,false);g.destroy();
  }
});
