import assert from 'node:assert/strict';
import test from 'node:test';
import library from '../studio-talus.js';
import {studioMesh} from '../studio-mesh.js';
import {talusMesh,talusLevel,placeTalus,visitTalus,projectTalus,talusBrush} from '../talus.js';
import {vegetationDetail} from '../wilderness-plants.js';
import {createStateScenery} from '../state-scenery.js';

const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const all=()=>true;
const names=Object.keys(library);

test('six Blender blocks keep sealed geometry, summit height and support at all distances',()=>{
  assert.equal(names.length,6);
  for(const name of names){
    const levels=studioMesh(library[name]);
    assert.deepEqual(levels.map(p=>p.bone),[2,1,0]);
    const close=levels[0].vertices;
    for(const {vertices:v,faces,bone} of levels){
      const edges=new Set();
      assert.equal(faces.length,[24,104,1280][bone]);
      assert.equal(v.length,faces.length/2+2);
      for(const {ids} of faces){
        assert.equal(ids.length,3);
        for(let i=0;i<3;i++){
          const a=ids[i],b=ids[(i+1)%3],id=a*v.length+b;
          assert(v[a]&&a!==b&&!edges.has(id));
          edges.add(id);
        }
      }
      for(const id of edges)assert(edges.has((id%v.length)*v.length+Math.floor(id/v.length)));
      assert(v.every(([x,,z])=>Math.hypot(x,z)<.986));
      assert.equal(Math.max(...v.map(p=>p[1])),.67);
      for(let k=0;k<3;k++)for(const s of [-1,1]){
        const support=a=>Math.max(...a.map(p=>p[k]*s));
        assert.equal(support(v),support(close));
      }
      if(bone===2)continue;
      let err=0,peak=0,count=0;
      for(let i=0;i<128;i++)for(let j=0;j<8;j++){
        const t=Math.PI*i/64,d=[Math.sin(t),j/4,Math.cos(t)];
        const projection=a=>Math.max(...a.map(p=>dot(d,p)))/Math.hypot(...d);
        const gap=Math.abs(projection(v)-projection(close));
        err+=gap;peak=Math.max(peak,gap);count++;
      }
      assert(err/count<(bone?.01:.035));
      assert(peak<(bone?.052:.16));
    }
  }
});

test('all 8,448 Blender faces carry outward shading, hard breaks and baked mineral colour',()=>{
  let count=0,creases=0,smooth=0,colours=0;
  for(const name of names)for(let level=0;level<=2;level++){
    let volume=0;
    talusMesh({tri(a,b,c,base,tag,n,corners,occlusion,joints,ink){
      volume+=a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]);
      assert.equal(tag,200);
      assert(Math.abs(Math.hypot(...n)-1)<1e-9);
      for(const normal of corners){
        assert(Math.abs(Math.hypot(...normal)-1)<1e-9&&dot(normal,n)>.58);
        if(dot(normal,n)>.9999)creases++;
        if(dot(normal,n)<.96)smooth++;
      }
      assert(ink.every(v=>v.every(t=>t>=0&&t<=1)));
      if(ink.some(([r,g])=>r!==g))colours++;
      count++;
    }},name,level);
    assert(volume>2,name);
  }
  assert.equal(count,8448);
  assert(creases>30&&smooth>1000&&colours>8000);
});

test('the signed WebGL instance word retains the turn, size and buried foot in float32',()=>{
  const models=new Set();
  for(let i=0;i<4096;i++){
    const p={kind:'rock',x:i*.8,y:612,z:Math.sin(i)*6000,a:i*1.28-2000,
      size:1+i%661/100,fall:i%128/100,red:i%2===0};
    const q=placeTalus(p);
    const code=Math.abs(Math.fround(q.code));
    assert.equal(code,Math.abs(q.code));
    assert.equal(q.code<0,p.red);
    assert.equal(Math.floor(code/16384)/128,q.r);
    assert.equal(Math.floor((code%16384)/1024)*.1,q.fall);
    assert.equal((code%1024)*Math.PI/512,q.a);
    assert(q.fall>=p.fall-1e-8&&q.fall<=p.fall+.100001);
    assert(Math.abs(q.r-p.size)<=1/256&&Math.cos(q.a-p.a)>.999995);
    models.add(q.name);
  }
  assert.equal(models.size,names.length);
});

