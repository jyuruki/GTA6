import assert from 'node:assert/strict';
import test from 'node:test';
import {actorGeometry,actorMovement,articulatePoint} from '../actor-model.js';
import {jointIndex,jointFloats,skinChild} from '../actor-skin.js';
import {companyCast} from '../company-cast.js';
import {lapFrame} from '../hand-motion.js';
import {visibleFromSeat} from '../vehicle-cabin.js';

const people=[{lead:'Lucia'},{lead:'Jason'},
  ...['Yvette','Gil','Lin','Andre','Sora','Emil','Paloma','Victor'].map(portrait=>({portrait})),
  ...Object.keys(companyCast).map(company=>({company}))];
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const placed=(state,p,id)=>articulatePoint([...p,id],state);

test('the two wrist loops and eight finger joints are welded and visible from the driving seat',()=>{
  for(const actor of people){
    const mesh=actorGeometry(actor),edges=new Map(),parts=new Map();
    for(const {bone,ids} of mesh.faces){
      if(bone>=39&&bone<=46)assert(visibleFromSeat(bone));
      for(let i=0;i<ids.length;i++){
        const a=ids[i],b=ids[(i+1)%ids.length];
        const key=a<b?a+','+b:b+','+a;
        if(!edges.has(key))edges.set(key,bone);
        else if(bone!==edges.get(key)){
          const child=Math.max(bone,edges.get(key));
          if(child<39)continue;
          assert([39,40,43,44].includes(child));
          for(const id of [a,b]){
            const tag=mesh.vertices[id][4];
            assert.equal(skinChild(tag),child);
            assert.equal((-16-tag)&127,64);
          }
          parts.set(child,(parts.get(child)||0)+1);
        }
      }
    }
    assert.deepEqual(parts,new Map([[39,10],[40,10],[43,32],[44,32]]));
    for(let id=39;id<=46;id++)assert(mesh.vertices.some(v=>v[3]===id));
    const far=actorGeometry(actor,false);
    assert(far.vertices.every(v=>v[3]<39));
    assert.deepEqual(mesh.pivots,far.pivots);
  }
  // The vertex stage has 2 additional mat4s and 12 other uniforms.
  assert(jointFloats/4+2*4+12<=128);
});

// Project all triangles under the hand onto the plane of the thigh.
// Interpolate the height of the highest layer, including pocket flaps,
// with the same triangle fan that the renderer emits.
function clearances(mesh,state,side){
  const j=mesh.pivots;
  const hip=placed(state,j[10+side],10+side),knee=placed(state,j[14+side],14+side);
  const y=hip[2]-knee[2],z=knee[1]-hip[1],d=Math.hypot(y,z);
  const project=v=>{
    const [x,h,w]=articulatePoint(v,state);
    return [x,(h*z-w*y)/d,(h*y+w*z)/d];
  };
  const candidates=[];
  for(const f of mesh.faces){
    if(f.bone!==10+side&&f.bone!==14+side&&f.bone!==0)continue;
    const vs=f.ids.map(k=>project(mesh.vertices[k]));
    const [u,v,w]=vs[0];
    for(let i=1;i+1<vs.length;i++){
      const a=vs[i][0]-u,b=vs[i][1]-v,c=vs[i][2]-w;
      const x=vs[i+1][0]-u,y=vs[i+1][1]-v,z=vs[i+1][2]-w;
      const div=a*y-x*b;
      if(Math.abs(div)>1e-11)candidates.push({u,v,w,i:y/div,j:-x/div,k:-b/div,l:a/div,c,z});
    }
  }
  const gaps=[Infinity,Infinity,Infinity,Infinity];
  for(const vertex of mesh.vertices){
    const group=(vertex[3]-39-side)/2;
    if(group<0||!Number.isInteger(group)||group>=4)continue;
    const [x,h,height]=project(vertex);
    for(const t of candidates){
      const a=(x-t.u)*t.i+(h-t.v)*t.j,b=(x-t.u)*t.k+(h-t.v)*t.l;
      if(a>=-1e-8&&b>=-1e-8&&a+b<=1.0000001){
        gaps[group]=Math.min(gaps[group],height-t.w-a*t.c-b*t.z);
      }
    }
  }
  return gaps;
}

test('both palms settle within 2.5 mm of the actual lap triangles without penetrating them',()=>{
  for(const who of people)for(const posture of [
    {pose:'ride',sitProgress:1,y:-.029},{pose:'sit'},
    {pose:'ride',y:.25},{pose:'ride',y:.035},{pose:'ride',y:-.095}
  ]){
    const p={...who,...posture},mesh=actorGeometry(p),motion=actorMovement(p,2.5,mesh);
    for(const side of [0,1]){
      const target=lapFrame(mesh,motion.matrices,side);
      const wrist=placed(motion,mesh.hands[side?'right':'left'],39+side);
      assert(distance(wrist,target.wrist)<.00001,mesh.key);
      const gaps=clearances(mesh,motion,side);
      assert(gaps.every(x=>x>=0&&Number.isFinite(x)),mesh.key+' '+gaps);
      assert(gaps[0]<.0025,mesh.key+' '+gaps[0]);
    }
  }
});

test('sitting and standing keep both arm lengths and all eight hand controls continuous',()=>{
  for(const who of people){
    const p={...who,pose:'ride'},mesh=actorGeometry(p),j=mesh.pivots;
    const previous=[];
    let prior;
    for(let sample=0;sample<=250;sample++){
      p.sitProgress=sample/250;p.y=-.029*p.sitProgress;
      const state=actorMovement(p,1.97+p.sitProgress,mesh);
      for(const side of [0,1]){
        const shoulder=placed(state,j[12+side],33),elbow=placed(state,j[16+side],16+side);
        const wrist=placed(state,j[39+side],39+side);
        assert(Math.abs(distance(shoulder,elbow)-distance(j[12+side],j[16+side]))<1e-6);
        assert(Math.abs(distance(elbow,wrist)-distance(j[16+side],j[39+side]))<1e-6);
        if(prior){
          assert(distance(wrist,previous[side])<.004);
          for(const id of [12,16,39,41,43,45]){
            const k=jointIndex[id+side]*16;
            let trace=0;
            for(let col=0;col<3;col++)for(let row=0;row<3;row++){
              const n=k+col*4+row;
              trace+=state.matrices[n]*prior[n];
            }
            assert((trace-1)*.5>Math.cos(.08),mesh.key+' joint '+(id+side)+' at '+sample);
          }
        }
        previous[side]=wrist;
      }
      prior=state.matrices.slice();
    }
  }
});

test('fingers uncurl on a wave and fold as a runner accelerates, without another mesh upload',()=>{
  for(const p of [{lead:'Lucia'},{lead:'Jason'},{portrait:'Gil'}]){
    const mesh=actorGeometry(p);
    function bend(pose,time,speed=0){
      Object.assign(p,{pose,speed,walk:speed?1.3:0});
      const body=actorGeometry(p),m=actorMovement(p,time,body).matrices;
      if(pose==='walk')assert.equal(mesh,body);
      const palm=jointIndex[40]*16,tip=jointIndex[44]*16;
      let dot=0;
      for(let i=0;i<3;i++)dot+=m[palm+4+i]*m[tip+4+i];
      return dot;
    }
    const rest=bend('idle',1.1),run=bend('walk',1.1,8),wave=bend('wave',1.1);
    assert(rest>.78&&rest<1);
    assert(run<.45);
    assert(wave>.91);
  }
});
