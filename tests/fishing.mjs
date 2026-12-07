import {finishVehicleTransition} from './helpers/vehicle-transition.js';
import assert from 'node:assert/strict';
import {buildWorld} from '../world.js';
import {createGame} from '../sim.js';
const w=buildWorld({box(){},tri(){},cyl(){}});
const store=new Map();
globalThis.localStorage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
let s=createGame(w);s.start('free');assert(s.cars.some(v=>v.style==='seaplane'&&w.ground(v.x,v.z)==='water'));s.act('goneFishing');assert.equal(s.fishingActive,false,'The campaign pier requires physical arrival');
s.vehicle.speed=0;s.act('interact');finishVehicleTransition(s);Object.assign(s.player,s.fishingPier);s.act('goneFishing');s.act('skip');
let maxY=0,groundDrops=0,airDrops=0;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
for(let phase=0;phase<8;phase++){
 let frames=0;
 for(;frames<75*60&&s.fishingActive&&s.fishingProgress===phase;frames++){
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
 if(frames>=75*60)throw Error('Stuck phase '+phase+' pos/target '+JSON.stringify([s.player,s.target,s.vehicle?.y,s.actionLabel]));
 console.log('Stage',phase+1,'completed in',(frames/60).toFixed(1),'seconds');
 if(s.status==='scene')s.act('skip');
 if(s.fishingActive){const targetPhase=s.fishingProgress;s.save();s.destroy();s=createGame(w);s.resume();assert.equal(s.fishingProgress,targetPhase);}
}
assert(s.fishingDone);assert(!s.fishingActive);assert(s.safehouse);assert(airDrops>0&&groundDrops>0&&maxY>8);
s.save();s.destroy();s=createGame(w);s.resume();assert(s.fishingDone);
console.log('All eight stages passed with simulated controls and checkpoint reloads. Maximum altitude',maxY.toFixed(1),'m. Falling and floating cargo verified.');
s.act('anchor');s.act('interact');assert(!s.vehicle);
for(let i=0;i<60*28&&s.actionLabel!=='Rest at home';i++){
 const dest=s.safehouse,p=s.player,a=Math.atan2(dest.x-p.x,p.z-dest.z);
 s.update(1/60,{moveY:1,viewAngle:a,sprint:true});
}
assert.equal(s.actionLabel,'Rest at home');s.health=33;s.act('interact');assert.equal(s.health,100);assert.equal(s.day,.30);console.log('Safely disembarked at the marina and restored health/saved at the unlocked safehouse.');
