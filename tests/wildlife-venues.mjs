import assert from 'node:assert/strict';
import test from 'node:test';
import {geometry,move,nearest,stateFor} from '../interior.js';
import {placeAnimal} from '../wildlife-models.js';
import {buildWildlifeVenue} from '../wildlife-venues.js';

const texture=(width,height)=>({width,height});
function walk(scene,p,x,z){
  for(let i=0;i<1800;i++){
    const dx=x-p.x,dz=z-p.z,len=Math.hypot(dx,dz);
    if(len<.095)return;
    const step=Math.min(.095,len);
    move(scene,p,step*dx/len,step*dz/len);
  }
  assert.fail('Blocked walking to '+x+', '+z+' from '+p.x+', '+p.z);
}

for(const type of ['zoo','aquarium']){
  test(type+' has six accessible presentations and a complete circuit around its habitats',()=>{
    const scene=buildWildlifeVenue(type,geometry(false),texture),p=stateFor(scene);
    const [left,right,north,south]=scene.bounds;
    assert.ok(right-left>75&&south-north>100);
    assert.equal(new Set(scene.nodes.map(n=>n.zone)).size,6);
    assert.equal(scene.nodes.length,6);
    const row=type==='zoo'?31:27;
    const outer=right-1.8;
    // Walk the entire outer loop, past the benches, then return to the central gallery.
    walk(scene,p,0,row*1.52);walk(scene,p,-outer,row*1.52);
    walk(scene,p,-outer,-row*1.52);walk(scene,p,outer,-row*1.52);
    walk(scene,p,outer,row*1.52);walk(scene,p,0,row*1.52);
    for(const n of scene.nodes){
      walk(scene,p,0,p.z);walk(scene,p,0,n.z);walk(scene,p,n.x,n.z);
      assert.equal(nearest(scene,p),n,n.zone);
      assert.equal(n.kind,'exhibit');
      assert.ok(Number.isFinite(n.focus.y)&&Math.sign(n.focus.x)===Math.sign(n.x));
      const side=Math.sign(n.x);
      for(let i=0;i<90;i++)move(scene,p,side*.10,0);
      assert.ok(side*(n.focus.x-p.x)>3,n.zone+' barrier must stop players ahead of the enclosure');
      walk(scene,p,n.x,n.z);
      // Compare identical simulation times so only the keeper cue can move these faces.
      scene.animate(4,p);
      const idleX=scene.faces.map(f=>f.ctr[0]);
      assert.equal(scene.present(n,1),n.message);
      assert.ok(n.message.length>60);
      scene.animate(4,p);
      const closer=scene.faces.filter((f,i)=>side*(idleX[i]-f.ctr[0])>.5);
      assert.ok(closer.length>50,n.zone+' presentation moves the animals toward the public rail');
      assert.ok(closer.every(f=>side*(f.ctr[0]-n.x)>0&&Math.abs(f.ctr[2]-n.z)<17),n.zone+' presentation stays inside the correct habitat');
      scene.animate(25,p);
    }
  });
}

test('all twelve species articulate their meshes and respect the distance animation limit',()=>{
  for(const kind of ['giraffe','flamingo','elephant','zebra','gator','tortoise','shark','reef','ray','jelly','turtle','octopus']){
    const g=geometry(false),animate=placeAnimal(g,kind,{x:10,y:0,z:4,yaw:.9,scale:1,phase:1});
    const vertices=[...new Set(g.faces.flatMap(f=>f.pts))];
    const snapshot=()=>vertices.map(p=>p.slice());
    const before=snapshot();
    animate(1,{x:100,z:100});
    assert.deepEqual(snapshot(),before,kind+' culls distant rigs');
    animate(1,{x:10,z:4});
    // Root rotation preserves pairwise distances. A change here exercises animated joints.
    const relative=(v,origin)=>Math.hypot(v[0]-origin[0],v[1]-origin[1],v[2]-origin[2]);
    const articulates=vertices.some((v,i)=>Math.abs(relative(v,vertices[0])-relative(before[i],before[0]))>.0007);
    assert.ok(articulates,kind+' has articulated body parts');
    assert.ok(g.faces.every(f=>f.ctr.every(Number.isFinite)),kind+' has finite collision-independent render coordinates');
  }
});
