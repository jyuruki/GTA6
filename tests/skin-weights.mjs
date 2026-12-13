import test from 'node:test';
import assert from 'node:assert/strict';
import {actorGeometry,actorMovement,articulatePoint} from '../actor-model.js';
import {order,parents,jointIndex,jointFloats,skinChild,skinTag,skinPoint,skinPalette} from '../actor-skin.js';
import {packMesh} from '../mesh-buffer.js';
import {outfits} from '../studio-actor.js';
import {studioMesh} from '../studio-mesh.js';
import {companyCast} from '../company-cast.js';
import cast from '../studio-actors.js';
import residents from '../studio-residents.js';

const limbs=[10,11,12,13,14,15,16,17];
const flexible=[...limbs,32,38,39,40,41,42,43,44,45,46];
const guests=['Yvette','Gil','Lin','Andre','Sora','Emil','Paloma','Victor'];

test('every two-bone blend fits the original signed 20-byte vertex format without aliasing',()=>{
  const tags=new Set(),input=[];
  for(const child of flexible){
    const parent=parents[jointIndex[child]];
    for(let w=1;w<=127;w++){
      const tag=skinTag(parent,child,w),code=-16-tag;
      assert(tag<-32&&tag>=-32768);
      assert(!tags.has(tag));
      tags.add(tag);
      const pair=code>>7;
      if(pair<240)assert.equal(order[pair&15],parent);
      else assert.equal(pair,240+jointIndex[child]-16);
      assert.equal(skinChild(tag),child);
      assert.equal(code&127,w);
      input.push(1.5,0,-.25,0,1,0,.5,.5,.5,tag);
    }
  }
  const packed=packMesh(input);
  assert.equal(packed.byteLength,tags.size*20);
  const shorts=new Int16Array(packed);
  for(let i=9;i<shorts.length;i+=10)assert.equal(shorts[i],input[i]);
  for(const bad of [[0,14,1],[10,14,0],[10,14,128],[12,16,.5],[10,32,64],[0,36,64]])
    assert.throws(()=>skinTag(...bad),/Invalid/);
  const part=cast.Mara.parts.find(row=>row[5]);
  assert.throws(()=>studioMesh({...cast.Mara,parts:[[...part.slice(0,5),'AA==']]}),/Invalid joint/);
});

test('a bent limb preserves the radius around its pivot at every weight and takes the short arc',()=>{
  // Independent reference: normalize the blend of two unit quaternions
  // around a common axis and rotate analytically about a nonzero pivot.
  for(const [a,b] of [[0,0],[0,1.82],[1.3,-1.5],[2.98,-3.01],[2.3,-2.94],[1,-2.14159],[0,3.14159]]){
    const m=new Float64Array(jointFloats);
    const cx=-1.5,cy=.75;
    for(const [bone,angle] of [[10,a],[14,b]]){
      const c=Math.cos(angle),s=Math.sin(angle);
      m.set([c,s,0,0,-s,c,0,0,0,0,1,0,cx*(1-c)+cy*s,cy*(1-c)-cx*s,.04,1],jointIndex[bone]*16);
    }
    for(let w=1;w<=127;w++){
      const sign=Math.cos((b-a)/2)<0?-1:1;
      const real=(128-w)*Math.cos(a/2)+sign*w*Math.cos(b/2);
      const imag=(128-w)*Math.sin(a/2)+sign*w*Math.sin(b/2);
      const angle=2*Math.atan2(imag,real);
      const [x,y,z]=skinPoint([cx+.093,cy,.05,14,skinTag(10,14,w)],m);
      assert(Math.abs(x-cx-.093*Math.cos(angle))<1e-12);
      assert(Math.abs(y-cy-.093*Math.sin(angle))<1e-12);
      assert(Math.abs(z-.09)<1e-12);
    }
  }
});

