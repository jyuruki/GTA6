import {finishVehicleTransition} from './helpers/vehicle-transition.js';
import assert from 'node:assert/strict';
import {legacyPlacement,storyRoomMarks} from '../legacy-sites.js';
import {buildWorld} from '../world.js';
import {createGame} from '../sim.js';
const world=buildWorld({box(){},tri(){},cyl(){}});
const store=new Map();globalThis.localStorage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
let events=[];let s=createGame(world,{event:e=>events.push(e)});
const tick=(ms=16,ctrl={})=>s.update(ms/1000,ctrl);
const skip=()=>{if(s.status==='scene')s.act('skip');};
function driveTo(p){s.vehicle.x=p.x;s.vehicle.z=p.z;s.vehicle.speed=0;s.player.x=p.x;s.player.z=p.z;tick();}
function footTo(p){s.player.x=p.x;s.player.z=p.z;tick();}
const go=()=>{
  skip();const st=s.objective;
  if(st.includes('Get out, walk to the marked van')||s.target?.livery==='sunrise'){
    if(s.vehicle){s.vehicle.speed=0;s.act('interact');finishVehicleTransition(s);}
    footTo(s.target);s.act('interact');finishVehicleTransition(s);
  }else if(s.missionActive&&(/on foot|[Gg]et out|[Ww]alk into|Pick up the captain/.test(st))){
    if(s.vehicle){driveTo(s.target);s.vehicle.speed=0;s.act('interact');finishVehicleTransition(s);}
    if(s.vehicle)throw Error('Failed to exit '+st);
    if(s.storyRoom){
      const kind=s.storyRoom,site=legacyPlacement(world,kind),mark={...storyRoomMarks[kind],a:0};
      s.syncInterior(site.toWorld(mark),{...mark,id:kind,section:'entry',legacy:true});s.act('interact');s.leaveInterior(site.exteriorDoor);
    }else{footTo(s.target);s.act('interact');finishVehicleTransition(s)}
  }else if(!s.vehicle){const options=s.cars.filter(c=>c.driver===null&&!c.waitingDriver&&!c.inactiveLead&&!c.officerOnFoot);const c=options.reduce((a,b)=>Math.hypot(a.x-s.player.x,a.z-s.player.z)<Math.hypot(b.x-s.player.x,b.z-s.player.z)?a:b);footTo(c);s.act('interact');finishVehicleTransition(s);}
  else driveTo(s.target);
};
assert.equal(s.status,'ready');s.start('story');assert.equal(s.missionTitle,'Spare Keys');skip();
for(let i=0;i<60;i++)tick(16,{throttle:1});
assert(s.vehicle.speed>4);
const orig=s.vehicle.color;assert(s.serviceVehicle('#443322'));assert.equal(s.vehicle.color,'#443322');
s.act('pause');assert.equal(s.status,'pause');s.resume();assert.equal(s.status,'play');
const pre=s.cash,title=s.missionTitle;s.act('roam');assert.equal(s.missionActive,false);s.act('mission');assert.equal(s.missionTitle,title);
for(let job=0;job<6;job++){
  skip();
  if(!s.missionActive){
    assert.ok(s.storyContact);
    if(s.vehicle){s.vehicle.speed=0;s.act('interact');finishVehicleTransition(s);}
    footTo(s.storyContact);s.act('interact');
    assert(s.missionActive,'physical mission offer '+job);
  }
  let loops=0,prev;
  while(s.missionActive&&loops++<25){skip();const key=s.missionTitle+' '+s.progress+' '+s.vehicleLabel;
    if(prev===key)throw Error('Stuck at '+key+' '+s.objective+' '+s.actionLabel);
    prev=key;go();if(loops===2){
      const stg=s.stageIndex,pl=s.protagonist;s.save();s.destroy();s=createGame(world,{event:e=>events.push(e)});s.resume();
      assert.equal(s.stageIndex,stg);assert.equal(s.protagonist,pl);
    }
  }if(loops>=25)throw Error('Stuck at '+s.objective);skip();
  console.log('Completed',job+1,'cash',s.cash);
}
assert.equal(s.completed,6);assert(s.cash>pre);
s.act('job');assert.equal(s.sideActive,true);for(let i=0;i<4&&s.sideActive;i++)go();
assert.equal(s.sideActive,false);assert.equal(s.sideCount,1);
s.save();s.destroy();s=createGame(world);assert(s.canContinue);s.resume();assert.equal(s.completed,6);assert.equal(s.sideCount,1);
s.reset();assert.equal(s.canContinue,false);s.start('free');assert.equal(s.missionActive,false);s.act('switch');assert.equal(s.protagonist,'Jason');
console.log('First launch, driving, respray, pause, six episodes with stage restores, paid cab job, and reset passed.',world.roads.length,world.blocks.length,'Cars',s.cars.length,'Citizens',s.people.length,'Films',s.items.length);
