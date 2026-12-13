import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {buildStateWorld} from '../state-world.js';
import {firstCut} from '../escarpment.js';
import {trailSide} from '../trail-width.js';
import {groundPlant,rootPlate} from '../root-slope.js';
import {plantInstance} from '../grove-models.js';
import {stoneAtlas} from '../strata-light.js';
import {mineralSampler,reliefAxes} from '../canvas-strata.js';

const faces=[];
const world=buildStateWorld({quad(){},tri(){},water(){},cyl(){},box(){},
  terrainTri(a,b,c,tint,tag,n,field,contact,rig,ink){
    if(ink)faces.push({a,b,c,tint,tag,n,field,ink});
  }
});

test('the four Blender uplifts are consistently wound and watertight up to the survey perimeter',()=>{
  const vertices=new Map(),edges=new Map(),counts=new Map();
  function edge(a,b){
    for(const p of [a,b])if(!vertices.has(p))vertices.set(p,vertices.size+1);
    const i=vertices.get(a),j=vertices.get(b);
    assert(!edges.has(i*65536+j));
    edges.set(i*65536+j,[a,b]);
  }
  let area=0,granite=0,sandstone=0,shaded=0,tread=0,max=0;
  for(const {a,b,c,tag,n,field,ink} of faces){
    const det=(c[0]-a[0])*(b[2]-a[2])-(b[0]-a[0])*(c[2]-a[2]);
    assert(det>1e-6&&n[1]>0);
    area+=det*.5;
    edge(a,b);edge(b,c);edge(c,a);
    for(const v of field||[n])assert(Math.abs(Math.hypot(...v)-1)<1e-5&&v[1]>0);
    if(ink[0][2]>.035)sandstone++;else granite++;
    if(ink.some(v=>v[0]<.75))shaded++;
    const walk=tag===37&&ink.some(v=>v[1]===0);
    if(walk)tread++;
    const x=(a[0]+b[0]+c[0])/3,z=(a[2]+b[2]+c[2])/3;
    // At sea level the outer vertices meet the flat chart exactly.
    // Account for its two extra centimetres below the survey skin.
    const elevation=p=>{
      if(p[1]!==-.038)return p[1];
      assert(world.landHeightAt(p[0],p[2])<1e-7);
      return -.018;
    };
    const y=(elevation(a)+elevation(b)+elevation(c))/3;
    const delta=world.landHeightAt(x,z)-y;
    assert(delta>=-.00001&&delta<=.01801);
    if(walk)max=Math.max(max,Math.abs(delta));
  }
  assert(granite>30000&&sandstone>5000&&shaded>3000&&tread>8000);
  assert(max<.00001);
  let boundary=0;
  for(const [a,b] of edges.values()){
    if(edges.has(vertices.get(b)*65536+vertices.get(a)))continue;
    assert(Math.abs(Math.hypot(a[0]-b[0],a[2]-b[2])-20.5)<1e-6);
    assert(a[0]===b[0]||a[2]===b[2]);
    for(const p of [a,b])counts.set(p,(counts.get(p)||0)+1);
    boundary++;
  }
  assert(boundary>600);
  for(const count of counts.values())assert(count===2||count===4);
  assert(area>2600000&&Math.abs(area/(20.5**2)-Math.round(area/(20.5**2)))<.0001);
});

test('155,610 trail probes meet the Blender tread including the insides of all switchbacks',()=>{
  const pt=(p,s)=>[p.x+trailSide(p,s)*p.ox,p.z+trailSide(p,s)*p.oz];
  let count=0,center=0,worst=0,gap=0,narrow=0;
  for(const trail of world.trails){
    const {points}=trail;
    for(let i=firstCut(trail.id)+1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      if(b.innerLeft||b.innerRight)narrow++;
      for(const s of [-1,1]){
        const [x,z]=pt(b,s);
        assert(Math.hypot(x-b.x,z-b.z)>.66);
      }
      for(const s of [-1,0]){
        const v=[pt(a,s),pt(a,s+1),pt(b,s+1),pt(b,s)];
        for(const f of [0,.17,.5,.79,1])for(const d of [0,.03,.18,.5,.8,.99,1]){
          const weights=d>=f?[1-d,d-f,f,0]:[1-f,0,d,f-d];
          const component=k=>v.reduce((sum,p,j)=>sum+p[k]*weights[j],0);
          const x=component(0),z=component(1),grade=a.y+f*(b.y-a.y);
          const error=Math.abs(world.landHeightAt(x,z)-grade);
          worst=Math.max(worst,error);
          if(!s&&!d)center=Math.max(center,error);
          if(d>.04&&d<.98)gap=Math.max(gap,Math.abs(world.heightAt(x,z)-grade));
          count++;
        }
      }
    }
  }
  assert.equal(count,155610);
  assert(narrow>6);
  assert(center<.00022&&worst<.003&&gap<.0006,JSON.stringify({center,worst,gap}));
});