test('each knee and elbow has one closed loop shared by the two halves of the garment',()=>{
  const people=[
    ...['Lucia','Jason'].flatMap(lead=>outfits.map(({id:outfit})=>({lead,outfit}))),
    ...['tess','omar','beck','lani'].map(shoreKit=>({shoreKit})),
    ...guests.map(portrait=>({portrait})),
    ...Object.keys(companyCast).map(company=>({company}))
  ];
  for(const p of people){
    assert.equal(actorGeometry(p,false).skinned,false);
    for(const level of p.lead||p.shoreKit?[true]:[true,'mid']){
      const mesh=actorGeometry(p,level);
      assert.equal(mesh.skinned,true);
      const edges=new Map(),rings=new Map();
      for(let i=0;i<mesh.vertices.length;i++){
        const tag=mesh.vertices[i][4];
        if(!(tag<-32))continue;
        const code=-16-tag,child=skinChild(tag);
        if(child>=39)continue;
        assert.equal(parents[code>>11],order[(code>>7)&15]);
        assert.ok(code&127);
        if(child<14||child>17||(code&127)!==64)continue;
        if(!rings.has(child))rings.set(child,new Set());
        rings.get(child).add(i);
        edges.set(i,new Map());
      }
      assert.equal(rings.size,4,mesh.key);
      for(const f of mesh.faces)for(let i=0;i<f.ids.length;i++){
        const a=f.ids[i],b=f.ids[(i+1)%f.ids.length];
        if(!edges.has(a)||!edges.has(b))continue;
        for(const [x,y] of [[a,b],[b,a]]){
          const adjacent=edges.get(x);
          if(!adjacent.has(y))adjacent.set(y,[]);
          adjacent.get(y).push(f.bone);
        }
      }
      for(const [child,ids] of rings){
        // The club kit has a denser knee loop where the shin is exposed.
        const expected=p.shoreKit||p.outfit==='relay'?(child<16?16:12):
          p.lead?12:level==='mid'?(child<16?7:6):child<16?10:12;
        assert.equal(ids.size,expected,mesh.key);
        const seen=new Set(),queue=[ids.values().next().value];
        while(queue.length){
          const i=queue.pop();
          if(seen.has(i))continue;
          seen.add(i);
          const links=edges.get(i);
          assert.equal(links.size,2,mesh.key);
          for(const [j,bones] of links){
            assert(ids.has(j));
            assert.deepEqual(bones.sort((x,y)=>x-y),[child-4,child]);
            queue.push(j);
          }
        }
        assert.equal(seen.size,expected,mesh.key);
      }
    }
  }
});

test('palette upload never changes the motion used by Canvas, contacts or the next camera',()=>{
  for(const p of [{lead:'Jason'},{lead:'Lucia'},{portrait:'Victor'},{portrait:'Sora'}]){
    for(const pose of ['idle','talk','wave','sit','walk','ride','board','dance','layup','phone','drive']){
      Object.assign(p,{pose,walk:2.73,speed:pose==='walk'?8:0,sitProgress:1,actionT:.64});
      const body=actorGeometry(p),motion=actorMovement(p,4.53,body);
      const raw=motion.matrices,original=raw.slice(),out=skinPalette(raw,new Float32Array(jointFloats));
      assert.deepEqual(raw,original);
      for(let i=0;i<out.length;i++)if(i%4!==3)assert.equal(out[i],raw[i]);
      for(const bone of flexible){
        const n=jointIndex[bone]*16;
        assert(Math.abs(Math.hypot(out[n+3],out[n+7],out[n+11],out[n+15])-1)<1e-6);
        assert(out[n+15]>=0);
      }
      for(const v of body.vertices)if(v[4]<-32){
        const position=articulatePoint(v,motion);
        assert(position.every(Number.isFinite));
        assert(Math.hypot(...position)<3);
      }
    }
  }
});

test('signed Blender influence layers exist only on fitted meshes and cover all exported vertices',()=>{
  for(const key of ['Mara','Ellis','Slim','Classic','SlimMd','ClassicMd']){
    const data=cast[key]||residents[key],parts=studioMesh(data);
    const pairs=new Set();
    for(const part of parts)if(part.weights){
      assert.equal(part.weights.length,part.vertices.length);
      for(const w of part.weights){
        assert(w>=-127&&w<=127);
        if(w){
          const next=part.bone>=41?2:part.bone>=16?23:4;
          pairs.add(part.bone+(w>0?next:0));
        }
      }
    }
    // The flexible head ships separately with the close portraits.
    const body=flexible.filter(n=>n!==32);
    const expected=key.endsWith('Md')?limbs:key==='Slim'||key==='Classic'?body.filter(n=>n!==38):body;
    assert.deepEqual(pairs,new Set(expected));
  }
});
