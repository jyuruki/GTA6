import assert from 'node:assert/strict';
import test from 'node:test';
import {buildStateWorld} from '../state-world.js';
import {createCollisionWorld} from '../physics.js';

const sink={quad(){},tri(){},box(){},cyl(){},water(){}};
const world=buildStateWorld(sink),physics=createCollisionWorld(world);

test('each roadside trail connects its public road to a solid, marked lookout',()=>{
  assert.equal(world.trails.length,5);
  assert.ok(Math.max(...world.peaks.map(p=>p.y))>780);
  let overWater=0;
  for(const trail of world.trails){
    assert.ok(world.places.some(p=>p.id===trail.id));
    assert.ok(trail.markers.some(p=>p.kind==='trailhead')&&trail.markers.some(p=>p.kind==='lookout'));
    assert.equal(world.surface(trail.road.x,trail.road.z),'paved');
    const approach=Math.hypot(trail.road.x-trail.trailhead.x,trail.road.z-trail.trailhead.z);
    for(let n=0;n<=Math.ceil(approach);n++){
      const f=n/Math.ceil(approach);
      const p={x:trail.road.x+(trail.trailhead.x-trail.road.x)*f,z:trail.road.z+(trail.trailhead.z-trail.road.z)*f};
      assert.ok(!physics.hit(p,.39),trail.id+' road approach');
      assert.equal(world.ground(p.x,p.z),'land');
    }
    for(let i=1;i<trail.points.length;i++){
      const a=trail.points[i-1],b=trail.points[i],gap=b.s-a.s;
      const count=Math.max(1,Math.ceil(gap/2));
      let previous=world.heightAt(a.x,a.z);
      for(let j=1;j<=count;j++){
        const f=j/count,x=a.x+(b.x-a.x)*f,z=a.z+(b.z-a.z)*f;
        const y=world.heightAt(x,z);
        assert.ok(Math.abs(y-previous)/(gap/count)<.315,trail.id+' walking grade');
        assert.equal(world.trailAt(x,z)?.id,trail.id);
        assert.equal(world.ground(x,z),'land');
        assert.ok(!physics.hit({x,z},.4),trail.id+' centerline');
        if(trail.biome==='wetland'&&world.terrain(x,z)==='water'){
          assert.ok(y>1);overWater+=gap/count;
        }
        previous=y;
      }
      const magnitude=Math.hypot(b.ox,b.oz);
      for(const side of [-.60,.60]){
        const p={x:b.x+side*b.ox/magnitude,z:b.z+side*b.oz/magnitude};
        assert.equal(world.ground(p.x,p.z),'land');
        assert.ok(!physics.hit(p,.36),trail.id+' tread width');
      }
    }
  }
  assert.ok(overWater>290,'slough boardwalk physically spans an open channel');
});

test('dry, flooded and high-elevation scenery share visible near/far tiles with solid trees and boulders',()=>{
  const kinds=new Set();
  for(const trail of world.trails){
    const point=trail.points[Math.floor(trail.points.length*.36)];
    const s=world.sceneryTileSize,i=Math.floor(point.x/s),j=Math.floor(point.z/s);
    let near=0,far=0;
    function faces(lod){
      let count=0;
      world.drawSceneryTile({...sink,tri(){count++},quad(){count+=2},box(){count+=12},cyl(){count+=20}},i,j,lod);
      return count;
    }
    near=faces(0);far=faces(1);
    assert.ok(near>far&&far>150,trail.id+' distinct levels of detail');
    assert.ok(near<24000&&far<6500,trail.id+' tile geometry budget');
    world.visitScenerySolids(i*s,j*s,(i+1)*s,(j+1)*s,o=>{kinds.add(o.kind);});
  }
  for(const kind of ['pine','cypress','mangrove','hardwood','sabal','rock'])assert.ok(kinds.has(kind),kind);
});
