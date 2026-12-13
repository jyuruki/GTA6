import test from 'node:test';
import assert from 'node:assert/strict';
import {buildStateWorld} from '../state-world.js';
import {createGame} from '../sim.js';
import {createCollisionWorld} from '../physics.js';
import {legacyPlacement,storyRoomMarks} from '../legacy-sites.js';
import {progressSaveKey} from '../save-slots.js';
import {finishVehicleTransition} from './helpers/vehicle-transition.js';

const geometry={box(){},tri(){},quad(){},cyl(){},water(){}};
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

test('one Leonida campaign opens inside its surveyed venues, unlocks free play, and reaches the radio chapter on the same save',t=>{
  const world=buildStateWorld(geometry),spatial=createCollisionWorld(world);
  const old=globalThis.localStorage,store=new Map();
  globalThis.localStorage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
  t.after(()=>{globalThis.localStorage=old});
  let game=createGame(world);
  const reload=()=>{game.destroy();game=createGame(world);game.start()};
  const skip=()=>{assert.equal(game.status,'scene');game.act('skip')};
  const walk=p=>{Object.assign(game.player,{x:p.x,z:p.z,speed:0});game.update(.016)};
  const drive=p=>{
    assert.ok(game.vehicle);
    const pos=game.snapToRoad(p),a=p.a??game.vehicle.a;
    Object.assign(game.vehicle,{...pos,a,speed:0,lateral:0});walk(pos);
  };
  function out(){
    if(!game.vehicle)return;
    game.vehicle.speed=0;game.act('interact');finishVehicleTransition(game);assert.equal(game.vehicle,null);
  }
  function board(car){
    walk(car);game.act('interact');finishVehicleTransition(game);assert.equal(game.vehicle,car,'board the parked car');
  }
  // The campaign's actual driveway and porch must connect on foot; the two
  // interactions are accepted only after entering the correct physical room.
  function indoor(kind,beat){
    const site=legacyPlacement(world,kind),door=site.threshold,car=game.vehicle;
    drive(game.target);
    assert.equal(game.storyRoom,kind);
    out();assert.ok(gap(game.player,door)<65,'GPS parks near '+kind);
    walk(door);game.act('interact');assert.equal(game.status,'play');
    const mark={...storyRoomMarks[kind],a:.21},pose=site.toWorld(mark);
    game.syncInterior(pose,{id:kind,section:'entry',legacy:true,...mark});
    game.act('interact');assert.equal(game.scene.beat,beat);assert.equal(game.interior.id,kind);
    const earned=game.cash;reload();assert.equal(game.interior.id,kind);assert.equal(game.cash,earned);
    assert.ok(gap(game.player,pose)<.02);skip();
    if(kind==='apartment'){assert.equal(game.missionTitle,'Night Freight');skip()}
    assert.ok(gap(game.player,pose)<.02);
    game.leaveInterior(site.exteriorDoor);
    const parked=game.cars.find(c=>c.style===car.style&&gap(c,car)<3&&!c.driver);
    assert.ok(parked,'the car is outside '+kind);board(parked);
  }
  game.start();assert.equal(game.scene.title,'Spare Keys');
  assert.equal(game.availableEpisodes.length,22);assert.equal(game.fieldJobs.offers.length,3);
  assert.equal(game.items.filter(p=>p.type==='film').length,8);
  assert.ok(game.serviceVehicle('#833445'));skip();
  indoor('club','meeting');indoor('apartment','outro');
  assert.equal(game.cash,480);assert.equal(game.vehicle.color,'#833445');
  drive(game.target);skip();drive(game.target);assert.equal(game.stageIndex,2);
  const van=game.target;assert.ok(gap(van,world.transferBay)<1,'Rafe stages his van in the loading bay');
  out();board(van);assert.equal(game.stageIndex,3);drive(game.target);skip();
  assert.equal(game.completed,2);assert.equal(game.missionActive,false);assert.equal(game.cash,1180);
  reload();assert.equal(game.vehicle.style,'van');assert.equal(game.cash,1180);
  assert.equal(game.nextMission,'Dead Air');assert.equal(game.missionActive,false);
  const hold=()=>{game.act('mission');assert.equal(game.missionActive,false)};
  for(const title of ['Dead Air','High Water','Sugar Glass','Last Light']){
    const contact=game.storyContact;assert.ok(contact,title+' requires a reachable contact at '+game.objective);assert.equal(contact.title,title);
    if(game.vehicle){hold();drive(contact.road);hold();out()}
    walk(contact);assert.equal(game.missionActive,false);assert.equal(game.canMeetStory,true);
    game.act('interact');skip();
    while(game.missionActive){
      const stage=game.stageIndex,ep=game.missionIndex;
      if(game.status==='scene')skip();
      const foot=title==='Dead Air'&&stage<2||title==='High Water'&&stage===3||title==='Last Light'&&(stage===0||stage===3);
      if(title==='Sugar Glass'&&stage===0){
        const loaded=game.target;
        assert.equal(loaded.livery,'sunrise');
        assert.ok(spatial.canPlace(loaded,game.cars,'land'));
        assert.equal(game.sunriseWindow,null);
        board(loaded);assert.equal(game.cargo,100);
        reload();assert.equal(game.vehicle.livery,'sunrise');
        out();assert.equal(game.target.livery,'sunrise');assert.match(game.objective,/Return to/);
        board(game.target);
      }else if(foot){
        if(game.vehicle){drive(game.target.road||game.target);out()}
        if(game.storyTrail){assert.equal(game.target,game.storyTrail.lookout);assert.ok(game.storyTrail.length>100)}
        assert.ok(!spatial.hit(game.target,.29),'reachable '+title+' objective '+stage);
        walk(game.target);game.act('interact');
      }else{
        if(!game.vehicle){
          const options=game.cars.filter(c=>!c.driver&&!c.inactiveLead&&!c.waitingDriver&&c.style!=='boat'&&c.style!=='seaplane'&&!c.officerOnFoot).sort((a,b)=>gap(a,game.player)-gap(b,game.player));
          board(options[0]);
        }
        drive(game.target);
      }
      assert.ok(game.stageIndex!==stage||game.missionIndex!==ep,title+' advanced at stage '+stage);
    }
    if(title==='Sugar Glass'){
      assert.equal(game.vehicle.livery,'glazier');
      assert.ok(gap(game.sunriseWindow.road,game.vehicle)<3);
      reload();assert.equal(game.vehicle.livery,'glazier');
      assert.ok(gap(game.sunriseWindow.road,game.vehicle)<3);
    }
    skip();assert.equal(game.missionActive,false);
  }
  assert.equal(game.completed,6);assert.equal(game.nextMission,'The Last Broadcast');
  assert.equal(game.cash,4750);assert.ok(world.fieldSites.length===9&&world.keyLento&&world.oceanHotel);
  game.act('job');assert.equal(game.missionTitle,'Coast Cab');
  reload();assert.equal(game.missionTitle,'Coast Cab');assert.ok(store.has(progressSaveKey));game.destroy();
});
