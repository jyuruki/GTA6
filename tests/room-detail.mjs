import test from 'node:test';
import assert from 'node:assert/strict';
import {wallVisibility} from '../wall-visibility.js';
import {hiddenResident,boundsOf,inFrustum,localFrustum,worldBounds} from '../room-visibility.js';
import {filteredPixel,textureLevel,textureTriangle} from '../room-filter.js';
import {packDisplay} from '../room-mesh.js';
import {geometry} from '../interior.js';
import {airportCampus} from '../airport-campus.js';

const bitmap=(w,h,pixel)=>({w,h,pixels:Uint32Array.from({length:w*h},(_,i)=>pixel(i%w,Math.floor(i/w)))});

test('trilinear filtering averages alternating detail and keeps both edges on odd-sized boards',()=>{
  for(const size of [128,129,192]){
    const image=bitmap(size,size,(x,y)=>(x+y)%2?0xff103264:0xffceb2f0);
    assert.equal(filteredPixel(image,0,0,.35)>>>0,0xffceb2f0);
    assert.equal(filteredPixel(image,1/size,.5/size,.67)>>>0,0xff6f72aa);
    assert.equal(textureLevel(image,21).pixels[0],0xff6f72aa);
    const levels=image.levels.length;
    for(let i=0;i<45;i++){
      const sample=filteredPixel(image,.06+.02*i,.43+.0007*i,19)>>>0;
      if(size%2===0)assert.equal(sample,0xff6f72aa);
    }
    assert.equal(image.levels.length,levels);
  }
  const odd=bitmap(5,3,(x,y)=>x===4||y===2?0xffffffff:0xff000000);
  assert.equal(textureLevel(odd,8).pixels[0],0xff777777);
  const single=bitmap(1,1,()=>0xffe89232);
  assert.equal(filteredPixel(single,-1,2,1000)>>>0,0xffe89232);
});

test('a receding tile uses multiple levels with no holes or colour flicker along the shared diagonal',()=>{
  const w=90,h=54,z=new Float32Array(w*h),colors=new Uint32Array(w*h);
  const poly={xy:[0,0,w,0,w,h,0,h],iz:[.15,.15,1,1],texture:bitmap(64,64,(x,y)=>(x+y)%2?0xffffffff:0xff000000)};
  let low=255,high=0,top=0;
  for(let i=0;i<8;i++){
    z.fill(0);colors.fill(0);
    const shift=i/512;
    poly.uv=[shift*.15,0,(1+shift)*.15,0,1+shift,1,shift,1];
    for(const j of [1,2])textureTriangle(poly,j,w,h,z,colors);
    assert(z.every(v=>v>0&&v<1));
    for(let x=1;x<w-1;x++){
      top=Math.max(top,Math.abs((colors[x]&255)-128));
      const near=colors[(h-1)*w+x]&255;
      low=Math.min(low,near);high=Math.max(high,near);
    }
  }
  assert(top<=1);
  assert(high-low>72);
  const foreground=bitmap(3,2,()=>0);
  const original=colors.slice();
  textureTriangle({...poly,texture:foreground,iz:[2,2,2,2]},1,w,h,z,colors);
  assert.deepEqual(colors,original);
});

test('packed static room triangles preserve texture coordinates and colour through the indexer',()=>{
  const data=Array(8).fill([0,1,2,1,2,3]).flat().flatMap(i=>[i&1,i>>1,0,1,.6,.3,1,(i&1)*.37,(i>>1)*.82]);
  const {vertices,indices}=packDisplay(data);
  const uv=new Uint16Array(vertices.buffer,vertices.byteOffset,vertices.byteLength/2);
  assert.equal(vertices.byteLength,80);
  assert.equal(indices.length,48);
  for(const [k,v] of indices.entries())for(let i=0;i<2;i++)
    assert(Math.abs(uv[v*10+8+i]/65535-data[k*9+7+i])<.00001);
});

test('rotated local bounds never reject any corner inside a camera at large coordinates',()=>{
  const view=[1,0,0,0,0,1,0,0,0,0,-1.01,-1,0,0,-.22,0];
  const eye=[12417.87,2.4,-8514.66];
  let visible=0,rejected=0;
  for(let i=0;i<45;i++){
    const a=i*.19,c=Math.cos(a),s=Math.sin(a);
    const room={x:eye[0]+.2,y:eye[1]-.2,z:eye[2]+.7,c,s};
    const planes=localFrustum(view,room,eye);
    for(let j=-12;j<=12;j++)for(let k=-10;k<=10;k++){
      const pts=[0,1,2,3,4,5,6,7].map(m=>[j+(m&1),-.3+((m>>1)&1),k+(m>>2)]);
      const inside=pts.some(([u,v,w])=>{
        const x=c*u-s*w+.2,y=v-.2,z=s*u+c*w+.7;
        return Math.abs(x)<=-z&&Math.abs(y)<=-z&&Math.abs(-1.01*z-.22)<=-z;
      });
      const seen=inFrustum(boundsOf(pts),planes);
      if(inside){visible++;assert(seen)}
      if(!seen)rejected++;
    }
  }
  assert(visible>5500&&rejected>11000);
});

test('only explicitly moving terminal geometry can change after the static upload',()=>{
  for(const section of airportCampus().sections){
    const scene=section.build(geometry(false,true),(width,height)=>({width,height}));
    assert(scene.batchStatic);
    const faces=[...scene.walls,...scene.faces];
    const still=faces.filter(f=>!f.moving);
    const moving=faces.filter(f=>f.moving);
    const snapshot=list=>JSON.stringify(list.map(f=>[f.pts,f.col]));
    const fixture=snapshot(still),start=snapshot(moving);
    for(const t of [0,.25,1.05,3.77,22.93])scene.animate(t,{x:0,z:0});
    assert.equal(snapshot(still)===fixture,true,section.id);
    if(['entry','transfer'].includes(section.id))assert.notEqual(snapshot(moving),start);
  }
});

test('a solid panel covers a complete group while an open door, a window and near clip stay clear',()=>{
  const scene=geometry(false,true);
  scene.wall(-5,2,0,6,4,.14,'#746954');
  scene.wall(5,2,0,6,4,.14,'#746954');
  scene.wall(0,3.6,0,4,.8,.14,'#746954');
  scene.wall(0,1.5,0,4,3,.04,'rgba(173,201,204,0.14)');
  scene.batchStatic=true;
  const room={scene,x:3751,y:.14,z:-5437,c:0,s:1};
  const view=wallVisibility([]);
  const eye={x:room.x-3,y:1.8,z:room.z};
  const hidden=view(eye,null,1.6,[room]);
  assert(hidden);
  const blocked=worldBounds(room,[10,.1,-5,13,2.2,-4.9]);
  const door=worldBounds(room,[-.9,.1,-5,.9,1.9,-4.9]);
  assert(hidden(...blocked));
  assert(!hidden(...door));
  assert(!hidden(...worldBounds(room,[3,0,-5,8,2,-4.9])));
  assert(hiddenResident(hidden,{indoorSite:'airport',x:room.x+5,z:room.z+10,pose:'talk'},.14));
  assert(!hiddenResident(hidden,{indoorSite:'airport',x:room.x+5,z:room.z,pose:'talk'},.14));
  assert(!view({...eye,x:room.x-.02},null,1.6,[room]));
  assert(!view({...eye,streetClip:{}},null,1.6,[room]));
});
