import test from 'node:test';
import assert from 'node:assert/strict';
import {geometry} from '../interior.js';
import {wildlifeCampus} from '../wildlife-campus.js';
import {drawExhibits} from '../wildlife-draw.js';
import {placeAnimal,loadExhibitPortraits} from '../wildlife-models.js';
import {exhibitJoint} from '../exhibit-motion.js';
import {poseFauna,faunaRig} from '../wilderness-fauna-rig.js';
import {jointPalette,wildlifeParts,createWildlifeBatch} from '../wildlife-gpu.js';
import {inspect} from './helpers/animal-surfaces.js';
import exhibits from '../studio-exhibits.js';
import close from '../studio-exhibits-close.js';
import field from '../studio-field.js';
import wildlife from '../studio-field-portraits.js';

const entries=Object.keys(close).map(key=>key.slice(0,-5));
const texture=(width,height)=>({width,height});
const rgb=()=>[1,1,1];

test('all 27 exhibit species are independently rigged, with three clean exported surfaces',async()=>{
  assert.equal(await loadExhibitPortraits(),close);
  assert.equal(entries.length,27);
  assert.equal(Object.keys(exhibits).length,54);
  for(const id of entries){
    const high=close[id+'Focus'],near=exhibits[id],far=exhibits[id+'Far'];
    assert.deepEqual(high.meta.rig,near.meta.rig);
    assert.deepEqual(far.meta.rig,near.meta.rig);
    const counts=[far,near,high].map(asset=>inspect(asset,id,exhibitJoint).tris.length);
    assert.ok(counts[0]<counts[1]&&counts[1]<counts[2],id+' levels');
    assert.ok(counts[0]<430&&counts[1]<1000&&counts[2]<4800,id+' polygon costs');
    for(const [i,[,parent]] of high.meta.rig.entries())assert.ok(parent>=-1&&parent<i,id+' acyclic skeleton');
    const rig=faunaRig(high,exhibitJoint),a={x:0,y:0,z:0,stride:1};
    const points=t=>poseFauna(rig,a,t,null).map(([x,y,z])=>[x,y,z]);
    const p=points(.26),q=points(1.94);
    assert.ok(q.every(v=>v.every(Number.isFinite)));
    assert.ok(p.some((v,i)=>Math.hypot(...v.map((n,j)=>n-q[i][j]))>.001),id+' local animation');
  }
});

// Read each vertex with the same four GLSL columns used by the real depth and
// colour passes. This also covers rigid groups with parents in another batch.
test('WebGL and CPU agree at every exported animal vertex including split skeletons',()=>{
  let batches=0,vertices=0;
  for(const [pool,channel] of [[{...wildlife,...field},undefined],[{...close,...exhibits},exhibitJoint]]){
    for(const [id,asset] of Object.entries(pool)){
      const rig=faunaRig(asset,channel);
      const a={species:id.replace(/(Far|Focus)$/,''),x:1234.157,y:47.1,z:-3117.22,scale:1.237,
        a:-1.471,roll:.12,pitch:-.18,stride:.74,behavior:'walk',gaitWeight:1};
      poseFauna(rig,a,.718,()=>{},true);
      const expected=rig.points.map(p=>p.slice());
      const emit=()=>assert.fail('CPU expanded a GPU rig');
      let corner=0,error=0;
      emit.submitRig=(model,animal,root,normals)=>{
        const c=Math.cos(animal.a),s=Math.sin(animal.a);
        const parts=wildlifeParts(model,normals,rgb);
        if(parts.length>1)batches++;
        for(const {bones,vertices:v} of parts){
          assert.ok(bones.length<=16&&bones.length>0);
          const buffer=jointPalette(new Float32Array(16*bones.length),bones,rig.joints,root,animal.scale);
          for(let i=0;i<v.length;i+=10){
            const id=rig.tris[Math.floor(corner/3)][corner%3];
            const offset=16*(-v[i+9]-1),p=expected[id];
            const x=v[i],y=v[i+1],z=v[i+2];
            const u=buffer[offset]*x+buffer[offset+4]*y+buffer[offset+8]*z+buffer[offset+12];
            const h=buffer[offset+1]*x+buffer[offset+5]*y+buffer[offset+9]*z+buffer[offset+13];
            const w=buffer[offset+2]*x+buffer[offset+6]*y+buffer[offset+10]*z+buffer[offset+14];
            error=Math.max(error,Math.abs(animal.x+c*u+s*w-p[0]),Math.abs(animal.y+h-p[1]),Math.abs(animal.z+c*w-s*u-p[2]));
            corner++;
          }
        }
      };
      poseFauna(rig,a,.718,emit,true);
      assert.equal(corner,rig.tris.length*3);
      assert.ok(error<1e-6,id+' position error '+error);
      vertices+=corner;
    }
  }
  assert.ok(batches>0&&vertices>400000);
});

