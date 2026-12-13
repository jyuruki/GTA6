import assert from 'node:assert/strict';
import test from 'node:test';
import {buildCivicVenue} from '../civic-venues.js';
import {geometry} from '../interior.js';
import {marketPlan} from '../market-floor.js';
import {fittingBounds,fittingBuffers} from '../room-fittings.js';
import {fittingCover} from '../room-visibility.js';
import {bakeRoomLighting,windowMap} from '../room-lighting.js';
import {studioMesh} from '../studio-mesh.js';
import produce from '../studio-market.js';
import furniture from '../studio-mercado.js';

function store(id,live=true){
  return buildCivicVenue('grocery',geometry(false,live),(width,height)=>({width,height}),
    {id,name:id==='palmmarket'?'Palm Grove Market':'Harbor Fresh Grocery'});
}
const scene=store('palmmarket');
const plan=marketPlan.placements.filter(p=>!p.stock);
const valid=v=>Number.isFinite(v);
test('both stores have full department displays, one filtered sheet of labels and an art-free floor plan',()=>{
  assert.deepEqual(new Set(plan.map(p=>p.model)),new Set(Object.keys(furniture)));
  const stock=marketPlan.placements.filter(p=>p.stock);
  assert.equal(Object.keys(furniture).length,29);
  assert.equal(marketPlan.placements.length,120);
  for(const {model} of stock)assert(produce[model]);
  for(const [key,asset] of Object.entries(furniture)){
    const pieces=studioMesh(asset);
    assert(pieces.some(p=>p.bone===0),key);
    for(const {vertices,faces,occlusion} of pieces){
      if(occlusion)assert.equal(occlusion.length,vertices.length);
      assert(vertices.every(p=>p.every(valid)));
      for(const f of faces){
        assert.match(asset.palette[f.slot]||f.slot,/^#[a-f0-9]{6}$/i);
        assert([3,4].includes(f.ids.length)&&new Set(f.ids).size===f.ids.length);
        assert(f.ids.every(i=>vertices[i]));
      }
    }
  }
  const planOnly=store('palmmarket',false);
  assert(!planOnly.fittings);
  const harbor=store('gellhornmarket');
  assert.notDeepEqual(scene.fittings[0].shape.layers[0].faces.map(f=>f.color),
    harbor.fittings[0].shape.layers[0].faces.map(f=>f.color));
  for(const room of [scene,harbor]){
    assert.deepEqual(room.obstacles,planOnly.obstacles);
    assert.equal(room.fittings.length,plan.length);
    assert.equal(room.nodes.length,7);
    assert.equal(new Set(room.faces.map(f=>f.display).filter(Boolean)).size,stock.length);
    const sheets=room.faces.filter(f=>f.tex?.width===1024&&f.tex.height===1024);
    assert.equal(new Set(sheets.map(f=>f.tex)).size,1);
    assert.equal(sheets.length,marketPlan.signs.length*4);
    for(const f of sheets)for(const uv of f.uv)assert(uv.every(v=>v>0&&v<1));
    const light=bakeRoomLighting(room);
    assert.deepEqual(light.uv.slice(0,2),[-11.2,-8.2]);
    const {pixels,size}=windowMap(room.daylight);
    assert.equal(size,256);
    for(let i=0;i<4;i++){
      const count=pixels.filter((v,k)=>k%4===i&&v>100).length;
      assert(count>700&&count<size*size*.4);
    }
    // Exclude only solid long wall panels. Never cover the public opening.
    for(const panel of room.panels){
      if(panel.w>panel.d){
        assert(Math.abs(panel.z)-panel.d/2<7.84-.015);
        if(panel.z>0&&panel.low<2.8)assert(Math.abs(panel.x)-panel.w/2>=1.599);
      }else assert(Math.abs(panel.x)-panel.w/2<10.84-.015);
    }
  }
});

test('full shop counters share static 16-bit buffers with valid subranges',()=>{
  const batches=[...fittingBuffers(scene.fittings,true)];
  assert(batches.length<=3);
  const drawn=scene.fittings.reduce((total,p)=>p.shape.layers.reduce((n,layer)=>
    layer.faces.reduce((sum,f)=>sum+3*(f.ids.length-2),n),total),0);
  let submitted=0;
  for(const {parts,vertices,indices,count} of batches){
    assert(indices instanceof Uint16Array);
    assert(vertices.length/20<=65535);
    assert.equal(indices.length,count);
    let prev=0;
    const coords=new Float32Array(vertices.buffer,vertices.byteOffset,vertices.byteLength/4);
    for(const {bounds,start,end} of parts){
      assert.equal(start,prev);
      for(let i=start;i<end;i++){
        const n=indices[i];
        for(let j=0;j<3;j++){
          const v=coords[n*5+j];
          assert(v>=bounds[j]-.00001&&v<=bounds[j+3]+.00001);
        }
      }
      prev=end;
    }
    assert.equal(prev,count);
    submitted+=count;
  }
  assert.equal(drawn,submitted);
});

function blocked(box,eye,screens,near){
  // Independent reference. Intersect the eight bounding rays with the
  // same rectangle, checking every corner directly in metres.
  return screens.some(([a,offset,l,b,r,t])=>{
    if(Math.abs(offset-eye[a])<=near+.025)return false;
    for(let j=0;j<8;j++){
      const p=[box[j&1?0:3],box[j&2?1:4],box[j&4?2:5]];
      const at=(offset-eye[a])/(p[a]-eye[a]);
      if(!(at>0&&at<1))return false;
      const u=eye[2-a]+at*(p[2-a]-eye[2-a]);
      const v=eye[1]+at*(p[1]-eye[1]);
      if(u<l||u>r||v<b||v>t)return false;
    }
    return true;
  });
}

test('the fast shelf test only hides boxes behind a single solid panel, even near an endcap',()=>{
  const bounds=scene.fittings.map(fittingBounds);
  let skips=0;
  for(let j=0;j<400;j++){
    const eye=[Math.cos(j*1.17)*10.3,1.405+.806*Math.sin(j*.991),7.47*Math.sin(j*2.71)];
    const near=.24*Math.hypot(1,.87,.41+j%11*.14);
    const c=Math.cos(j*.732),s=Math.sin(j*.732);
    const room={x:2405.771,y:.14,z:-3552.8,c,s,scene};
    const cover=fittingCover(room,room.x+eye[0]*c-eye[2]*s,room.y+eye[1],
      room.z+eye[0]*s+eye[2]*c,near);
    for(const box of bounds){
      if(!cover(box))continue;
      assert(blocked(box,eye,scene.screens,near));
      skips++;
    }
  }
  assert(skips>1200);
});

// Check the authored panel extents against the actual exported structure.
// Shoot short rays in both directions from an inset grid on each panel.
test('the opaque panels used for hiding stock sit inside solid Blender parts',()=>{
  const objects=scene.fittings.map(item=>{
    const layer=item.shape.layers.find(l=>l.range===Infinity);
    const points=layer.points.map(([x,y,z])=>[x+item.x,y,z+item.z]);
    const tris=[];
    for(const {ids} of layer.faces)for(let i=1;i<ids.length-1;i++){
      tris.push([points[ids[0]],points[ids[i]],points[ids[i+1]]]);
    }
    return {bounds:fittingBounds(item),tris};
  });
  for(const [a,offset,l,b,r,t] of scene.screens){
    const u=2-a;
    const tris=objects.filter(({bounds:v})=>v[a]<=offset&&v[a+3]>=offset&&v[u+3]>=r&&
      v[u]<=l&&v[1]<=b&&v[4]>=t).flatMap(o=>o.tris);
    assert(tris.length);
    for(let i=0;i<=10;i++)for(let j=0;j<=6;j++){
      const x=l+i*(r-l)/10,y=b+j*(t-b)/6;
      let lo=false,hi=false;
      for(const [p,q,s] of tris){
        const dx=q[u]-p[u],dy=q[1]-p[1],du=s[u]-p[u],dv=s[1]-p[1],det=dx*dv-dy*du;
        if(Math.abs(det)<1e-10)continue;
        const f=((x-p[u])*dv-(y-p[1])*du)/det,g=(dx*(y-p[1])-dy*(x-p[u]))/det;
        if(f<-.00001||g<-.00001||f+g>1.00001)continue;
        const z=p[a]+(q[a]-p[a])*f+(s[a]-p[a])*g-offset;
        if(z<-.001)lo=true;
        if(z>.001)hi=true;
        if(lo&&hi)break;
      }
      assert(lo&&hi,[a,offset,x,y,lo,hi].join(' / '));
    }
  }
});