test('camera motion within a transition band never swaps the rock or its cast shadow',()=>{
  const p={x:42,y:201,z:330,size:3.25,fall:.86,a:1.212};
  const q=placeTalus(p),stream=[{rocks:[q]}];
  function view(r,visible=all,pass='colour',spyglass=1){
    const calls=[];
    visitTalus(stream,{cam:{spyglass}},[q.x+r*q.r,q.y,q.z],visible,
      (name,level,x,y,z,code,rock)=>{
        assert.equal(rock,q);assert.equal(code,q.code);assert.equal(name,q.name);
        calls.push(level);
      },pass);
    return calls;
  }
  assert.deepEqual(view(14),[2]);
  for(let i=0;i<120;i++){
    const d=17+Math.cos(i)*1.5;
    assert.deepEqual(view(d,()=>false,'sun').length,0);
    assert.deepEqual(view(d),[2]);assert.deepEqual(view(d,all,'sun'),[2]);
  }
  assert.deepEqual(view(20),[1]);assert.deepEqual(view(16),[1]);
  assert.deepEqual(view(15),[1]);assert.deepEqual(view(14),[2]);
  assert.deepEqual(view(62),[1]);assert.deepEqual(view(69),[0]);
  assert.deepEqual(view(55),[0]);assert.deepEqual(view(52),[1]);
  assert.deepEqual(view(40,all,'colour',3),[2]);
  assert.deepEqual(view(157),[]);
  q.level=-1;
  assert.equal(talusLevel(q,18,true),2);
  assert.equal(talusLevel(q,58,true),1);
  assert.equal(talusLevel(q,113,true),0);
});

test('high and low tiles share their stone placements with the collision survey',()=>{
  const scale=25;
  const scenery=createStateScenery({terrain:()=> 'land',landHeightAt:(x,z)=>780+.003*x-.004*z,
    clearSite:all,scaleX:scale,scaleZ:scale,mapCoverAt:()=>'forest'});
  const tiles=[[13,-28,true],[-4,-31,false]];
  let checked=0;
  for(const [i,j,red] of tiles){
    function read(lod){
      const list=[];
      scenery.drawSceneryTile({tri(){},quad(){},plant:p=>p.kind!=='rock',talus:p=>list.push(p)},i,j,lod);
      return list;
    }
    const near=read(0);
    assert.deepEqual(near,read(1));
    for(const p of near){
      assert.equal(p.red,red);
      const q=placeTalus(p);
      let found=0;
      scenery.visitScenerySolids(p.x,p.z,p.x,p.z,s=>{
        if(s.x!==p.x||s.z!==p.z)return;
        assert.equal(s.kind,'rock');
        assert.equal(s.baseY,p.y);
        assert(Math.abs(s.h-.67*q.r)<.003);
        assert(Math.abs(s.r-.81*q.r)<.004);
        found++;
      });
      assert.equal(found,1);
      for(const lod of [0,1]){
        let count=0,base=Infinity,top=-Infinity;
        vegetationDetail({tri(a,b,c,hex){
          for(const [x,y,z] of [a,b,c]){
            assert(Math.hypot(x-p.x,z-p.z)<p.size);
            base=Math.min(base,y);top=Math.max(top,y);
          }
          assert.match(hex,/^#[a-f0-9]{6}$/);
          count++;
        }},p,lod);
        assert.equal(count,lod?24:104);
        assert(base<q.y-q.r*(q.fall+.4));
        assert(Math.abs(top-q.y-q.r*.67)<1e-6);
      }
      checked++;
    }
  }
  assert(checked>44);
});

test('Canvas reuses the fitted block, culls its back faces and retires the last distance model',()=>{
  const eye=[300,120.5,-5118],q=placeTalus({x:300,y:119,z:-5123,size:2.8,a:9.37,fall:.911});
  const stream=[{rocks:[q]}],faces=[];
  projectTalus(stream,{},eye,all,f=>faces.push(f));
  assert(faces.length>200&&faces.length<900);
  for(const f of faces){
    assert(dot(f.n,eye)>dot(f.n,f.pts[0]));
    assert.equal(f.corners.length,3);
    for(const c of f.corners)assert(Math.abs(Math.hypot(...c.n)-1)<1e-7);
  }
  const second=[],cache=q.fitted;
  projectTalus(stream,{},eye,all,f=>second.push(f));
  assert.equal(second[0],faces[0]);assert.equal(q.fitted,cache);
  projectTalus(stream,{},[300,121,-5050],all,()=>{});
  assert.notEqual(q.fitted,cache);assert.equal(q.fitted.faces.length,104);
});

test('the Canvas stone brush interpolates along the true face after near-plane clipping',()=>{
  const n=[0,0,1],forward=[0,0,-1],up=[0,1,0],right=[1,0,0];
  const cam={x:40,y:105,z:-7},eye={cam,w:200,h:100,lens:81,forward,up,right};
  const f={pts:[[39,104,-9],[41,104,-9],[39,106,-9]],n,corners:[
    {n,c:0xff0000f0},{n,c:0xff00f000},{n,c:0xfff00000}
  ]};
  const brush=talusBrush(f,eye,{axis:{read:()=>1},scale:1},p=>p.c);
  assert.equal(brush(59.5,90.5,.5)>>>0,0xff0000f0);
  assert.equal(brush(140.5,90.5,.5)>>>0,0xff00f000);
  assert.equal(brush(59.5,9.5,.5)>>>0,0xfff00000);
  assert.equal(brush(100,50,.5)>>>0,0xff787800);
});
