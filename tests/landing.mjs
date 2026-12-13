import test from 'node:test';
import assert from 'node:assert/strict';
import library from '../studio-quays.js';
import {studioMesh} from '../studio-mesh.js';
import {quayMesh,boardUV} from '../quay-art.js';
import {portPoint} from '../island-line.js';
import {buildStateWorld} from '../state-world.js';
import {createCollisionWorld} from '../physics.js';

const near=(x,y,e=1e-6)=>assert(Math.abs(x-y)<=e,x+' vs '+y);
const {run,rise,length,width,rail,count}=library.BathingSteps.meta;
const stub={box(){},tri(){},quad(){},cyl(){},water(){}};

test('all four floating pier spans have a closed walk surface and aligned, filtered timber rows',()=>{
  for(const name of ['QuayHead','QuayBay','QuaySlope','QuayLong']){
    const model=library[name],{length,drop}=model.meta;
    const boards=[],pitch=length/Math.round(length/.235);
    for(const part of studioMesh(model)){
      for(const {slot,ids} of part.faces){
        const vs=ids.map(id=>part.vertices[id]);
        if(vs.length!==4||!vs.every(([u,h,v])=>Math.abs(h+u*drop/length)<.00013&&Math.abs(Math.abs(v)-2.482)<.0001))continue;
        assert.notEqual(slot,'caulk');
        const xs=vs.map(p=>p[0]);
        boards.push([Math.min(...xs),Math.max(...xs)]);
      }
    }
    assert.equal(boards.length,Math.round(length/.235));
    let last=0;
    for(const [x,y] of boards.sort((a,b)=>a[0]-b[0])){
      near(x,last);near(y-x,pitch,.00011);last=y;
    }
    near(last,length);
    const tags={QuayHead:207,QuayBay:207,QuaySlope:208,QuayLong:209};
    let rows=0;
    quayMesh({...stub,timber(vs,color,tag,uv){
      assert.equal(tag,tags[name]);
      for(const [s,t] of uv){
        assert(Number.isFinite(s));near(t*48,Math.round(t*48),.001);
      }
      rows++;
    }},name,2,p=>p);
    assert.equal(rows,boards.length-(name==='QuayHead'?3:0));
  }
});

test('the two corners have mitred treads with the wood grain running along each edge',()=>{
  const levels=new Set(),seen=new Set();
  quayMesh({...stub,timber(vs,color,tag,uv){
    assert([204,205,206].includes(tag));seen.add(tag);
    for(const [i,p] of vs.entries()){
      assert.deepEqual(uv[i],boardUV(p,tag));
      const [u,h,v]=p;
      if(tag===204){near(h,0);continue}
      const tier=Math.round(-h/rise);
      near(h,-tier*rise);
      assert(tier>0&&tier<=count);
      const offset=tag===205?Math.abs(v)-width:-u;
      assert(offset>(tier-1)*run-.001&&offset<tier*run+.001);
      near(uv[i][1]*24*run,offset,.0001);
      levels.add(tier*Math.sign(v));
    }
  }},'BathingSteps',2,p=>p);
  assert.equal(levels.size,2*count);
  assert.equal(seen.size,3);
});

test('the Palm Court stairs support feet on both sides, around the corners and at the shelter',()=>{
  const world=buildStateWorld(stub),spatial=createCollisionWorld(world);
  const palm=world.islandLine.ports.find(p=>p.id==='palm-landing');
  const place=(u,v)=>portPoint(palm,palm.length+u,v);
  const at=({x,z})=>world.walkHeightAt(x,z);
  near(at(place(9.65,-4.33)),.09);
  for(const sign of [-1,1]){
    for(const p of [place(rail[0],sign*width),place(0,sign*rail[1])])assert(spatial.hit(p,.36));
    for(const offset of [-1,0,1]){
      for(let k=0;k<count-1;k++){
        const d=(k+.5)*run;
        const p=place(offset>0?1.019:-d,sign*(offset<0?4.268:width+d));
        assert(!spatial.hit(p,.36),JSON.stringify({sign,offset,k,p}));
        assert.equal(world.ground(p.x,p.z),'land');
        assert.equal(world.surface(p.x,p.z),'paved');
        near(at(p),Math.max(.09-(k+1)*rise,world.strand.height(p.x,p.z)??-.62));
      }
    }
    const {x,z}=place(-run*count-.03,sign*4.268);
    assert.equal(world.ground(x,z),'water');
    const inland=place(length-1,sign*5.92);
    near(at(inland),.09);
  }
});
