import assert from 'node:assert/strict';
import test from 'node:test';
import {buildStateWorld} from '../state-world.js';
import {createCollisionWorld} from '../physics.js';
import {createGame} from '../sim.js';
import {laneCenter} from '../road-network.js';

const world=buildStateWorld({tri(){},quad(){},box(){},cyl(){},water(){}});
const regional=world.roads.filter(road=>road.regionalId);
const place=id=>world.places.find(p=>p.id===id);
const distance=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);

test('county corridors have clear driving lanes, dry banks and working marsh bridges',()=>{
  const physics=createCollisionWorld(world),bridges=new Set();
  let km=0;
  for(const r of regional){
    const length=r.lengthMetres,dx=(r.x2-r.x1)/length,dz=(r.z2-r.z1)/length;
    assert.ok(r.streetName.length);
    const samples=Math.ceil(length/17);
    for(let i=0;i<=samples;i++){
      const t=i/samples,x=r.x1+dx*t*length,z=r.z1+dz*t*length;
      if(world.terrain(x,z)==='water'){
        bridges.add(r.regionalId);
        assert.ok(r.deck&&world.heightAt(x,z)>1,r.streetName+' water crossing');
      }
      for(let lane=0;lane<r.lanes;lane++)for(const side of [-1,1]){
        const offset=side*laneCenter(r,lane),car={x:x-dz*offset,z:z+dx*offset,a:Math.atan2(dx,-dz),style:'sport'};
        assert.equal(world.surface(car.x,car.z),'paved',r.streetName+' lane pavement');
        assert.ok(physics.canPlace(car,[],'land'),r.streetName+' car clearance');
      }
    }
    km+=length/1000;
  }
  assert.deepEqual(bridges,new Set(['sectionline','canefreight']));
  assert.ok(km>40);
});

test('the new circuit attaches to the old state at three separate surface junctions',()=>{
  const game=createGame(world);
  try{
    const branches=['palmettopike','graysonfarm','basinroad'];
    for(const id of branches){
      const onTrunk=regional.filter(r=>r.regionalId===id);
      const ends=new Set(onTrunk.flatMap(r=>[r.x1+','+r.z1,r.x2+','+r.z2]));
      const joined=world.roads.filter(r=>!r.regionalId&&!r.streetName&&
        (ends.has(r.x1+','+r.z1)||ends.has(r.x2+','+r.z2)));
      assert.ok(joined.length>=2,id+' old state intersection');
    }
    const trips=[['milezero','cypressreserve',27000],['marina','packinghouse',17000],
      ['grayson','juniperpier',3000],['bonanza','eastbasin',2500]];
    for(const [from,to,min] of trips){
      const path=game.roadRoute(place(from),place(to),true);
      const length=path.slice(1).reduce((sum,p,i)=>sum+distance(p,path[i]),0);
      assert.ok(length>min,from+' to '+to+' routed distance');
      assert.ok(distance(path.at(-1),place(to))<1,to+' endpoint');
    }
  }finally{game.destroy()}
});

test('country drives reach developed destinations, walkable fishing piers and the working farm belt',()=>{
  const physics=createCollisionWorld(world);
  for(const id of ['eastbasin','juniperpier']){
    const dock=world.docks.find(p=>p.id===id);
    assert.ok(dock&&distance(dock,place(id))<95,id+' shore access');
    const start=place(id),steps=Math.ceil(distance(dock,start));
    for(let i=0;i<=steps;i++){
      const t=i/steps,p={x:start.x+(dock.x-start.x)*t,z:start.z+(dock.z-start.z)*t};
      assert.ok(!physics.hit(p,.4),id+' pedestrian approach');
      assert.equal(world.ground(p.x,p.z),'land');
    }
    const x=dock.x+dock.fx*(dock.len-2),z=dock.z+dock.fz*(dock.len-2);
    assert.equal(world.terrain(x,z),'water');
    assert.equal(world.ground(x,z),'land');
    assert.ok(world.heightAt(x,z)>=dock.y-.001);
  }
  for(const [id,type] of [['packinghouse','packing'],['cypressreserve','lookout']]){
    assert.ok(world.landmarks.some(p=>p.id===id&&p.type===type));
  }
  const farm=place('canalmarket'),stop=world.roadside.destinations.find(p=>p.id==='canalmarket');
  assert.equal(stop.setting,'market');
  assert.ok(['grass','farmland'].includes(world.terrain(farm.x,farm.z-100)));
  assert.equal(world.terrain(farm.x,farm.z+78),'water','borrow canal south of Canal Grade');
  assert.ok(world.blocks.some(b=>distance(b,place('canescales'))<15&&b.w===4.2),'scale office at the pull-off');
});
