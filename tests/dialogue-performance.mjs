import test from 'node:test';
import assert from 'node:assert/strict';
import {actorGeometry,actorMovement,actorMaterial,articulatePoint} from '../actor-model.js';
import {order,parents,jointIndex,skinTag} from '../actor-skin.js';
import {actorFinish,weightedTag} from '../actor-light.js';
import {directPerformance} from '../dialogue-performance.js';
import {lines,performance} from '../scripts/blender/spare_keys.mjs';
import {packMesh} from '../mesh-buffer.js';

const gap=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));

test('every combination of finish, joint and blend keeps a distinct signed vertex code',()=>{
  const all=new Set(),data=[];
  function add(value){
    assert(value>=-32768&&value<0&&Number.isInteger(value));
    assert(!all.has(value));
    all.add(value);
    data.push(0,0,0,0,1,0,1,1,1,value);
  }
  for(let finish=0;finish<=4;finish++){
    for(const id of order)add(actorMaterial(id,finish));
    for(const id of [32,10,11,12,13,14,15,16,17,38,39,40,41,42,43,44,45,46]){
      const child=jointIndex[id];
      for(let w=1;w<128;w++){
        const t=skinTag(parents[child],id,w);
        const code=weightedTag(t,actorMaterial(id,finish));
        add(code);
        assert(code< -512);
        assert.equal((-code-16)&127,w);
        assert.equal(((-code-16)>>7)&31,child);
        assert.equal(((-code-16)>>12)-1,finish);
      }
    }
  }
  // The tinted eyewear has a dedicated finish and stays on a rigid joint.
  for(const id of order)add(actorMaterial(id,5));
  const packed=new Int16Array(packMesh(data));
  assert.deepEqual([...packed.filter((_,i)=>i%10===9)],[...all]);
  assert.deepEqual(['coat','blush','lock','iris','gold','lens'].map(actorFinish),[0,1,2,3,4,5]);
});

test('body gestures share a neutral mesh with the listener and leave held objects in their original socket',()=>{
  for(const identity of [{lead:'Lucia'},{lead:'Jason'},{portrait:'Sora'},{company:'Rafe'}]){
    const focus={yaw:-.14,pitch:.02,distance:1.674};
    const base={...identity,pose:'talk',eyeContact:focus};
    const prop={...base,cinemaProp:'recorder'};
    const body=actorGeometry(prop);
    const original=actorMovement(prop,.83,body).matrices.slice();
    directPerformance(prop,lines[0],.83,4);
    assert.equal(prop.acting,undefined);
    assert.deepEqual(actorMovement(prop,.83,body).matrices,original);
    const mesh=actorGeometry({...base,pose:'watch'});
    for(const line of [...lines,{title:'Neighbor',text:'Can you help?',index:4}]){
      for(const u of [0,.15,.52,.79,1]){
        const p={...base};
        directPerformance(p,line,u*4,4);
        assert.equal(actorGeometry(p),mesh);
        assert.notEqual(p.eyeContact,focus);
        const movement=actorMovement(p,4*u,mesh);
        for(let i=0;i<2;i++){
          const vector=id=>articulatePoint([...mesh.pivots[id+i],id+i],movement);
          for(const [a,b] of [[12,16],[16,39],[39,41]]){
            const diff=gap(vector(a),vector(b))-gap(mesh.pivots[a+i],mesh.pivots[b+i]);
            assert(Math.abs(diff)<.00001);
          }
          if(u===0||u===1)assert(!(p.acting.arms[i]?.power));
        }
      }
    }
    assert.equal(focus.yaw,-.14);
    assert.equal(focus.pitch,.02);
  }
});

test('the two speaking turns use distinct hands and settle before the camera cuts away',()=>{
  // The silence here deliberately removes the FFmpeg authoring dependency.
  const take=performance(lines.map(()=>new Float32Array(1)));
  assert.equal(take.vehicle.name,'Paloma GT');
  assert.equal(take.total/take.fps,13);
  const [mara,ellis]=take.cast;
  function point(person,k,id){
    const v=actorGeometry(person).pivots[id];
    return articulatePoint([...v,id],{matrices:person.frames[k-1]});
  }
  for(const person of take.cast){
    assert.equal(person.frames.length,312);
    for(let frame=1;frame<=take.total;frame++){
      assert(person.frames[frame-1].every(Number.isFinite));
      const left=point(person,frame,39),right=point(person,frame,40);
      assert(left[0]<right[0]-.24);
      if(frame>1)for(const id of [39,40]){
        assert(gap(point(person,frame,id),point(person,frame-1,id))<.074);
      }
    }
    for(const k of [37,140,300])for(const id of [39,40])assert(point(person,k,id)[1]<1);
  }
  assert(point(mara,58,40)[1]>1.21);
  assert(point(mara,58,39)[1]<1);
  for(const id of [39,40])assert(point(mara,108,id)[1]>1.15);
  assert(point(ellis,182,39)[1]>1.3);
  assert(point(ellis,182,40)[1]<1);
  assert(point(ellis,234,40)[1]>1.15);
});
