import assert from 'node:assert/strict';
import test from 'node:test';
import {createGame} from '../sim.js';
import {trafficVisible,trafficView} from '../traffic-stream.js';

test('traffic streaming protects the camera, nearby streets and recently viewed cars',()=>{
  const roads=[-115,-75,0,85,145].map(x=>({x1:x,x2:x,z1:-2200,z2:2200,w:10}));
  const game=createGame({kind:'state',spawn:{x:0,z:0,a:0},places:[],roads,solids:[],blocks:[],
    terrain:()=>'city',ground:()=>'land',bounds:{minX:-2300,maxX:2300,minZ:-2300,maxZ:2300}});
  try{
    game.start('free');
    const frames=[];
    let added=0,removed=0;
    for(let i=0;i<350;i++){
      const a=i<95?0:i<170?Math.PI:Math.PI*.5;
      const cam={x:game.player.x,z:game.player.z,tx:game.player.x+Math.sin(a),tz:game.player.z-Math.cos(a),fov:70};
      const v=trafficView(cam,2.16,game.time);
      if(i%3===0)frames.push(v);
      while(frames.length&&frames[0].time<game.time-3.8)frames.shift();
      game.setTrafficView(cam,2.16);
      const prev=new Map(game.cars.filter(v=>v.ambient).map(v=>[v.id,{x:v.x,z:v.z}]));
      game.update(.14,{throttle:.32});
      const all=new Set(game.cars.map(v=>v.id));
      for(const car of game.cars)if(car.ambient&&!prev.has(car.id)){
        added++; assert(!trafficVisible(v,car),'appeared on camera');
        assert(Math.hypot(car.x-game.player.x,car.z-game.player.z)>72,'appeared next to player');
        assert(!frames.some(f=>trafficVisible(f,car)),'appeared after a glance away');
      }
      for(const [id,p] of prev)if(!all.has(id)){
        removed++;assert(!trafficVisible(v,p),'disappeared on camera');
      }
    }
    assert(added>3,'fresh traffic must still join the road');assert(removed>0,'distant cars can retire');
  }finally{game.destroy()}
});