test('each member of a group keeps its own pose across both passes and unused GPU objects are released',()=>{
  const calls=[],uploads=[],released=[],matrices=[],materials=[];
  const gl={createBuffer:()=>({}),uniform1f:(_,v)=>materials.push(v),uniform4f(){},
    uniformMatrix4fv:(_,transpose,v)=>matrices.push(v.slice())};
  const batch=createWildlifeBatch(gl,{storeMesh:part=>uploads.push(part),drawMesh:(_,part)=>calls.push(part),
    releaseModel:part=>released.push(part),rgb});
  const rig=faunaRig(close.jellyFocus,exhibitJoint);
  const emit=()=>assert.fail('Traced individual triangles in GPU mode');
  emit.submitRig=batch.submit;
  const pass={u:{uAnimal:{},'uJoint[0]':{},uModel:{}}};
  for(let frame=0;frame<3;frame++){
    batch.begin();
    for(let i=0;i<2;i++)poseFauna(rig,{x:1+i,y:2,z:3,phase:1.8*i,surfaceMaterial:-32},frame*.05,emit,true);
    batch.draw(pass);batch.draw(pass);
    assert.ok(uploads.length>=2);
    const n=uploads.length;
    assert.equal(calls.length,4*n);
    assert.notDeepEqual(matrices[0],matrices[n]);
    assert.deepEqual(matrices.slice(0,n*2),matrices.slice(2*n));
    assert.deepEqual(materials,[-32,0,-32,0]);
    calls.length=matrices.length=materials.length=0;
  }
  for(let i=0;i<480;i++)batch.begin();
  assert.deepEqual(released,uploads);
  batch.dispose();
  assert.equal(released.length,uploads.length);
});

test('six live wings animate separately from fixed surfaces and keep the visitors’ view of each stop',()=>{
  const seen=new Set();
  for(const type of ['zoo','aquarium']){
    for(const [index,section] of wildlifeCampus({type}).sections.entries()){
      const scene=section.build(geometry(false,true),texture);
      assert.equal(scene.fixedGeometry,true);
      const points=[...scene.faces,...scene.walls].flatMap(f=>f.pts);
      const before=points.map(p=>p.slice());
      const kinds=index?section.animals.map(a=>a[1]):type==='zoo'?['tortoise','flamingo']:['shark','reef'];
      for(const [j,kind] of kinds.entries()){
        const stop=scene.nodes[index?j*2:j];
        const room={scene,x:1044.6,y:27.5,z:-342.97,c:Math.cos(1.24),s:Math.sin(1.24)};
        const transform=p=>[room.x+room.c*p.x-room.s*p.z,room.y+(p.y||0),room.z+room.s*p.x+room.c*p.z];
        const eye=transform({...stop,y:1.58});
        scene.present(stop,1.25);scene.animate(5.25,stop);
        const source=scene.exhibitAnimals.find(q=>q.kind===kind&&Math.hypot(q.site.x-stop.x,q.site.z-stop.z)<22);
        const target=source.pose(source.time);
        if(target.water)assert.equal(target.surfaceMaterial,-32,kind);
        if(source.site.watchKeeper){
          const dx=stop.x-target.x,dz=stop.z-target.z;
          assert.ok(dx*Math.sin(target.a)+dz*Math.cos(target.a)>0,kind+' turned away');
          assert.equal(target.stride,0,kind+' walks in place');
        }
        const emit=()=>assert.fail('visible rigs must use the joint palette');
        emit.submitRig=(rig,a)=>{
          if(a.species!==kind)return;
          seen.add(kind);
          if(Math.hypot(...transform(target).map((v,i)=>v-[a.x,a.y,a.z][i]))<.01){
            assert.ok(Math.abs(a.a-(target.a-1.24))<1e-7,kind);
          }
        };
        assert.equal(drawExhibits([room],eye,()=>false,emit),0);
        assert.ok(drawExhibits([room],eye,()=>true,emit)>0);
        assert.ok(seen.has(kind),kind);
      }
      assert.ok(points.every((q,i)=>q.every((v,j)=>v===before[i][j])),section.name+' changed a fixed surface');
    }
  }
  assert.deepEqual([...seen].sort(),[...entries].sort());
});

test('displays stay in their own room space and do not animate a distant preview',()=>{
  const a=geometry(false,true);
  const pose=placeAnimal(a,'elephant',{x:3,y:.1,z:5,yaw:.35});
  pose(1.6,{x:2,z:3});
  assert.equal(a.faces.length,0);
  const room={scene:a,c:0,s:1,x:19,y:2.5,z:32};
  const eyes=[12,4,35];
  const check=(x,y,z)=>{assert.ok(Math.abs(14-x)<1e-6&&y>2.6&&Math.abs(35-z)<1e-6);return true;};
  let count=0;
  const emit=()=>count++;
  assert.equal(drawExhibits([room],eyes,check,emit,true),1);
  assert.ok(count>1000);
  assert.equal(drawExhibits([room],[600,1,732],()=>true,emit,true),0);
});

test('keeper approach and departure turn smoothly even where the loop reverses relative to the glass',()=>{
  for(const type of ['zoo','aquarium']){
    for(const [index,section] of wildlifeCampus({type}).sections.entries()){
      const scene=section.build(geometry(false,true),texture);
      const kinds=index?section.animals.map(a=>a[1]):type==='zoo'?['tortoise','flamingo']:['shark','reef'];
      for(const [j,kind] of kinds.entries()){
        const stop=scene.nodes[index?j*2:j];
        const group=scene.exhibitAnimals.filter(a=>a.kind===kind&&Math.hypot(a.site.x-stop.x,a.site.z-stop.z)<21);
        assert.ok(group.length>0,kind);
        const previous=new Map();
        for(const start of [0,15.11,59.63,99.4]){
          scene.present(stop,start);
          previous.clear();
          for(let step=-1;step<=16*20;step++){
            scene.animate(start+step/20,stop);
            for(const member of group){
              const pose=member.pose(member.time),prior=previous.get(member)??pose;
              const delta=pose.a-prior.a;
              assert.ok(Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))<.116,kind+' instant turn');
              assert.ok(Math.abs(pose.roll-prior.roll)<.063,kind+' instant roll');
              assert.ok(Math.abs(pose.pitch-prior.pitch)<.045,kind+' instant pitch');
              previous.set(member,pose);
            }
          }
        }
      }
    }
  }
});
