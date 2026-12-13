import test from 'node:test';
import assert from 'node:assert/strict';
import {actorGeometry,actorMovement,articulatePoint} from '../actor-model.js';
import {skinChild} from '../actor-skin.js';
import {castKey,outfits} from '../studio-actor.js';
import {studioMesh} from '../studio-mesh.js';
import heads from '../studio-portraits.js';
import {glass} from '../scripts/blender/flex.mjs';

const leads=['Lucia','Jason'];
const neck=v=>v[4]<-32&&skinChild(v[4])===32;
const point=v=>v.slice(0,3).join(',');
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
function area(a,b,c){
  const [x,y,z]=sub(b,a),[i,j,k]=sub(c,a);
  return .5*Math.hypot(y*k-z*j,z*i-x*k,x*j-y*i);
}

test('every shirt meets the chin and nape without any open ends or duplicated collar edges',()=>{
  for(const lead of leads){
    const [head]=studioMesh(heads[castKey(lead)]);
    assert.equal(head.weights.length,head.vertices.length);
    assert.equal(head.weights.filter(v=>v===-127).length,16);
    assert.ok(head.weights.every(w=>w<=0&&w>=-127));
    const count=head.weights.filter(v=>v<0).length;
    assert.ok(count>270&&count<400);
    for(const {id:outfit} of outfits){
      const mesh=actorGeometry({lead,outfit},true,false);
      const {vertices,faces}=mesh;
      const points=vertices.filter(neck);
      assert.equal(points.length,count);
      assert.equal(new Set(points.map(point)).size,count);
      // Include the *unweighted* edge where a cut in a beard or a
      // shirt seam could end in the middle of a triangle on the jaw.
      const required=new Set(),uses=new Map();
      const edge=(a,b)=>a*vertices.length+b;
      let patches=0;
      for(const {ids,bone} of faces){
        if(bone!==32&&bone!==33)continue;
        const seam=ids.some(i=>neck(vertices[i]));
        if(seam&&bone===33)patches++;
        for(let j=0;j<ids.length;j++){
          const a=ids[j],b=ids[(j+1)%ids.length],key=edge(a,b);
          uses.set(key,(uses.get(key)||0)+1);
          if(seam){
            required.add(edge(a,b));
            required.add(edge(b,a));
          }
        }
      }
      assert.ok(patches>=30&&patches<=40,mesh.key);
      for(const k of required)assert.equal(uses.get(k),1,mesh.key+' directed edge '+k);
    }
    for(const detail of [false,'mid']){
      assert.ok(!actorGeometry({lead},detail,false).vertices.some(neck));
    }
  }
});

test('no throat triangle collapses during a combined turn, tilt, glance and speech',()=>{
  for(const lead of leads){
    const person={lead,pose:'talk',acting:{arms:[null,null],smile:.8},lips:.9,lipRound:.5};
    const mesh=actorGeometry(person);
    const tris=[],moving=new Set();
    for(const {ids} of mesh.faces)if(ids.some(i=>neck(mesh.vertices[i]))){
      for(const id of ids)moving.add(id);
      for(let i=1;i+1<ids.length;i++){
        const a=ids[0],b=ids[i],c=ids[i+1];
        const size=area(mesh.vertices[a],mesh.vertices[b],mesh.vertices[c]);
        assert.ok(size>1e-8);
        tris.push([a,b,c,size]);
      }
    }
    assert.ok(tris.length>620);
    for(const yaw of [-.95,0,.95])for(const pitch of [-.49,0,.49])for(const tilt of [-.103,0,.103]){
      person.eyeContact={yaw,pitch,distance:1.2};
      person.acting.tilt=tilt;
      const state=actorMovement(person,2.375,mesh);
      const posed=[];
      for(const i of moving)posed[i]=articulatePoint(mesh.vertices[i],state);
      for(const [a,b,c,rest] of tris){
        const ratio=area(posed[a],posed[b],posed[c])/rest;
        assert.ok(ratio>.053&&ratio<3.4,lead+' area ratio '+ratio);
      }
    }
  }
});

test('Sugar Glass uses the live close rigs with gestures, mouth shapes and a fixed mark after the two steps',()=>{
  const {cast,lines,fps,total}=glass([new Float32Array(24),new Float32Array(24)]);
  assert.deepEqual(lines.map(v=>v.speaker),leads);
  assert.equal(fps,24);
  assert.equal(total,240);
  for(const {lead,positions,frames,expressions} of cast){
    assert.equal(frames.length,total);
    assert.equal(positions.length,total);
    assert.equal(expressions.length,total);
    assert.ok(expressions.some(v=>v?.[3]>.41));
    assert.ok(!expressions[0]&&!expressions.at(-1));
    assert.ok(positions.slice(34).every(p=>p.every((v,i)=>v===positions[34][i])));
    const mesh=actorGeometry({lead});
    const samples=mesh.vertices.filter(v=>neck(v)&&Math.abs(v[0])<.04&&v[2]<-.05);
    assert.ok(samples.length>36);
    const right=samples.map(v=>frames.map((matrices,i)=>articulatePoint(v,{matrices,expression:expressions[i]})[0]));
    assert.ok(Math.max(...right.map(x=>Math.max(...x)-Math.min(...x)))>.019);
  }
});
