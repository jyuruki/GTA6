import assert from 'node:assert/strict';
import test from 'node:test';
import {buildStateWorld} from '../state-world.js';
import {createCollisionWorld} from '../physics.js';
import {createGame} from '../sim.js';
import {laneCenter} from '../road-network.js';

const world=buildStateWorld({tri(){},quad(){},box(){},cyl(){},water(){}});
const near=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function beyond(a,b,meters){
  const t=meters/near(a,b);
  return {x:b.x+t*(b.x-a.x),z:b.z+t*(b.z-a.z)};
}
test('multilane corridors have full lane widths between the median and the shoulder',()=>{
  let fourLanes=0,sixLanes=0;
  for(const r of world.roads){
    if(r.lanes<2)continue;
    const inside=laneCenter(r),outside=laneCenter(r,r.lanes-1);
    assert.ok(inside>r.medianWidth/2);
    assert.ok(outside>inside && outside+r.laneWidth/2<=r.w/2-r.shoulder+.001);
    assert.ok(r.laneWidth>=3.3);
    if(r.lanes===2)fourLanes+=r.lengthMetres;
    if(r.lanes===3)sixLanes+=r.lengthMetres;
  }
  assert.ok(fourLanes>90000 && sixLanes>10000);
});
test('each signed exit has a connected outbound and inbound route and clear physical ramps',()=>{
  const game=createGame(world),collision=createCollisionWorld(world);
  try{
    assert.equal(world.interchanges.length,8);
    for(const j of world.interchanges){
      const roadEnd=beyond(j,j.throat,12),highwayEnd=beyond(j,j.merge,12);
      const trips=[
        ['exit',game.roadRoute(j.guide,roadEnd,true),j.takeoff,j.throat],
        ['entrance',game.roadRoute(roadEnd,highwayEnd,true),j.throat,j.merge]
      ];
      for(const [direction,path,first,last] of trips){
        const ramps=world.roads.filter(r=>r.exitNumber===j.number&&r.direction===direction);
        assert.ok(ramps.length>3,j.name);
        const firstAt=path.findIndex(p=>near(p,first)<.2);
        const lastAt=path.findIndex(p=>near(p,last)<.2);
        assert.ok(firstAt>=0 && lastAt>firstAt,j.name+' '+direction);
        for(const r of ramps){
          assert.ok(r.oneWay && r.roadClass==='ramp');
          const a=Math.atan2(r.x2-r.x1,r.z1-r.z2);
          for(let i=0;i<=8;i++){
            const t=i/8,x=r.x1+(r.x2-r.x1)*t,z=r.z1+(r.z2-r.z1)*t;
            assert.ok(collision.canPlace({x,z,a,style:'sport'},[],'land'),j.name+' '+direction+' at '+x+','+z);
          }
        }
      }
    }
  }finally{game.destroy()}
});
