import assert from 'node:assert/strict';
import test from 'node:test';
import {groveSpecies,foliageStream,plantInstance,plantLevel,plantMesh,plantStride,leafAtlas} from '../grove-models.js';
import {masks} from '../studio-foliage.js';
import {createRidgeBounds} from '../terrain-visibility.js';
import {canvasGrove} from '../grove-canvas.js';

test('leaf and tree cutouts have transparent edges and sufficient interior coverage',()=>{
  const atlas=leafAtlas();
  assert.equal(atlas.length,512*512*4);
  assert.equal(new Set(masks).size,16);
  const counts=new Uint32Array(masks.length);
  for(let y=0;y<512;y++)for(let x=0;x<512;x++){
    const i=(y*512+x)*4;
    if(!atlas[i+3]){
      assert.equal(atlas[i]+atlas[i+1]+atlas[i+2],0);
      continue;
    }
    assert.equal(atlas[i+3],255);
    counts[(y>>7)*4+(x>>7)]++;
  }
  for(const [i,slot] of masks.entries())assert(counts[i]>1150&&counts[i]<10000,slot);
});

test('the 12 Blender plant forms keep smaller batches at every distance and valid indexed faces',()=>{
  assert.equal(groveSpecies.length,12);
  let bytes=0;
  for(const name of groveSpecies){
    let last=Infinity;
    for(let lod=0;lod<(name.endsWith('Bed')?2:3);lod++){
      const {vertices,indices}=plantMesh(name,lod);
      assert.equal(vertices.length%plantStride,0);
      assert.equal(indices.length%3,0);
      assert(indices.length>0&&indices.length<last);
      assert(indices.every(i=>i<vertices.length/plantStride));
      for(let n=0;n<vertices.length;n+=plantStride){
        const p=new Float32Array(vertices.buffer,n,3);
        assert(p.every(v=>Number.isFinite(v)&&Math.abs(v)<13));
        const unit=new Int8Array(vertices.buffer,n+12,3);
        assert(Math.abs(Math.hypot(...unit)-127)<1);
        if(!vertices[n+19])assert.equal(vertices[n+15],0,'bark must not flutter');
      }
      last=indices.length;bytes+=vertices.byteLength+indices.byteLength;
    }
  }
  assert(bytes<640*1024,'shared model budget');
});

test('a root has a stable position and a dead band between near and distant canopies',()=>{
  const tree=plantInstance({x:2518,z:-5664,h:15,baseY:7,phase:1.514,kind:'pine',variant:1});
  assert.equal(tree.name,'slash');
  assert.deepEqual([...tree.root.slice(0,4)],[2518,7,-5664,1.5]);
  const levels=[45,54,51,55,63,56,52,48,218,186,210,156].map(d=>plantLevel(tree,d));
  assert.deepEqual(levels,[0,0,0,0,1,1,1,0,2,2,2,1]);
  const plant=plantInstance({x:1,z:-3,y:.5,a:.51,size:2,kind:'flowers'});
  assert.deepEqual([23,36,42,93,113,95,86].map(d=>plantLevel(plant,d)),[0,0,1,1,2,2,1]);
  assert.equal(plantInstance({kind:'rock'}),null);
});

test('software rendering clips the same crowns and keeps leaf UVs finite on the near plane',()=>{
  const c=canvasGrove(),queue=[];
  const trees=[1,13,80].map((z,i)=>c.plant({x:0,z,h:11,baseY:1,phase:1.2+i,kind:'hardwood'}));
  let limbs=0;
  c.draw(trees,{queue,cam:{x:0,y:6,z:0},cameraPoint:([x,y,z])=>[x,y-6,z],
    near:.24,far:240,w:480,h:360,lens:260,xlim:1,ylim:.75,wind:1,light:.88,cloud:.12,time:2,
    opaque:()=>limbs++});
  assert(limbs>0&&queue.length>0);
  assert(queue.every(p=>p.uv.length===p.xy.length&&p.uv.every(Number.isFinite)&&p.iz.every(z=>z<=1/.24+1e-6)));
  assert(queue.some(p=>p.texture.pixels.some(v=>v===0)&&p.texture.pixels.some(v=>v>0)));
});

test('only a fully screened bounding box may be skipped behind a ridge',()=>{
  const r=createRidgeBounds(0,0,10,90,90);
  for(let x=13;x<25;x++)for(let z=8;z<19;z++)r.put(x,z,31);
  const hidden=r.hiddenFrom({x:20,y:2,z:120},()=>0);
  assert(hidden(400,110,440,130,36));
  assert(!hidden(400,110,440,130,189),'skyline');
  assert(!hidden(400,100,440,431,12),'visible around one end');
  assert(!hidden(80,110,112,121,3),'in front of the ridge');
  assert(!hidden(490,622,500,641,2),'off axis');
  assert.equal(r.hiddenFrom({x:20,y:0,z:100},()=>0),null);
  assert.equal(r.hiddenFrom({x:20,y:2,z:100,streetClip:{}},()=>0),null);
  assert.equal(r.hiddenFrom({x:20,y:2,z:100},()=>4),null);
});

test('the non-instanced path flushes at boundaries without losing placements or crossing index ranges',()=>{
  const batch=foliageStream(22);
  const p=new Float32Array([19,2.5,32,1.2,.72,.78,1.21,1]);
  const mesh=plantMesh('fir',2),counts=[];
  batch.write([{mesh,placements:[p,p,p,p,p]}],(v,i,instances)=>{
    const n=v.length/plantStride;
    assert.equal(n,instances.length/8);
    assert(i.every(k=>k<n));
    assert(instances.every((v,i)=>v===p[i%8]));
    counts.push(n);
  });
  assert.deepEqual(counts,[16,16,8]);
});
