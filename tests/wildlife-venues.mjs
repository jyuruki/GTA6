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
  test(type+' entrance puts both viewing bays within a short walk of the door',()=>{
    const scene=buildWildlifeVenue(type,geometry(false),texture),p=stateFor(scene);
    const [left,right,north,south]=scene.bounds;
    assert.equal(right-left,30);assert.equal(south-north,24);
    const exhibits=scene.nodes.slice(0,2);
    assert.ok(exhibits.every(n=>Math.hypot(n.x-p.x,n.z-p.z)<16));
    for(const n of exhibits){
      walk(scene,p,0,p.z);walk(scene,p,0,n.z);walk(scene,p,n.x,n.z);
      assert.equal(nearest(scene,p),n,n.zone);
      assert.equal(n.kind,'exhibit');
      assert.ok(Number.isFinite(n.focus.y)&&Math.sign(n.focus.x)===Math.sign(n.x));
      const side=Math.sign(n.x);
      for(let i=0;i<90;i++)move(scene,p,side*.10,0);
      assert.ok(side*(n.focus.x-p.x)>2,n.zone+' barrier must stop visitors ahead of the habitat');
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

test('shoalmates follow a common turn, beat their tails independently, and face their actual keeper approach',async()=>{
  const {exhibitAnimalMotion,keeperApproach}=await import('../wildlife-models.js');
  const base={x:0,z:0,rx:1.15,rz:2.1,phase:.3,schoolPhase:.42,speed:.32,bob:.12,scale:1};
  function swimmer(t,index){
    const cue=keeperApproach(t,index,15);
    return exhibitAnimalMotion('reef',{...base,x:-cue.amount*1.18,cueVX:-cue.velocity*1.18,
      phase:base.phase+index*1.72,schoolPhase:base.schoolPhase-index*.10},t);
  }
  const t=.98,lead=swimmer(t,0),after=swimmer(t+.002,0),heading=Math.atan2(after.x-lead.x,after.z-lead.z);
  assert(Math.cos(heading-lead.yaw)>.999,'fish faced along its combined swimming and approach velocity');
  const one=swimmer(7,0),two=swimmer(7,1);
  assert(Math.cos(one.yaw-two.yaw)>.93);assert(Math.abs(Math.sin(one.beat)-Math.sin(two.beat))>.13);
  assert(Math.abs(one.bank)>.03&&Math.abs(one.pitch)>.02);
  assert.equal(keeperApproach(0,0,15).velocity,0);
  assert(keeperApproach(.13,0,15).amount>0&&keeperApproach(.13,3,15).amount===0);
  const still=exhibitAnimalMotion('zebra',{x:0,z:0,yaw:.4},6);
  const walking=exhibitAnimalMotion('zebra',{x:0,z:0,yaw:.4,rx:1.1,rz:1.1,speed:.3},6);
  assert(still.stride<.1&&walking.stride>.35,'stationary hooves settle');
  const polar=t=>exhibitAnimalMotion('penguin',{...base,bob:.49,y:1.82},t);
  assert(Math.abs(polar(2).y-polar(7).y)>.65);assert(polar(2).pitch>.7,'horizontal swim posture');
});
