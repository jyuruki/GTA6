import {finishVehicleTransition} from './helpers/vehicle-transition.js';
import assert from 'node:assert/strict';
import {buildStateWorld} from '../state-world.js';
import {createGame} from '../sim.js';
const w=buildStateWorld({box(){},tri(){},quad(){},water(){},cyl(){}});
const store=new Map();
globalThis.localStorage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
let s=createGame(w);s.start('free');s.act('goneFishing');assert.equal(s.fishingActive,false);
assert(s.travelTo('keyquay'));s.act('interact');finishVehicleTransition(s);assert(!s.vehicle);
const quay=w.docks.find(d=>d.id==='keyquay');
const local=(u,v)=>({x:quay.x+quay.rx*u+quay.fx*v,z:quay.z+quay.rz*u+quay.fz*v});
function walk(dest){
 for(let i=0;i<45*30&&Math.hypot(s.player.x-dest.x,s.player.z-dest.z)>1;i++){
  const a=Math.atan2(dest.x-s.player.x,s.player.z-dest.z);s.update(1/30,{viewAngle:a,moveY:1,sprint:true});
 }
 assert.ok(Math.hypot(s.player.x-dest.x,s.player.z-dest.z)<1.5,'foot approach to '+JSON.stringify(dest));
}
walk(local(2,-46));walk(w.keyLento.office);
assert(s.canStartFishing);s.act('goneFishing');s.act('skip');assert(s.fishingActive);
s.act('keyLento');assert(!s.marinaActive);
let maxY=0,groundDrops=0,airDrops=0;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
for(let phase=0;phase<8;phase++){
 let frames=0;
 for(;frames<120*60&&s.fishingActive&&s.fishingProgress===phase;frames++){
  if(s.status==='scene'){s.act('skip');continue;}
  if(s.status!=='play')throw Error('Failed play status '+s.status+' '+s.toast);
  const p=s.player,t=s.target,v=s.vehicle,a=Math.atan2(t.x-p.x,p.z-t.z),d=distance(p,t);
  const delta=wrap(a-p.a),steer=Math.max(-1,Math.min(1,delta*2.7));
  let speed=(phase===6?25:phase===7?(d<23?Math.min(8, d*.29):28):Math.min(14,Math.max(3,(d-2)*.6)));
  if(phase!==6&&phase!==7)speed*=1-Math.min(.6,Math.abs(delta)*.3);
  if(phase===6&&Math.abs(delta)>1.3)speed=12.5;
  const ctrl=v?{steer,throttle:v.speed<speed-.45?1:0,brake:v.speed>speed+.45?1:0}:{moveY:1,moveX:0,viewAngle:a};
  s.update(1/60,ctrl);
  const pack=s.items.find(i=>i.type==='package');if(pack?.y>0)airDrops++;if(pack?.y===0)groundDrops++;
  if(phase===3&&s.actionLabel==='Go ashore')s.act('interact');
  if(phase===4&&s.actionLabel==='Free Donnie')s.act('interact');
  if(phase===5&&s.actionLabel==='Board plane')s.act('interact');
  if(phase===7&&d<13&&v?.y<.95)s.act('anchor');
  maxY=Math.max(maxY,s.vehicle?.y||0);
 }
 if(frames>=120*60)throw Error('Stuck phase '+phase+' pos/target '+JSON.stringify([s.player,s.target,s.vehicle?.y,s.actionLabel]));
 console.log('Stage',phase+1,'completed in',(frames/60).toFixed(1),'seconds');
 if(s.status==='scene')s.act('skip');
 if(s.fishingActive){const targetPhase=s.fishingProgress;s.save();s.destroy();s=createGame(w);s.resume();assert.equal(s.fishingProgress,targetPhase);}
}
assert(s.fishingDone);assert(!s.fishingActive);assert(s.safehouse);assert(airDrops>0&&groundDrops>0&&maxY>8);
s.save();s.destroy();s=createGame(w);s.resume();assert(s.fishingDone);
console.log('All eight stages passed with simulated controls and checkpoint reloads. Maximum altitude',maxY.toFixed(1),'m. Falling and floating cargo verified.');
s.act('anchor');s.act('interact');assert(!s.vehicle);
walk(w.keyLento.planeBoarding);walk(local(-16.4,20.8));walk(local(.5,20.8));walk(w.keyLento.boardwalk);
walk(local(-16.7,-5));walk(local(-17.4,-22.4));walk(s.safehouse);
assert.equal(s.actionLabel,'Rest at home');s.health=33;s.act('interact');assert.equal(s.health,100);
assert.equal(s.day,.30);s.destroy();
