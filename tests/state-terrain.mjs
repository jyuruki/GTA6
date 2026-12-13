import assert from 'node:assert/strict';
import test from 'node:test';
import {buildStateWorld} from '../state-world.js';
import {createCollisionWorld} from '../physics.js';
import {bridgeApproaches,shoulderLift} from '../state-bridges.js';
import {gradePainter} from '../bridge-surface.js';
import {paintRoadMarkings} from '../road-markings.js';
const sink={box(){},tri(){},quad(){},cyl(){},water(){}};
const world=buildStateWorld(sink),get=id=>world.places.find(p=>p.id===id);

test('Kalaga has drivable elevation and collidable trees from the same streamed tile',()=>{
  const park=get('park'),ix=Math.floor(park.x/world.sceneryTileSize),iz=Math.floor(park.z/world.sceneryTileSize);
  assert.ok(world.landHeightAt(park.x,park.z)>70);
  assert.equal(world.landHeightAt(world.spawn.x,world.spawn.z),0);
  const trunks=[],tile=world.sceneryTileSize;
  world.visitScenerySolids(ix*tile,iz*tile,(ix+1)*tile,(iz+1)*tile,t=>{trunks.push(t)});
  assert.ok(trunks.length>12);
  const tree=trunks.find(t=>t.kind==='pine'),physics=createCollisionWorld(world);
  assert.ok(tree&&physics.hit({x:tree.x,z:tree.z},.2));
  assert.equal(tree.baseY,world.landHeightAt(tree.x,tree.z));
  let triangles=0;
  world.drawSceneryTile({...sink,tri(){triangles++;},quad(){triangles+=2;}},ix,iz,0);
  assert.ok(triangles>trunks.length*5,'visible trunks and crowns accompany the collision forest');
});
test('Keys bridges carry the player above genuine mapped water, and marine docks have walkable tops',()=>{
  const causeway=get('keybridge');
  assert.equal(world.terrain(causeway.x,causeway.z),'water');
  assert.equal(world.ground(causeway.x,causeway.z),'land');
  assert.ok(world.heightAt(causeway.x,causeway.z)>4);
  assert.equal(world.landHeightAt(causeway.x,causeway.z),0);
  for(const id of ['keyquay','gellhornquay']){
    const d=world.docks.find(d=>d.id===id);assert.ok(d,id);
    const x=d.x+d.fx*(d.len-2),z=d.z+d.fz*(d.len-2);
    assert.equal(world.ground(x,z),'land');
    assert.ok(world.heightAt(x,z)>=d.y-.001);
  }
});

test('bridge railings open into the three-way Keys junction and remain solid beside open water',()=>{
  // Where the Big Pine approach meets the north-south causeway, three bridges
  // meet over water. All six travel lanes must enter the shared junction.
  const approach=world.roads.find(r=>r.deck&&Math.hypot(r.x2-1497,r.z2-4562)<1);
  assert.ok(approach,'Big Pine bridge approach');
  const node={x:approach.x2,z:approach.z2};
  const arms=world.roads.filter(r=>(r.x1===node.x&&r.z1===node.z)||(r.x2===node.x&&r.z2===node.z));
  assert.equal(arms.length,3);
  assert.equal(world.terrain(node.x,node.z),'water');
  const city=createCollisionWorld(world);
  for(const r of arms){
    const fromStart=r.x1===node.x&&r.z1===node.z;
    const dx=((fromStart?r.x2:r.x1)-node.x)/r.lengthMetres,dz=((fromStart?r.z2:r.z1)-node.z)/r.lengthMetres;
    const at=(distance,offset)=>({x:node.x+dx*distance-dz*offset,z:node.z+dz*distance+dx*offset});
    for(const side of [-1,1]){
      const lane=at(42,side*2),car={...lane,a:Math.atan2(-dx,dz),style:'sport'};
      const contacts=city.move(car,car.a,-dx*42,-dz*42);
      assert.equal(contacts.length,0,'a bridge-to-bridge turn must be reachable by a full-size car');
      assert.ok(city.hit(at(70,side*(r.w/2+.58)),.1),'the outer guardrail stays solid along open water');
    }
  }
});

test('all bridge lanes and the two-way turn near Big Pine are continuous',()=>{
  const city=createCollisionWorld(world);
  assert.equal(city.hitAtHeight({x:1219.19,z:4758},1.246,6.94),false,'inside rail returns before the bend');
  let poses=0,maxStep=0;
  for(const r of world.roads)if(r.deck){
    const n=Math.ceil(r.lengthMetres/.5);
    const dx=(r.x2-r.x1)/r.lengthMetres,dz=(r.z2-r.z1)/r.lengthMetres;
    for(let i=0;i<r.lanes;i++)for(const sign of r.oneWay?[1]:[-1,1]){
      const offset=r.oneWay?0:sign*(r.medianWidth/2+(i+.5)*r.laneWidth);
      let last;
      for(let j=0;j<=n;j++){
        const s=j*r.lengthMetres/n,x=r.x1+s*dx-offset*dz,z=r.z1+s*dz+offset*dx;
        const rise=world.heightAt(x,z)-world.landHeightAt(x,z);
        if(j)maxStep=Math.max(maxStep,Math.abs(rise-last));
        poses++;last=rise;
      }
    }
  }
  assert.ok(poses>200000);
  assert.ok(maxStep<.11,'largest bridge step in 50 cm was '+maxStep+' m');
});

test('paint and asphalt follow the same grade throughout each fork',()=>{
  const groups=bridgeApproaches(world.roads);
  const levels={'#e4b65b':.071,'#e8e7d9':.071,'#746f68':.061,'#c5aa69':.073,'#eee9cf':.075,asphalt:.035};
  let sources,area=0,markings=0,worst=0;
  const painter=gradePainter(groups,(poly,color)=>{
    for(let i=2;i<poly.length;i++){
      const [a,b,c]=[poly[0],poly[i-1],poly[i]];
      const x=(a[0]+b[0]+c[0])/3,z=(a[2]+b[2]+c[2])/3;
      const h=Math.max(0,...sources.map(r=>shoulderLift(r,x,z)));
      worst=Math.max(worst,Math.abs((a[1]+b[1]+c[1])/3-h-levels[color]));
      if(color==='asphalt')area+=Math.abs((b[0]-a[0])*(c[2]-a[2])-(c[0]-a[0])*(b[2]-a[2]))/2;
      else markings++;
    }
  });
  for(const [r,g] of painter){
    sources=groups.get(r);area=0;
    const dx=(r.x2-r.x1)/r.lengthMetres*r.w/2,dz=(r.z2-r.z1)/r.lengthMetres*r.w/2;
    const p=r.deck||[{x:r.x1,z:r.z1},{x:r.x2,z:r.z2}];
    const v=(i,d)=>[p[i].x-d*dz,.035,p[i].z+d*dx];
    for(let i=1;i<p.length;i++)g.quad(v(i-1,1),v(i,1),v(i,-1),v(i-1,-1),'asphalt');
    assert.ok(Math.abs(area-r.lengthMetres*r.w)<.0001,'no holes or duplicate faces at '+r.x1+','+r.z1);
    paintRoadMarkings(g,r,()=>0);
  }
  assert.ok(markings>30000);
  assert.ok(worst<1e-6,'largest height deviation in metres '+worst);
});