test('a rock slot, grassy bank and tree base keep their own surface contacts',()=>{
  const h=(x,z)=>30+.15*x-.34*z;
  assert(Math.abs(rootPlate(h,7,3,h(7,3),.45)-Math.hypot(.15,.34))<1e-6);
  assert.equal(groundPlant(x=>30-4*x,{x:0,z:0,y:30,size:1.4,kind:'fern'}),undefined);
  const fern=groundPlant(h,{x:0,z:0,y:30,size:1.4,kind:'fern',a:.3});
  const plant=plantInstance(fern);
  assert(plant.root[1]<29.9&&plant.root[1]>29.7);
  const tree={x:12,z:-5300,baseY:345,h:13,buried:.33,kind:'pine',phase:1.8};
  assert(Math.abs(plantInstance(tree).root[1]-344.67)<1e-4);
  assert.equal(tree.baseY,345);
});

test('the fallback projects the filtered strike pattern upright on both cliff axes',()=>{
  const n=128,data=new Uint8Array(n*n*4);
  for(let i=0;i<n*n;i++){
    data[i*4]=i%2?32:224;data[i*4+1]=128;data[i*4+2]=128;
  }
  const read=mineralSampler(data,n);
  assert.equal(read(9,3,140,.04),1);
  for(const k of [-1200,-9,.3,1032])for(const f of [.001,.07,.16,.8,4]){
    const t=read(k,19,22,f);
    assert(Number.isFinite(t)&&Math.abs(t-read(k+1e-7,19,22,f))<.0001);
  }
  const axes=reliefAxes({cam:{x:22,y:182,z:-3940},forward:[0,0,-1],up:[0,1,0],right:[1,0,0],lens:720},()=>1,read);
  assert.equal(axes.east.read,read);
  assert.equal(axes.east.d,1);assert.equal(axes.north.d,1);
  assert.equal(axes.shelf.d,0);
  assert.equal(axes.east.x,-3940);
  assert.equal(axes.north.x,22);
});

test('the rock image is loaded once, shares unit 3 and can be cancelled or missing',async()=>{
  const image=readFileSync(new URL(world.ridgeTexture));
  assert.equal(image.readUInt32BE(16),512);assert.equal(image.readUInt32BE(20),512);
  const events=[];
  const gl={MAX_TEXTURE_SIZE:1,TEXTURE3:3,TEXTURE_2D:2,
    getParameter:()=>4096,createTexture:()=>1,bindTexture(){},
    texParameteri(){},texImage2D(...args){events.push(args.length)},
    generateMipmap(){events.push('mips')},activeTexture(t){events.push(t)},
    uniform1i(id,u){assert.equal(u,3)},pixelStorei(){},deleteTexture(){events.push('free')}};
  const u={uArtwork:9},pic={naturalWidth:512,naturalHeight:512};
  const first=stoneAtlas(gl,null,world.ridgeTexture,()=>pic);
  first.dispose();assert.equal(await first.ready,false);assert.equal(pic.onload,null);
  const next=stoneAtlas(gl,null,world.ridgeTexture,()=>pic);
  pic.onerror();assert.equal(await next.ready,false);
  next.bind(u);next.dispose();assert(!next.loaded);
  const last=stoneAtlas(gl,null,world.ridgeTexture,()=>pic);
  pic.onload();assert(await last.ready);
  last.bind(u);last.bind(u);
  assert(last.loaded);
  last.dispose();last.dispose();
  assert.deepEqual(events,[9,'free',9,3,'free',9,3,6,'mips',3,'free']);
});

test('the unsculpted approaches flow into the first embedded treads without a raised lip',()=>{
  let samples=0,approaches=0;
  for(const trail of world.trails){
    const first=firstCut(trail.id);
    if(!Number.isFinite(first))continue;
    approaches++;
    for(let i=1;i<=first;i++){
      const a=trail.points[i-1],b=trail.points[i];
      const count=Math.ceil((b.s-a.s)/.24);
      for(let j=0;j<=count;j++){
        const value=k=>a[k]+(b[k]-a[k])*j/count;
        for(const d of [-1,-.5,0,.5,1]){
          const x=value('x')+d*value('ox'),z=value('z')+d*value('oz');
          assert(world.landHeightAt(x,z)<=value('y')+.00025,trail.id+' approach '+i);
          samples++;
        }
      }
    }
  }
  assert.equal(approaches,4);assert(samples>7500);
});
