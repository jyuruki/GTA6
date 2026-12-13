import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {inflateSync} from 'node:zlib';
import {crownAtlas,crownURL,barkURL,loadCrown} from '../grove-paint.js';
import {cushionLeaf,textureTriangle} from '../room-filter.js';
import botany from '../studio-botany.js';
import {studioMesh} from '../studio-mesh.js';
import {groveSpecies,foliageStream,plantInstance,plantLevel,plantMesh,plantStride,leafAtlas,leafPanel,barkCharts} from '../grove-models.js';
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

test('the 13 Blender plant forms keep smaller batches at every distance and valid indexed faces',()=>{
  assert.equal(groveSpecies.length,13);
  let bytes=0;
  for(const name of groveSpecies){
    let last=Infinity;
    for(let lod=0;lod<(name.endsWith('Bed')?2:3);lod++){
      const {vertices,indices,solid}=plantMesh(name,lod);
      for(let i=0;i<indices.length;i++){
        assert.equal(vertices[indices[i]*plantStride+19]<13,i<solid,name+' material ranges');
      }
      assert.equal(vertices.length%plantStride,0);
      assert.equal(indices.length%3,0);
      assert(indices.length>0&&indices.length<last);
      assert(indices.every(i=>i<vertices.length/plantStride));
      for(let n=0;n<vertices.length;n+=plantStride){
        const p=new Float32Array(vertices.buffer,n,3);
        assert(p.every(v=>Number.isFinite(v)&&Math.abs(v)<13));
        const unit=new Int8Array(vertices.buffer,n+12,3);
        assert(Math.abs(Math.hypot(...unit)-127)<1);
        if(vertices[n+19]<13)assert.equal(vertices[n+15],0,'bark must not flutter');
      }
      last=indices.length;bytes+=vertices.byteLength+indices.byteLength;
    }
  }
  assert(bytes<512*1024,'shared model budget');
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

function readSheet(url,name,n,channels){
  const bytes=readFileSync(new URL(url)),hash=createHash('sha256').update(bytes).digest('hex').slice(0,12);
  assert(url.endsWith('/art/'+name+'-'+hash+'.png'));
  assert.equal(bytes.readUInt32BE(16),n);
  assert.equal(bytes.readUInt32BE(20),n);
  assert.equal(bytes[24],8);
  assert.equal(bytes[25],channels===1?3:2);
  const chunks=new Map();
  for(let i=8;i<bytes.length;){
    const length=bytes.readUInt32BE(i),id=bytes.toString('ascii',i+4,i+8);
    chunks.set(id,bytes.subarray(i+8,i+8+length));
    i+=length+12;
  }
  const pixels=inflateSync(chunks.get('IDAT')),stride=n*channels+1;
  assert.equal(pixels.length,stride*n);
  for(let y=0;y<n;y++)assert.equal(pixels[y*stride],0);
  const ink=(x,y,c=0)=>pixels[1+y*stride+x*channels+c];
  return {ink,chunks};
}

test('the full chart keeps a clear gutter between every pair of unrelated plants',()=>{
  const {ink,chunks}=readSheet(crownURL,'canopy',2048,1);
  assert.deepEqual([...chunks.get('tRNS')],[0]);
  assert.equal(chunks.get('PLTE').length,48);
  const blocks=new Set();
  for(const name of groveSpecies){
    const m=botany[name];
    if(m.meta.height===2)continue;
    const model=studioMesh(m),face=model[2].faces[0];
    const {uv,tile}=leafPanel(m,face.slot);
    assert.equal(uv[2][0]-uv[0][0],.5);
    assert.equal(uv[2][1]-uv[0][1],.5);
    const left=512*(tile%4+uv[0][0]),bot=512*((tile>>2)+uv[0][1]);
    blocks.add(left+','+bot);
    for(const v of model[0].vertices)assert(v[1]<m.meta.top,name+' clipped tip');
    let count=0;
    for(let j=0;j<256;j++)for(let i=0;i<256;i++)if(ink(left+i,bot+j)){
      count++;
      assert(i>0&&j>0&&i<255&&j<255,name+' crown border');
    }
    assert(count>2500,name+' tree silhouette');
  }
  assert.equal(blocks.size,7);
  for(let y=0;y<2048;y++)for(let x=0;x<2048;x++){
    if((y&511)<2||(y&511)>509||(x&511)<2||(x&511)>509)assert.equal(ink(x,y),0);
  }
});

test('trunk and limb UVs close at every ring and match the packed Blender reliefs',()=>{
  const {ink}=readSheet(barkURL,'bark',512,3);
  const counts=[0,0,0];
  for(let c=0;c<3;c++){
    // Adjacent copies must be no rougher than the rest of the tile.
    let across=0,inside=0;
    for(let i=0;i<512;i++){
      across+=Math.abs(ink(i,0,c)-ink(i,511,c))+Math.abs(ink(0,i,c)-ink(511,i,c));
      for(let j=1;j<512;j++){
        inside+=Math.abs(ink(i,j,c)-ink(i,j-1,c))+Math.abs(ink(j,i,c)-ink(j-1,i,c));
      }
    }
    assert(inside>2000000&&across*511<inside*1.34,'bark channel '+c);
  }
  for(const [name,model] of Object.entries(botany)){
    for(const [lod,sections] of Object.entries(model.meta.bark||{})){
      const mesh=studioMesh(model)[+lod],charts=barkCharts(name,+lod);
      for(const [start,n,...path] of sections){
        for(let i=0;i<path.length-1;i++)for(let j=0;j<n;j++){
          const k=start+i*n+j,face=mesh.faces[k],other=mesh.faces[start+i*n+(j+1)%n];
          const {tag,uv,corners}=charts.get(face),next=charts.get(other);
          counts[tag/3-1]++;
          assert.equal(face.ids[3],other.ids[0]);
          assert.equal(face.ids[2],other.ids[1]);
          assert.equal(uv[2][1],next.uv[1][1]);
          assert(Math.abs(uv[3][0]-next.uv[0][0]-(j===n-1?1:0))<1e-10);
          assert.equal(corners[3],next.corners[0]);
          if(i)assert.deepEqual(uv[0],charts.get(mesh.faces[k-n]).uv[1]);
        }
      }
    }
  }
  assert(counts.every(n=>n>=300));
});

test('wind stops at the petiole and never tears a shared rib or folded edge',()=>{
  let blades=0,edges=0;
  for(const [name,model] of Object.entries(botany)){
    for(const {bone,faces,vertices} of studioMesh(model)){
      const packed=plantMesh(name,bone).vertices;
      const weights=new Map();
      for(let n=0;n<packed.length;n+=plantStride){
        const point=new Float32Array(packed.buffer,n,3).join(),weight=packed[n+15];
        if(weights.has(point))assert.equal(weights.get(point),weight,name+' wind seam');
        weights.set(point,weight);
      }
      const uv=new Map();
      for(const {ids,slot} of faces){
        const panel=leafPanel(model,slot);
        if(!panel.key||bone===2)continue;
        assert.equal(ids.length,4);
        for(let j=0;j<4;j++){
          const id=ids[j],point=new Float32Array(vertices[id]).join();
          const [u,v]=panel.uv[j];
          if(!v){
            assert.equal(weights.get(point),0,name+' loose stem');
            blades++;
          }
          if(uv.has(id)){
            assert.deepEqual(uv.get(id),[u,v],name+' disconnected leaf');
            edges++;
          }
          uv.set(id,[u,v]);
        }
      }
    }
  }
  assert(blades>1500&&edges>1000);
});

test('the two palm levels keep the same attachment points, tips and 15 mature fronds in common',()=>{
  for(const name of ['sabal','palm']){
    const model=botany[name];
    const spines=studioMesh(model).slice(0,2).map(mesh=>{
      const ends=new Set();
      for(const {slot,ids} of mesh.faces){
        const {uv}=leafPanel(model,slot);
        uv?.forEach(([u,v],i)=>{
          if(u===.5&&(v===0||v===1))ends.add(mesh.vertices[ids[i]].join());
        });
      }
      return ends;
    });
    assert.equal(spines[0].size,50);
    assert.equal(spines[1].size,30);
    for(const point of spines[1])assert(spines[0].has(point));
  }
});

test('the built-in mask stays live across blocked, late and downscaled full charts',async()=>{
  const low=loadCrown(1024,()=>assert.fail('size limit ignored'));
  assert.equal(await low.ready,false);low.dispose();
  for(const condition of ['error','size','disposed']){
    const image={naturalWidth:2048,naturalHeight:2048};
    const sheet=loadCrown(2048,()=>image);
    const done=image.onload;
    if(condition==='error')image.onerror();
    if(condition==='size'){image.naturalHeight=1024;image.onload()}
    if(condition==='disposed')sheet.dispose();
    done();
    assert.equal(await sheet.ready,false);
    assert.equal(sheet.take(),null);
    sheet.dispose();
  }
  const events=[],image={naturalWidth:2048,naturalHeight:2048};
  const gl={getParameter(){return 4096},createTexture(){return {}},TEXTURE4:4};
  for(const method of 'activeTexture bindTexture pixelStorei texImage2D texParameteri generateMipmap uniform1i deleteTexture'.split(' ')){
    gl[method]=(...args)=>events.push([method,...args]);
  }
  const texture=crownAtlas(gl,()=>image);
  assert.equal(image.src,crownURL);
  texture.bind({});
  image.onload();
  assert(await texture.ready);
  const uploads=()=>events.filter(e=>e[0]==='texImage2D');
  assert.equal(uploads().length,1,'the image event cannot mutate the active draw');
  assert.equal(uploads()[0].at(-1).length,512*512*4);
  texture.bind({});texture.bind({});
  assert.equal(uploads().length,2);
  assert.equal(uploads()[1].at(-1),image);
  assert(texture.loaded);
  texture.dispose();texture.dispose();
  assert(!texture.loaded);
  assert.equal(events.filter(e=>e[0]==='deleteTexture').length,1);
});

test('the portable and instanced renderers agree on solid, edge and sun ranges',()=>{
  const batches=['palm','kneeBed','grassBed'].flatMap(name=>[0,1,2].map(lod=>({
    mesh:plantMesh(name,lod),lod,placements:[new Float32Array(8),new Float32Array(8)]
  }))).filter(b=>b.mesh);
  const stream=foliageStream(4096);
  for(const range of [0,1,2]){
    const need=batches.reduce((n,{mesh,lod})=>n+2*(range===2?mesh.indices.length-mesh.solid:
      range===1&&lod?mesh.solid:mesh.indices.length),0);
    let total=0;
    stream.write(batches,(points,indices,roots)=>{
      assert.equal(points.byteLength/plantStride,roots.length/8);
      total+=indices.length;
      for(const index of indices){
        assert(index<points.byteLength/plantStride);
        if(range===2)assert(points[index*plantStride+19]>=64);
      }
    },range);
    assert.equal(need,total);
  }
});

test('software mask borders retain coverage at leaf tips and wrap the trunk seam',()=>{
  function sample(texture,u,v,depth=1,fade=false){
    const iz=1/depth;
    const q={texture,xy:[0,0,2,0,2,2,0,2],iz:Array(4).fill(iz),foliage:true,nearFade:fade,
      uv:[u,v,u,v,u,v,u,v].map(t=>t*iz)};
    const screen=new Uint32Array(4).fill(0xff303030),z=new Float32Array(4);
    for(const j of [1,2])textureTriangle(q,j,2,2,z,screen);
    assert(screen.every(p=>p===screen[0]));
    return screen[0]>>>0;
  }
  const texture={pixels:new Uint32Array([0xff000000,0xff808080,0xffff0000,0xff00ff00]),w:2,h:2};
  const wrap={...texture};
  cushionLeaf(texture);cushionLeaf(wrap,true);
  assert.equal(sample(texture,0,0),0xff000000);
  assert.equal(sample(texture,1,1),0xff00ff00);
  assert.equal(sample(wrap,0,.25),0xff404040);
  assert.equal(sample(wrap,1,.25),sample(wrap,0,.25));
  assert.equal(sample(wrap,1.25,.25),sample(wrap,.25,1.25));
  assert.equal(sample(texture,1,1,.28,true),0xff303030);
  assert.equal(sample(texture,1,1,1.6,true),0xff00ff00);
  assert.notEqual(sample(texture,1,1,.7,true),0xff303030);
});
