import {progressSaveKey} from '../save-slots.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {buildStateWorld} from '../state-world.js';
import {buildWorld} from '../world.js';
import {createGame} from '../sim.js';
import {createCollisionWorld} from '../physics.js';
import {isExposureSet,exposureMesh} from '../exposure-scenery.js';
import {locateStoryContact} from '../story-contacts.js';
import {campaignForWorld,storyStep} from '../campaign-stories.js';
import {finishVehicleTransition} from './helpers/vehicle-transition.js';

const mesh={box(){},tri(){},quad(){},cyl(){},water(){}};
function walk(g,p){Object.assign(g.player,{x:p.x,z:p.z,speed:0});g.update(.016)}
function drive(g,p){Object.assign(g.vehicle,{x:p.x,z:p.z,speed:0,lateral:0});walk(g,p)}
function out(g){if(g.vehicle){g.vehicle.speed=0;g.act('interact');finishVehicleTransition(g);assert.equal(g.vehicle,null)}}
function board(g,p){walk(g,p);g.act('interact');finishVehicleTransition(g);assert.ok(g.vehicle,'vehicle boarded at '+JSON.stringify([p.x,p.z]))}
function lengths(route){return route.reduce((n,p,i)=>n+(i?Math.hypot(p.x-route[i-1].x,p.z-route[i-1].z):0),0)}
for(const regional of [false,true])test((regional?'state':'city')+' plays every chapter route, cue and consequence from a completed radio chapter',t=>{
  const w=(regional?buildStateWorld:buildWorld)(mesh),places=new Map(w.places.map(p=>[p.id,p]));
  const spatial=createCollisionWorld(w),key=progressSaveKey;
  const prev=globalThis.localStorage,store=new Map();
  globalThis.localStorage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
  t.after(()=>{if(prev)globalThis.localStorage=prev;else delete globalThis.localStorage});
  const base=9,all=campaignForWorld(regional,places);
  for(const alternate of [false,true]){
    const choices={edition:alternate?'farm':'pier',galaCrew:alternate?'juniors':'dock',collection:alternate?'pier':'ridge'};
    store.set(key,JSON.stringify({v:3,...w.spawn,crew:'Lucia',style:'sport',health:100,cash:100,story:base,firstEdition:choices.edition}));
    let g=createGame(w);g.resume();
    function reload(){g.save();g.destroy();g=createGame(w);g.resume()}
    for(const ep of all.slice(base,base+6)){
      const contact=g.storyContact;assert.equal(contact.title,ep.title);out(g);walk(g,contact);
      assert.equal(g.missionActive,false);assert.equal(g.canMeetStory,true);g.act('interact');assert.equal(g.scene.title,ep.title);
      g.act('next');reload();assert.equal(g.scene.index,2);g.act('skip');
      let routeMeters=0,previous={...contact.road};
      for(let i=0;i<ep.steps.length;i++){
        const st=storyStep(ep,i,regional,choices.edition,choices);
        const site=places.get(st.mode==='crewChoice'&&alternate?st.alternateId:st.id);
        const approach=locateStoryContact(w,spatial,site,{name:site.name});
        assert.ok(approach,site.name+' has an accessible curb');
        const path=g.roadRoute(previous,approach.road,true);assert.ok(path.length>1,ep.title+' has a connected road route to '+site.name);
        routeMeters+=lengths(path);previous=approach.road;
        assert.equal(g.stageIndex,i,ep.title+' '+i);assert.equal(g.status,'play');
        if(st.mode==='van'){
          out(g);board(g,g.target);assert.equal(g.vehicle.style,'van');
        }else if(st.missionVan){
          if(!g.vehicle){
            assert.equal(g.target.style,'van');const truck=g.target;
            reload();assert.equal(g.target.color,truck.color);board(g,g.target);
            assert.equal(g.stageIndex,i,'boarding the truck does not complete the delivery');
          }
          assert.equal(g.vehicle.storyTruck,ep.key);assert.ok(g.target!==g.vehicle);
          if(st.timed){
            const remaining=g.remainingTime;
            assert.ok(remaining>40+lengths(g.roadRoute(g.vehicle,g.target,true))/9,'timer accounts for delivery even when checkpoint begins on foot');
            const save=JSON.parse(store.get(key));g.destroy();store.set(key,JSON.stringify({...save,timer:4}));g=createGame(w);g.resume();
            for(let j=0;j<45;j++)g.update(.1);
            assert.equal(g.status,'failed');g.act('retry');assert.equal(g.stageIndex,i);
            if(!g.vehicle)board(g,g.target);
            assert.ok(g.remainingTime>35);
          }
          drive(g,g.target);
        }else{
          const goal=st.mode==='crewChoice'&&alternate?g.storyAlternates[0]:g.target;
          assert.ok(goal);assert.ok(Math.hypot(goal.x-site.x,goal.z-site.z)<100,ep.title+' branch destination');
          if(g.vehicle){drive(g,goal.road||g.snapToRoad(goal));out(g)}
          walk(g,goal);
          assert.equal(g.actionLabel,st.mode==='crewChoice'&&alternate?st.alternateLabel:st.label);
          g.act('interact');
          if(st.mode==='cue'){
            const scenery=g.items.find(isExposureSet);assert.ok(scenery,site.name+' has a visible set');
            assert.equal(scenery.type,ep.key==='floatingpalace'?'palace-windows':'gala-screen');
            assert.ok(exposureMesh(scenery.type,scenery.frame).length>50);
            assert.ok(Math.hypot(scenery.x-goal.x,scenery.z-goal.z)>2.8);
            assert.equal(g.storyCue.index,1);g.act('interact');assert.match(g.toast,/Hold for/);
            // Normal interaction checks time the tap against the visible card; idle updates alone never accept it.
            while(g.storyCue){
              const q=g.storyCue;
              if(q.wanted===q.card){g.act('interact');if(q.index===1){reload();assert.equal(g.storyCue.index,2)}}
              else g.update(.16);
            }
          }
        }
        if(g.scene?.beat==='meeting'){const line=g.scene.text;reload();assert.equal(g.scene.text,line);g.act('skip')}
        if(st.mode==='crewChoice'){
          assert.equal(g.storyAlternates.length,0);g.act('roam');assert.equal(g.missionActive,false);reload();
          walk(g,g.storyContact);g.act('interact');assert.equal(g.stageIndex,i+1);assert.equal(g.missionActive,true);
        }
      }
      assert.equal(g.scene.beat,'outro');
      if(ep.key==='floatingpalace'){assert.equal(g.items.find(isExposureSet).frame,4)}
      if(ep.alternateEnding){const result=alternate?ep.alternateEnding.outcome:ep.outcome;assert.equal(g.lastStoryResult.outcome,result)}
      const paid=g.cash;reload();assert.equal(g.scene.beat,'outro');g.act('skip');assert.equal(g.missionActive,false);assert.equal(g.cash,paid);
      if(ep.key==='floatingpalace'){assert.equal(g.items.find(isExposureSet).frame,4,'finished exhibit stays open in free play')}
      t.diagnostic(ep.title+' ('+(alternate?'B':'A')+'), '+(routeMeters/1000).toFixed(1)+' km on connected roads');
    }
    assert.equal(g.storyContact.title,'Paper Transfer');assert.equal(g.completed,base+6);g.reset();assert.equal(store.get(key),undefined);g.destroy();
  }
});
