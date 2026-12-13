import test from 'node:test';
import assert from 'node:assert/strict';
import cast from '../studio-actors.js';
import {studioMesh} from '../studio-mesh.js';
import {outfits} from '../studio-actor.js';
import {actorGeometry,actorMovement,articulatePoint,actorKey} from '../actor-model.js';
import {createGame} from '../sim.js';
import {buildWorld} from '../world.js';
import {seatedActors} from '../vehicle-cabin.js';
import {finishVehicleTransition} from './helpers/vehicle-transition.js';

test('Blender cast data is indexed, complete, in metres and small enough to stream',()=>{
  assert(JSON.stringify(cast).length<280000);
  for(const [name,model] of Object.entries(cast)){
    const parts=studioMesh(model);
    assert.equal(studioMesh(model),parts);
    const bones=new Set(parts.map(p=>p.bone));
    for(const joint of [0,10,11,12,13,14,15,16,17,32,33,34,35])assert(bones.has(joint),name+' '+joint);
    if(!name.endsWith('Lo'))assert(bones.has(37)&&bones.has(38));
    for(const {vertices,faces} of parts){
      assert(vertices.length>0&&faces.length>0);
      for(const point of vertices)assert(point.length===3&&point.every(n=>Number.isFinite(n)&&Math.abs(n)<2));
      for(const {ids,slot} of faces){
        assert.equal(ids.length,new Set(ids).size);
        assert(ids.every(i=>i>=0&&i<vertices.length));
        assert.match(model.palette[slot]||slot,/^#[0-9a-f]{6}$/i);
      }
    }
  }
});

test('each lead has fitted garments, animated sockets, planted shoes and a cheaper distant model',()=>{
  for(const lead of ['Lucia','Jason']){
    const p={lead,pose:'idle'};
    const lookKeys=new Set(outfits.map(o=>actorKey({...p,outfit:o.id})));
    assert.equal(lookKeys.size,outfits.length);
    assert.equal(actorKey({...p,outfit:'invalid'}),actorKey(p));
    const hi=actorGeometry(p),lo=actorGeometry(p,false);
    assert(lo.faces.length<hi.faces.length*.2);
    assert.notEqual(hi.faces.length,actorGeometry({...p,outfit:'court'}).faces.length);
    assert(hi.faces.some(f=>f.bone===37)&&hi.faces.some(f=>f.bone===38));
    for(const pose of ['idle','talk','phone','readPass','sit','helm','wave','walk','carry','drive','fish','dance']){
      const person={lead,pose,walk:pose==='walk'?1.1:0,speed:pose==='walk'?2.2:0};
      const mesh=actorGeometry(person),state=actorMovement(person,.66,mesh);
      assert(mesh.vertices.every(v=>articulatePoint(v,state).every(Number.isFinite)),pose);
      assert(mesh.soles.length>=12);
      if(pose==='walk')assert(Math.abs(Math.min(...mesh.soles.map(v=>articulatePoint(v,state)[1]))-.024)<1e-5);
    }
  }
});

test('outfits survive the vehicle, a character switch, reloading and getting out',t=>{
  const prev=globalThis.localStorage,saved=new Map();
  globalThis.localStorage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)};
  t.after(()=>globalThis.localStorage=prev);
  const world=buildWorld({box(){},quad(){},tri(){},cyl(){},water(){},material(){}});
  let g=createGame(world);
  t.after(()=>g.destroy());
  g.start('free');
  assert.equal(g.wear('no such look'),false);
  g.act('pause');assert(g.wear('court'));g.resume();
  assert.equal(seatedActors(g.vehicle,[0,20,0],{height:0,bank:0,pitch:0})[0].outfit,'court');
  g.act('switch');assert.equal(g.outfit(),'coast');assert(g.wear('night'));
  g.save();g.destroy();
  g=createGame(world);g.start('free');
  assert.equal(g.outfit(),'night');
  g.act('switch');assert.equal(g.outfit(),'court');
  if(g.vehicle){g.act('interact');finishVehicleTransition(g)}
  assert.equal(g.people.find(p=>p.lead===g.protagonist)?.outfit,'court');
  g.reset();g.start('free');assert.equal(g.outfit(),'coast');
});

test('indexed mesh keeps every packed byte and triangle in order, including seams',async()=>{
  const {indexMesh,packMesh}=await import('../mesh-buffer.js');
  const raw=[];
  for(let i=0;i<600;i++){
    const key=i%31;
    raw.push(key*.77,1.1,key%4,1,0,i%3*.5,1,0,i%2,key%5===2?-9:38);
  }
  const expanded=packMesh(raw);
  const {vertices,indices}=indexMesh(expanded.slice(0));
  assert(vertices.byteLength+indices.byteLength<expanded.byteLength);
  const exact=new Uint8Array(expanded.byteLength);
  indices.forEach((v,i)=>exact.set(vertices.subarray(v*20,v*20+20),i*20));
  assert.deepEqual(exact,new Uint8Array(expanded));
  const tooBig=new ArrayBuffer(65538*20);
  assert.equal(indexMesh(tooBig).vertices,tooBig);
  assert.equal(indexMesh(tooBig).indices,undefined);
});
