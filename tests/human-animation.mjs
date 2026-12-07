import assert from 'node:assert/strict';
import test from 'node:test';
import {actorGeometry,actorMovement,articulatePoint} from '../actor-model.js';

const actor={x:1.2,z:-2.4,color:'#9d614f'};
function sample(p,time=1){
  const mesh=actorGeometry(p),m=actorMovement(p,time,mesh);
  return mesh.vertices.map(v=>articulatePoint(v,m));
}
function difference(a,b){return Math.max(...a.map((p,i)=>Math.hypot(...p.map((v,k)=>v-b[i][k]))))}
test('boarding, ejection, and recovery meet in matching full-body poses',()=>{
  const pose=(name,t)=>sample({...actor,pose:name,actionT:t});
  assert(difference(pose('drive',0),pose('eject',0))<1e-6);
  assert(difference(pose('drive',0),pose('board',1))<1e-6);
  assert(difference(pose('idle',0),pose('board',0))<1e-6);
  assert(difference(pose('idle',0),pose('rise',1))<1e-5);
  assert(difference(pose('eject',1),pose('down',1))<.035);
  assert(difference(pose('down',1),pose('rise',0))<.035);
  assert(difference(pose('pull',.2),pose('pull',.68))>.3);
  for(const name of ['board','rise','eject','pull']){
    let prior=pose(name,0);
    for(let t=.025;t<1.001;t+=.025){
      const current=pose(name,t);
      assert(current.every(p=>p.every(Number.isFinite)));
      assert(difference(current,prior)<.21,name+' stepped at '+t);
      assert(Math.min(...current.map(p=>p[1]))>-.10,name+' went below ground at '+t);
      prior=current;
    }
  }
});
test('articulated gait flexes knees and elbows independently and keeps a shoe planted',()=>{
  const p={...actor,walk:1.45};
  const mesh=actorGeometry(p),m=actorMovement(p,1,mesh);
  for(const [lower,upper] of [[14,10],[17,13]]){
    const a=mesh.vertices.find(v=>v[3]===lower&&v[1]<(lower===14?.2:.98));
    assert(a);const lowerPoint=articulatePoint(a,m),rigid=articulatePoint([a[0],a[1],a[2],upper],m);
    assert(Math.hypot(...lowerPoint.map((n,k)=>n-rigid[k]))>.012);
  }
  for(let phase=.12;phase<7;phase+=.38){
    p.walk=phase;const stance=actorMovement(p,phase,mesh);
    const sole=Math.min(...mesh.soles.map(v=>articulatePoint(v,stance)[1]));
    assert(Math.abs(sole-.024)<.001);
  }
});

test('foot combat and handling a parcel use distinct visible work and recovery poses',()=>{
  const samples=(name,t)=>sample({...actor,pose:name,actionT:t});
  assert(difference(samples('punch',.37),samples('punch',1))>.3);
  assert(difference(samples('aim',0),samples('fire',.25))>.05);
  assert(difference(samples('aim',0),samples('reload',.5))>.18);
  assert(difference(samples('hit',.48),samples('block',0))>.12);
  assert(difference(samples('drive',0),samples('unboard',0))<1e-6);
  assert(difference(samples('idle',0),samples('unboard',1))<1e-5);
  const parcel={...actor,carryParcel:true};
  assert.equal(actorGeometry(parcel),actorGeometry({...actor,pose:'carry'}));
  assert.notEqual(actorGeometry(parcel),actorGeometry({...parcel,pose:'fire'}));
  assert.equal(actorGeometry({...parcel,swimming:true}),actorGeometry(actor));
});
