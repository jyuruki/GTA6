import assert from 'node:assert/strict';
import test from 'node:test';
import {buildStateWorld} from '../state-world.js';
import {createCollisionWorld} from '../physics.js';

const sink={quad(){},tri(){},box(){},cyl(){},water(){}};
const world=buildStateWorld(sink),physics=createCollisionWorld(world);

test('each roadside trail connects its public road to a solid, marked lookout',()=>{
  assert.equal(world.trails.length,6);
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

test('near and distant Blender walkways have one cedar surface, seated on the collision grade',async()=>{
  const {boardwalk,platform}=await import('../rim-art.js');
  const {timberFrame,timberAxes}=await import('../canvas-cedar.js');
  const wet=world.trails.find(t=>t.biome==='wetland');
  const views={cam:{x:21,y:2,z:184},lens:421,forward:[0,0,1],up:[0,1,0],right:[1,0,0]};
  let triangles=0,probes=0;
  function top(draw,lod){
    const seen=[];
    function face(a,b,c,color,mat,n,field,contact,bones,ink){
      if(mat!==199)return;
      const points=[a,b,c];
      assert.equal(ink.length,3);
      const frame=timberFrame(points,ink);
      assert(frame);
      const axis=timberAxes(views,frame,()=>1);
      for(const [i,[x,y,z]] of points.entries()){
        const u=axis.x+(x-21)*axis.e+(y-2)*axis.c+(z-184)*axis.a;
        const v=axis.z+(x-21)*axis.f+(y-2)*axis.d+(z-184)*axis.b;
        assert(Math.abs(u-ink[i][0])<1e-8);
        assert(Math.abs(v-ink[i][1]*2)<1e-8);
        assert(ink[i].every(q=>q>=0&&q<=1));
        // Verify the same three coordinates after 8-bit storage.
        assert.equal(Math.round(Math.round(255*u)*2/255),Math.round(2*u));
        assert.equal(Math.round(Math.round(255*v/2)*48/255),Math.round(24*v));
      }
      if(!lod)for(let i=0;i<=8;i++)for(let j=0;j<=8-i;j++){
        const [x,y,z]=a.map((q,k)=>(q*(8-i-j)+b[k]*i+c[k]*j)/8);
        assert(Math.abs(y-world.heightAt(x,z))<.004,'support at '+[x,z]);
        probes++;
      }
      seen.push({points,ink});
    }
    draw({...sink,tri:face},lod);
    assert.equal(seen.length,4);
    if(!lod)triangles+=seen.length;
    return seen;
  }
  function verify(draw){
    const near=top(draw,0);
    assert.deepEqual(top(draw,1),near);
    return near;
  }
  const p=wet.points;
  let previous;
  for(let i=1;i<p.length;i++){
    const panels=verify((g,lod)=>boardwalk(g,{a:p[i-1],b:p[i],index:i},lod));
    const start=[panels[0].points[0],panels[0].points[1],panels[2].points[1]];
    if(previous)assert.deepEqual(start,previous);
    previous=[panels[1].points[2],panels[1].points[1],panels[3].points[1]];
  }
  for(const trail of world.trails){
    const {x,y,z,ox,oz}=trail.lookout,r=Math.hypot(ox,oz);
    const deck={trail,y,endAt:(u,v)=>[x+(u*ox+v*oz)/r,z+(u*oz-v*ox)/r]};
    verify((g,lod)=>platform(g,deck,lod,world.landHeightAt));
    if(trail===wet)for(const [i,u] of [-1.6,0,1.6].entries()){
      const [x1,z1]=deck.endAt(u,0);
      assert(Math.hypot(previous[i][0]-x1,previous[i][2]-z1)<1e-8);
    }
  }
  assert.equal(triangles,796);
  assert.equal(probes,35820);
});

test('hillside railing follows the exposed edge, stays solid and ends at one return post per run',async()=>{
  const {cliffRail}=await import('../rim-art.js');
  let count=0,length=0,runs=0;
  for(const trail of world.trails){
    const previous=new Map();
    for(const s of trail.rails||[]){
      const prior=previous.get(s.side);
      if(prior&&!prior.last){
        assert.equal(s.index,prior.index+1);
        assert.deepEqual(s.start,prior.end);
      }
      previous.set(s.side,s);
      let anchors=0;
      const inspect=(...args)=>{
        const [a,b,c]=args;
        assert([a,b,c].flat().every(Number.isFinite));
        if(args.at(-2)==='#775138'&&Math.min(a[1],b[1],c[1])<s.start.y-.55)anchors++;
      };
      cliffRail({tri:inspect,quad:inspect},s,1);
      assert(anchors>0);
      for(let j=0;j<=5;j++){
        const p={x:s.start.x+s.dx*j/5,z:s.start.z+s.dz*j/5};
        const y=s.start.y+(s.end.y-s.start.y)*j/5;
        assert(physics.hitAtHeight(p,.025,y+1),'collision at hand height');
        const a=trail.points[s.index-1],b=trail.points[s.index];
        const center={x:a.x+(b.x-a.x)*j/5,z:a.z+(b.z-a.z)*j/5};
        assert(!physics.hit(center,.487),'clear terrace');
      }
      count++;length+=s.length;runs+=s.last;
    }
    for(const last of previous.values())assert(last.last);
    if(['wetland','coastal'].includes(trail.biome))assert.equal(previous.size,0);
  }
  assert.equal(count,601);
  assert.equal(runs,60);
  assert(length>2491&&length<2492);
});
