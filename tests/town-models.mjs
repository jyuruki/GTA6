import assert from 'node:assert/strict';
import test from 'node:test';
import blocks from '../studio-boulevard.js';
import {buildingAt,buildingLevel,buildingMesh,drawBuildingMesh,townBuilding} from '../building-models.js';
import {buildingBuffers,facadeArray} from '../building-render.js';
import {buildStateWorld} from '../state-world.js';

const sink={water(){},tri(){},quad(){},box(){},cyl(){},material(){}};
const close=(x,y,eps=.000003)=>assert(Math.abs(x-y)<eps,`${x} differs from ${y}`);

test('every original Blender facade has valid indexed panels and a cheaper distant silhouette',()=>{
  assert.ok(Object.keys(blocks).length>=15);
  for(const [name,{meta}] of Object.entries(blocks)){
    const site=buildingAt({x:21,z:-1,w:17,d:12,h:meta.height,variant:3},name);
    for(let lod=0;lod<3;lod++){
      for(const repeat of site.n&&lod<2?[false,true]:[false]){
        const faces=buildingMesh(site,lod,repeat);
        const {data,indices}=buildingBuffers(faces);
        assert.ok(faces.length>0,name);
        assert.ok(indices.length%3===0&&indices.every(i=>i<data.byteLength/32));
        for(const f of faces){
          assert.ok(f.v.flat().every(Number.isFinite)&&f.color.every(Number.isFinite));
          close(Math.hypot(...f.normal),1);
          if(f.uv)assert.ok(f.uv.flat().every(Number.isFinite));
        }
      }
    }
    assert.ok(buildingMesh(site,2).length<buildingMesh(site,0).length*.35,name);
    assert.equal(buildingLevel(site,21,3,0),0);
    assert.equal(buildingLevel(site,21,3,site.r+44),0);
    assert.equal(buildingLevel(site,21,3,site.r+53),1);
    assert.equal(buildingLevel(site,21,3,site.r+44),1);
    assert.equal(buildingLevel(site,21,3,site.r+200),2);
  }
});

test('WebGL 1 arrays retain window UVs, pigment IDs and indices without hardware instancing',()=>{
  for(const [name,{meta}] of Object.entries(blocks)){
    const site=buildingAt({x:21,z:-1,w:17,d:12,h:meta.height,variant:3},name);
    for(const lod of [0,1,2]){
      const original=buildingBuffers(buildingMesh(site,lod));
      const src=new Uint8Array(original.data),vertices=src.length/32;
      const {data,indices,capacity}=facadeArray(original,200);
      const dest=new Uint8Array(data);
      assert.ok(capacity>0&&capacity<=16&&capacity*vertices<=65535);
      for(let i=0;i<capacity;i++){
        for(let j=0;j<src.length;j++)
          assert.equal(dest[src.length*i+j],src[j]+(j%32===23?4*i:0));
        original.indices.forEach((value,j)=>assert.equal(indices[original.indices.length*i+j],value+vertices*i));
      }
    }
  }
});

test('street doors face the originating road and leave every oriented footprint unchanged',()=>{
  for(const dir of [-1,1])for(const t of [-2.3,0,1.25,2.91]){
    const ux=Math.cos(t),uz=Math.sin(t),dist=20;
    const h={x:-uz*dist*dir,z:ux*dist*dir,district:'downtown',variant:7,
      a:Math.atan2(-ux,uz)+(dir>0?Math.PI:0),w:8,d:17,h:37};
    const {root:[x,,z,,c,s,sx,sz]}=townBuilding(h);
    close(x*s-z*c,dist);
    close(14*sx,h.d);close(12*sz,h.w);
    for(const u of [-7,7])for(const v of [-6,6]){
      const a=u*sx*c-v*sz*s,b=u*sx*s+v*sz*c;
      close(Math.abs(a*Math.cos(h.a)+b*Math.sin(h.a)),h.w/2);
      close(Math.abs(b*Math.cos(h.a)-a*Math.sin(h.a)),h.d/2);
    }
  }
});

test('the Canvas and WebGL building placements agree, including linked floors and sloping foundations',()=>{
  let points=0;
  for(const [name,src] of Object.entries(blocks)){
    const site=buildingAt({x:4812.27,z:-10251.13,a:1.387,w:19,d:7.8,h:src.meta.levels?21.6:5.31,baseY:37},name);
    const xyz=site.root;
    const vertex=(p,j=-1)=>{
      const u=Math.fround(p[0])*xyz[6],v=Math.fround(p[2])*xyz[7];
      const by=j<0?xyz[1]:Math.fround(xyz[1]+site.storey*j);
      const dh=j<0?xyz[3]:Math.fround(site.storey-3.2);
      return [xyz[0]+u*xyz[4]-v*xyz[5],by+Math.fround(p[1])+dh*Math.fround(p[3]),xyz[2]+u*xyz[5]+v*xyz[4]];
    };
    const expected=[];
    for(let j=-1;j<site.n;j++){
      const faces=buildingMesh(site,0,j>=0);
      for(const f of faces)if(f.type<2||f.type>5)expected.push(f.v.map(p=>vertex(p,j)));
    }
    let index=0;
    function panel(...args){
      const mat=args.pop();args.pop();
      if(mat===14)return;
      const wanted=expected[index++];
      assert.equal(args.length,wanted.length);
      for(let k=0;k<args.length;k++){
        for(let i=0;i<3;i++)close(args[k][i],wanted[k][i],.00001);
        points++;
      }
    }
    drawBuildingMesh({quad:panel,tri:panel},site,0);
    assert.equal(index,expected.length);
  }
  assert.ok(points>35000);
});

test('town paving registers both triangles with pedestrian support, clear of walk-in shops',()=>{
  const buildings=[];
  const world=buildStateWorld({...sink,architecture(s){buildings.push(s)}});
  const lots=world.blocks.filter(b=>b.district);
  assert.ok(buildings.length>=lots.length&&lots.length>2000);
  assert.ok(new Set(buildings.map(s=>s.design)).size>=15);
  const cells=new Set(lots.map(b=>Math.floor(b.x/192)+','+Math.floor(b.z/192)));
  let checked=0;
  const draw={...sink,plant(){return true;},architecture(){},quad(a,b,c,d,color,tag){
    if(tag!==32)return;
    for(const [p,q,r] of [[a,b,c],[a,c,d]]){
      const [x,y,z]=p.map((v,i)=>(v+q[i]+r[i])/3);
      assert.ok(world.walkHeightAt(x,z)>=y-.0001);
      assert.equal(world.frontageInteriorAt(x,z),undefined);
      assert.equal(world.surface(x,z),'paved');
      checked++;
    }
  }};
  for(const cell of cells)world.drawSceneryTile(draw,...cell.split(',').map(Number),1);
  assert.ok(checked>9000);
});
