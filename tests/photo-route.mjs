import {finishVehicleTransition} from './helpers/vehicle-transition.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {coastPhotos} from '../storm-watch.js';
import {photoWalkRoute} from '../photo-route.js';
import {createGame} from '../sim.js';
import {buildStateWorld} from '../state-world.js';
const world=buildStateWorld({box(){},tri(){},quad(){},cyl(){},water(){}});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

for(const shot of coastPhotos(world)){
  test('walk from the actual '+shot.place+' road arrival to the '+shot.id+' photo stop',()=>{
    const g=createGame(world);g.start('free');
    try{
      assert.ok(g.travelTo(shot.place));assert.equal(photoWalkRoute(world,shot,g.player,g.vehicle,g.cars),null);
      g.act('interact');finishVehicleTransition(g);assert.equal(g.vehicle,null);
      let next,travelled=0,nearEntrance=false,distAtMidpoint,deviated=false;
      const {ferryRoad,pierHead}=world.oceanHotel;
      for(let i=0;i<60*108;i++){
        if(shot.id==='ferry'&&!deviated&&g.player.x>ferryRoad.x+65){
          // Leave the pier path on the beach and advance along its side before rejoining.
          for(let j=0;j<34;j++)g.update(1/60,{moveY:1,sprint:true,viewAngle:Math.PI});
          for(let j=0;j<68;j++)g.update(1/60,{moveY:1,sprint:true,viewAngle:Math.PI/2});
          next=null;deviated=true;
        }
        if(i%18===0||!next||distance(g.player,next)<.66){
          const route=photoWalkRoute(world,shot,g.player,g.vehicle,g.cars);
          assert.ok(route?.length>=2);
          next=route[1];
          if(distance(g.player,route.at(-1))<.87)break;
        }
        if(shot.id==='ferry'){
          if(Math.abs(g.player.x-ferryRoad.x)<14&&Math.abs(g.player.z-pierHead.z)<2.5)nearEntrance=true;
          if(g.player.x>ferryRoad.x+80&&g.player.x<shot.vantage.x-5){
            assert.ok(next.x>g.player.x,'pier guidance points forward');distAtMidpoint=distance(g.player,shot.vantage);
          }
        }
        if(shot.id==='slip'&&world.keyLento.officeWalk.some(q=>distance(g.player,q)<1.8))nearEntrance=true;
        const {x,z}=g.player;
        g.update(1/60,{moveY:1,sprint:true,viewAngle:Math.atan2(next.x-x,z-next.z)});
        travelled+=Math.hypot(g.player.x-x,g.player.z-z);
      }
      assert.ok(distance(g.player,shot.vantage)<(shot.id==='palm'?4.6:1.6),'final '+JSON.stringify([g.player,shot.vantage,next,travelled]));
      if(shot.id!=='palm')assert.ok(nearEntrance);
      if(shot.id==='ferry')assert.ok(distAtMidpoint>0&&deviated);
    }finally{g.destroy()}
  });
}

test('a taxi pulling alongside the pedestrian cannot trap the ferry-to-marina walk',()=>{
  const g=createGame(world),shots=coastPhotos(world);
  try{
    g.start('free');g.setWeather('storm',true);assert.ok(g.travelTo('oceanhotel'));
    for(let i=0;i<84;i++)g.update(1/60);
    for(const s of shots.slice(1)){
      // This second fast travel, from the ferry to Key Lento on foot, yields a
      // different street population from the independent road-arrival cases above.
      assert.ok(g.travelTo(s.place));if(g.vehicle)g.act('interact');finishVehicleTransition(g);
      let next;
      for(let i=0;i<60*65&&distance(g.player,s.vantage)>s.radius;i++){
        if(i%19===0||!next||distance(g.player,next)<.65)
          next=photoWalkRoute(world,s,g.player,g.vehicle,g.cars)[1];
        g.update(1/60,{moveY:1,sprint:true,viewAngle:Math.atan2(next.x-g.player.x,g.player.z-next.z)});
      }
      assert.ok(distance(g.player,s.vantage)<=s.radius,s.id+' '+JSON.stringify(g.player));
    }
  }finally{g.destroy();}
});
