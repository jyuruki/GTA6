import test from 'node:test';
import assert from 'node:assert/strict';
import {actorGeometry,actorMovement,articulatePoint,supportMesh} from '../actor-model.js';
import {skinChild} from '../actor-skin.js';
import {castKey,outfits} from '../studio-actor.js';
import {studioMesh} from '../studio-mesh.js';
import heads from '../studio-portraits.js';
import {glass} from '../scripts/blender/flex.mjs';
import {companyCast} from '../company-cast.js';
import {loadShoreTeam,team} from '../shore-team.js';
import {residentStyle} from '../resident-style.js';
import residents from '../studio-residents.js';

assert.ok(await loadShoreTeam());
const ensemble=[
  ...Object.keys(companyCast).map(company=>({company})),
  ...Object.keys(residents).filter(key=>residents[key].meta?.name===key).map(portrait=>({portrait})),
  ...Object.keys(team).map(shoreKit=>({shoreKit}))
];
const leads=['Lucia','Jason'];
const neck=v=>v[4]<-32&&skinChild(v[4])===32;
const point=v=>v.slice(0,3).join(',');
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
function area(a,b,c){
  const [x,y,z]=sub(b,a),[i,j,k]=sub(c,a);
  return .5*Math.hypot(y*k-z*j,z*i-x*k,x*j-y*i);
}

function checkSeam(mesh,count){
  const {vertices,faces}=mesh;
  const points=vertices.filter(neck);
  assert.equal(points.length,count);
  assert.equal(points.filter(v=>(-16-v[4])%128===1).length,16);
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
      checkSeam(mesh,count);
    }
    for(const detail of [false,'mid']){
      assert.ok(!actorGeometry({lead},detail,false).vertices.some(neck));
    }
  }
});

test('every collar meets the same continuous portrait in town, at work and on the beach',()=>{
  const names=new Set();
  assert.equal(ensemble.length,40);
  for(const person of ensemble){
    const look=residentStyle(person),mesh=actorGeometry(person,true,false);
    names.add(look.face);
    const count=mesh.vertices.filter(neck).length;
    assert.ok(count>=286&&count<380,look.face+' points '+count);
    checkSeam(mesh,count);
    assert.ok(!actorGeometry(person,'mid',false).vertices.some(neck));
  }
  assert.equal(names.size,28);
});

test('no throat triangle collapses during a combined turn, tilt, glance and speech',()=>{
  for(const subject of [...leads.map(lead=>({lead})),...ensemble]){
    const person={...subject,pose:'talk',acting:{arms:[null,null],smile:.8},lips:.9,lipRound:.5};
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
    for(const yaw of [-.95,-.74,0,.74,.95])for(const pitch of [-.49,-.351,-.24,0,.49])for(const tilt of [-.103,0,.103]){
      person.eyeContact={yaw,pitch,distance:1.2};
      person.acting.tilt=tilt;
      const state=actorMovement(person,2.375,mesh);
      const posed=[];
      for(const i of moving)posed[i]=articulatePoint(mesh.vertices[i],state);
      for(const [a,b,c,rest] of tris){
        const ratio=area(posed[a],posed[b],posed[c])/rest;
        if(!(ratio>.053&&ratio<3.4))assert.fail(mesh.key+' area ratio '+ratio);
      }
    }
  }
});

test('a shadow can plant all forty walkers without constructing their close portraits',()=>{
  const slope=(x,z)=>.072*x+.16*z;
  let detailed=0,simple=0;
  for(const [i,p] of ensemble.entries()){
    const actor={...p,pose:'walk',x:0,z:0,scale:[1.024,.81,1.108][i%3]};
    const body=supportMesh(actor,true),shadow=actorGeometry(actor,false);
    assert.equal(body.vertices,shadow.vertices);
    assert.notEqual(body.soles,shadow.soles);
    assert.equal(supportMesh(actor,true),body);
    const close=actorGeometry(actor,true,false);
    assert.deepEqual(body.soles,close.soles);
    assert.deepEqual(body.pivots,close.pivots);
    simple+=body.vertices.length+body.soles.length;
    detailed+=close.vertices.length;
    for(let k=0;k<24;k++){
      Object.assign(actor,{a:.21*k,speed:[1.8,3.46,7][k%3],walk:.024+Math.PI*k/12});
      const pose=actorMovement(actor,k/30,body,slope).matrices.slice();
      assert.deepEqual(pose,actorMovement(actor,k/30,close,slope).matrices,body.key);
    }
  }
  assert.ok(simple<detailed*.1);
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
