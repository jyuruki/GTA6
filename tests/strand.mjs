import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildStateWorld,stateTerrainCell} from '../state-world.js';
import {createCollisionWorld} from '../physics.js';
import {plantInstance,plantLevel,plantMesh} from '../grove-models.js';
import {sandContacts} from '../strand-light.js';
import {duneTile,duneField,duneShade,drawStrand,waterline,promenade,shoreCover,shoreHeight,strand} from '../strand.js';
import {sandSampler,sandFace,beachBrush} from '../canvas-strand.js';

const near=(a,b,tolerance=1e-8)=>assert(Math.abs(a-b)<tolerance,a+' vs '+b);
const {top,bottom}=strand;
const mesh={quad(){},tri(){},box(){},cyl(){},water(){}};
let state;
const getWorld=()=>state??=buildStateWorld(mesh);

test('feet and wheels read both halves of every four-metre cross section to sub-millimetre precision',()=>{
  let probes=0,area=0,grade=0,peak=0,banks=0;
  const inside=[[.25,.25],[.5,.25],[.25,.5],[.01,.02],[.02,.96],[.75,.18],[.002,.54],[.64,.354]];
  drawStrand({tri(a,b,c,color,tag,normal,field,contact,bones,ink){
    assert.match(color,/^#[0-9a-f]{6}$/);
    if(tag===203){
      banks++;
      for(const p of [a,b,c])near(p[0],waterline(p[2]));
      assert(Math.min(a[1],b[1],c[1])<-.62&&Math.max(a[1],b[1],c[1])>=-.62);
      return;
    }
    assert.equal(tag,202);
    const x=b[0]-a[0],z=b[2]-a[2],u=c[0]-a[0],v=c[2]-a[2];
    const r=b[1]-a[1],s=c[1]-a[1],det=z*u-x*v;
    assert(det>0);
    area+=det*.5;
    grade=Math.max(grade,Math.hypot(s*z-r*v,r*u-s*x)/det);
    assert(normal[1]>.83);
    for(const n of field)near(Math.hypot(...n),1);
    for(const p of ink)assert(p.length===3&&p.every(v=>v>=0&&v<=1));
    for(const p of [a,b,c]){
      peak=Math.max(peak,p[1]);
      if(p[2]===top||p[2]===bottom)near(p[1],-.038);
      assert(p[1]>=-.62);
    }
    for(const [s,t] of inside){
      const [x,h,z]=a.map((p,i)=>p*(1-s-t)+s*b[i]+t*c[i]);
      near(h,shoreHeight(x,z));
      assert.equal(shoreCover(x,z),'sand');
      probes++;
    }
  }});
  near(area,198769.775,.001);
  assert(grade<.54&&peak>2.6&&peak<2.7);
  assert(banks>0&&banks<34);
  assert.equal(probes,156176);
});

test('the harbour, chart and beach agree through the surf and over both joins',()=>{
  const w=getWorld(),m=w.coastMask,{width,depth}=stateTerrainCell;
  let samples=0;
  for(let j=0;j<m.height;j++){
    const z=w.bounds.minZ+(j+.5)*depth;
    if(z<top||z>bottom)continue;
    for(let i=0;i<m.width;i++){
      const x=w.bounds.minX+(i+.5)*width;
      const type=shoreCover(x,z);
      if(!type)continue;
      assert.equal(m.data[i+j*m.width],type==='water'?0:3);
      assert.equal(w.terrain(x,z),type);
      samples++;
    }
  }
  assert(samples>1500);
  for(let z=top;z<=bottom;z+=.125){
    const west=promenade(z),east=waterline(z);
    assert(east>west+195);
    assert.equal(shoreHeight(west-.001,z),undefined);
    assert.equal(shoreHeight(east+.001,z),undefined);
    assert.equal(w.terrain(east-.001,z),'sand');
    assert.equal(w.terrain(east+.001,z),'water');
    if(z>top+30&&z<bottom-33)near(shoreHeight(east,z),-.62);
    if(Math.abs(z-488.495)<10)continue;
    near(w.walkHeightAt(east-.001,z),shoreHeight(east-.001,z));
    assert.equal(w.ground(east-.001,z),'land');
    assert.equal(w.ground(east+.001,z),'water');
  }
  for(const z of [top-.001,bottom+.001])assert.equal(shoreCover(5780,z),undefined);
});

test('all eight entrances stay clear, including the level spur to Palm Court Landing',()=>{
  const w=getWorld(),spatial=createCollisionWorld(w);
  assert.equal(strand.crossings.length,8);
  for(const k of strand.crossings.keys()){
    let prev;
    const ferry=strand.crossings[k][1]===0;
    for(let u=0;u<=138;u+=.125){
      const {x,z,y}=strand.crossing(k,u);
      assert.equal(w.ground(x,z),'land');
      assert.equal(w.surface(x,z),ferry?'paved':'sand');
      assert(!spatial.hit({x,z},.4));
      near(w.heightAt(x,z),ferry?.09:y);
      if(prev!=null)assert(Math.abs(y-prev)<.125*.009);
      prev=y;
    }
  }
  const z=488.495,x=waterline(z)+1;
  assert.equal(w.terrain(x,z),'water');
  assert.equal(w.ground(x,z),'land');
  assert(w.heightAt(x,z)>.1);
});

test('the baked grain and bubble tile wraps at negative coordinates and across mip transitions',()=>{
  const file=readFileSync(new URL(strand.texture));
  assert.match(strand.texture,/strand-[a-f0-9]{12}\.png$/);
  assert.equal(file.readUInt16BE(24),0x0806); // 8-bit RGBA. The alpha contains the foam cells.
  assert.equal(file.readUInt32BE(16),512);assert.equal(file.readUInt32BE(20),512);
  const bytes=new Uint8ClampedArray(8*8*4);
  for(let k=0;k<64;k++)bytes.set([129,128,128,k%2?255:0],k*4);
  const sample=sandSampler(bytes,8);
  near(sample(.0625,.0625,1,0),0);
  near(sample(-.0625,.0625,1,0),1);
  for(const span of [0,.125,.25,.375,.5,1,2]){
    near(sample(1.873,-6,0,span),129/255);
    near(sample(-.184,-.97,1,span),sample(.816,.03,1,span));
    near(sample(-.184,-.97,1,span+1e-10),sample(-.184,-.97,1,span));
    if(span>=.25)near(sample(-.184,-.97,1,span),128/255);
  }
});

test('Canvas projects colour from the original triangle and fades at sea level',()=>{
  const p=[[0,0,0],[0,0,1],[1,0,0]],field=p.map(()=>[0,1,0]);
  let i=0;
  const face=sandFace(p,field,p.map(()=>[0,0,.5]),()=>i++);
  const earth={axis:{x:0,z:0,a:0,b:0,c:0,d:1,e:1,f:0},scale:.001};
  const brush=y=>beachBrush({cam:{y},w:100,h:100,forward:[0,0,1],up:[0,0,0],
    right:[1,0,0],lens:20},face,earth,null,c=>[240,240<<8,240<<16][c.id],1,1,[180,200,220]);
  const daylight=brush(.18);
  assert.equal(daylight(50,50,1)&255,240);
  assert.equal(daylight(55,45,1)>>>0,0xff3c3c78);
  assert.equal(daylight(50,30,1)>>>8&255,240);
  assert.equal(daylight(70,50,1)>>>16&255,240);
  assert.equal(brush(-.62)(50,50,1)>>>24,0);
  assert.equal(brush(-.31)(50,50,1)>>>24,255);
});

function dunes(size){
  const plants=[];
  for(let i=Math.floor(5630/size);i<=Math.floor(5790/size);i++){
    for(let j=Math.floor(top/size);j<=Math.floor(bottom/size);j++){
      for(const p of duneTile(i,j,size)){
        assert.equal(Math.floor(p.x/size),i);
        assert.equal(Math.floor(p.z/size),j);
        plants.push(p);
      }
    }
  }
  return plants.sort((a,b)=>a.z-b.z||a.x-b.x);
}

test('colonies follow the painted sand triangles and respect eight winding approaches',()=>{
  const allocations=dunes(192);
  assert.deepEqual(dunes(61),allocations);
  assert.equal(allocations.length,1946);
  assert.deepEqual([...new Set(allocations.map(p=>p.kind))].sort(),['firewheel','grape','oats','vine']);
  for(let k=0;k<allocations.length;k++){
    const p=allocations[k],u=p.x-promenade(p.z),site={};
    near(p.y,shoreHeight(p.x,p.z,site));
    assert(site.oats>=.131&&site.lane<.653&&p.y>.12);
    for(const i of strand.crossings.keys()){
      const reach=2.6*p.size*.47;
      for(const s of [-1,-.5,0,.5,1]){
        const {z}=strand.crossing(i,u+reach*s);
        assert(Math.abs(z-p.z)>reach+(i===5?8:5));
      }
    }
    for(let m=k-1;m>=0;m--){
      const q=allocations[m];
      if(p.z-q.z>=1)break;
      assert(Math.hypot(p.x-q.x,p.z-q.z)>=.164*(q.size+p.size));
    }
  }
  // Confirm that the public stream actually submits each root at its
  // surveyed elevation and never keeps duplicate distant copies.
  const world=getWorld(),set=new Set(allocations),seen=new Set();
  const sample={...mesh,material(){},street(){},talus(){},plant(p){
    if(set.has(p)){assert(!seen.has(p));seen.add(p)}
    return true;
  }};
  for(let j=-1;j<=4;j++){
    world.drawSceneryTile(sample,29,j,0);
    world.drawSceneryTile(sample,29,j,1);
  }
  assert.equal(seen.size,allocations.length);
});

test('both coastal meshes use the sand gradient and stay inside the renderer bounds',()=>{
  const meshes=new Map();
  let vertices=0;
  for(const p of dunes(192)){
    const item=plantInstance(p);
    const [x,y,z,s,c,q,k,m]=item.root;
    near(k+2,p.dx,1.3e-7);near(m,p.dz,1.3e-7);
    const t=item.detail;
    assert.deepEqual([t-.1,t+.84,1.26*t,t+.1,t-.1].map(d=>plantLevel(item,d)),[0,0,1,1,0]);
    for(const lod of [0,1]){
      const key=item.name+lod;
      if(!meshes.has(key))meshes.set(key,plantMesh(item.name,lod));
      const data=meshes.get(key).vertices;
      let minimum=Infinity;
      for(let off=0;off<data.length;off+=24){
        const [a,b,d]=new Float32Array(data.buffer,off,3);
        const dx=s*(a*c-d*q),dz=s*(a*q+d*c);
        const lift=b*s+(k+2)*dx+m*dz;
        assert(dx*dx+dz*dz+(lift-.81*s)**2<=item.radius**2);
        const h=y+lift-shoreHeight(x+dx,z+dz);
        minimum=Math.min(minimum,h);
        if(!lod&&b<0)assert(h<=0,p.kind+' detached stem');
        vertices++;
      }
      assert(minimum<.006,p.kind+' hovering on LOD '+lod);
    }
  }
  assert(vertices>530000);
});

test('the contact field fades to zero outside the dunes and stays clear on every crossing',()=>{
  const {map,width,height}=duneField();
  assert.deepEqual([width,height,map.byteLength],[256,2048,524288]);
  for(const p of dunes(192))assert(duneShade(p.x,p.z)>.16);
  for(const i of strand.crossings.keys()){
    for(let u=0;u<147;u+=.25){
      const {x,z}=strand.crossing(i,u);
      for(let t=-4;t<=4;t+=.5)assert.equal(duneShade(x,z+t),0);
    }
  }
  for(let i=0;i<width;i++)assert.equal(map[i]+map[map.length-1-i],0);
  for(let j=0;j<height;j++)assert.equal(map[j*width]+map[(j+1)*width-1],0);
});

test('sand contact textures reuse the portrait slot and respect the WebGL texture limit',()=>{
  for(const side of [512,1024,2048,4096]){
    const bound=[],uploads=[],released=[];
    const gl={TEXTURE4:4,TEXTURE0:0,createTexture:()=>({}),getParameter:()=>side,
      activeTexture:i=>bound.push(i),texImage2D:(a,b,c,w,h)=>uploads.push([w,h]),
      generateMipmap(){},bindTexture(){},texParameteri(){},uniform1i:(u,k)=>assert.equal(k,4),
      deleteTexture:t=>released.push(t)};
    const t=sandContacts(gl);
    assert.deepEqual(uploads,[]);
    t.bind({});t.bind({});t.dispose();t.dispose();
    const max=Math.min(side,2048);
    assert.deepEqual(uploads,[[max/8,max]]);
    assert.deepEqual(bound,[4,0,4,0]);
    assert.equal(released.length,1);
  }
});
