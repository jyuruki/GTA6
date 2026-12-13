import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {studioMesh} from '../studio-mesh.js';
import {fitWheels,canvasSweep} from '../canvas-wheels.js';
import {wheelFit} from '../studio-motor.js';
import {wheelUnit,loadWheels,wheelKit,UPRIGHT,wheelDetail,axleView,
        wheelExposure,treadPixels,treadLight} from '../wheel-detail.js';
import {panelFrame} from '../canvas-motor.js';
import {roadSpec,motorCatalog} from '../motor-catalog.js';
import {packMesh,indexMesh} from '../mesh-buffer.js';

assert(await loadWheels());
const patterns=['Five','Petal','Turbine','Split'];
const sub=(p,q)=>p.map((x,i)=>x-q[i]);
const dot=(p,q)=>p.reduce((v,x,i)=>v+x*q[i],0);
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
const normal=(a,b,c)=>cross(sub(b,a),sub(c,a));
const norm=p=>Math.hypot(...p);
const close=(a,b,t=1e-6)=>assert(norm(sub(a,b))<t,a+' vs '+b);
const radius=([,y,z])=>Math.hypot(y,z);

test('each axle has two levels, a closed casing on the close model and no folded or duplicate triangles',()=>{
  assert.equal(Object.keys(wheelKit).length,10);
  const tags=new Set([23,24,UPRIGHT]);
  let triangles=0;
  for(const [name,model] of Object.entries(wheelKit)){
    const seen=new Set();
    for(const [k,part] of studioMesh(model).entries()){
      assert(tags.has(part.bone));
      const {vertices,faces}=part,edges=new Map();
      for(const {ids,slot} of faces){
        assert.match(model.palette[slot],/^#[a-f\d]{6}$/);
        for(let i=0;i<ids.length;i++){
          const a=ids[i],b=ids[(i+1)%ids.length];
          const key=[Math.min(a,b),Math.max(a,b)].join(',');
          edges.set(key,(edges.get(key)||0)+(a<b?1:-1));
        }
        const points=ids.map(i=>vertices[i]);
        const n=normal(...points);
        for(let i=1;i+1<points.length;i++){
          const triangle=[points[0],points[i],points[i+1]],m=normal(...triangle);
          assert(norm(m)>1e-6&&dot(n,m)>0,name+' '+slot);
          const key=triangle.map(p=>p.join(',')).sort().join('/');
          assert(!seen.has(key),name+' '+slot);seen.add(key);triangles++;
        }
      }
      if(name==='Corner'&&k===0){
        assert([...edges.values()].every(n=>n===0));
        assert.equal(faces.filter(f=>f.slot==='sipe').length,48*2*8);
      }
    }
  }
  assert(triangles>10000);
});

test('rotor, caliper, barrel and spokes stay clear of each other on both levels',()=>{
  for(const suffix of ['','Road']){
    const [tyre,barrel,rotor,caliper,cap]=studioMesh(wheelKit['Corner'+suffix]);
    assert.equal(caliper.bone,UPRIGHT);
    assert.equal(rotor.bone,23);
    assert.equal(barrel.bone,24);
    const max=(p,f)=>Math.max(...p.vertices.map(f)),min=(p,f)=>Math.min(...p.vertices.map(f));
    const x=p=>p[0];
    assert(Math.abs(max(tyre,radius)-1)<.0001);
    assert(max(tyre,x)<.39&&min(tyre,x)>-.39);
    assert(max(rotor,radius)<.592);
    assert(max(caliper,radius)<min(barrel,radius)-.015);
    assert(min(caliper,radius)>max(cap,radius)+.15);
    const rotorEdge=max(rotor,radius);
    // The raised hat stops before the inner edge of the brake.
    const discFace=Math.max(...rotor.vertices.filter(p=>radius(p)>.3).map(x));
    assert(discFace<.069);
    for(const p of caliper.vertices)
      assert(radius(p)>rotorEdge+.009||p[0]>discFace+.01);
    for(const rim of patterns){
      const [spokes]=studioMesh(wheelKit[rim+suffix]);
      assert(min(spokes,x)>max(caliper,x)+.015);
      assert(min(spokes,radius)<max(cap,radius)&&max(spokes,radius)>min(barrel,radius));
    }
  }
});

test('the indexed spindle is shared across all cars and the traffic unit stays below 1,120 triangles',()=>{
  const fleet=[...motorCatalog.map(({style,name})=>({style,model:name})),
    {style:'police'},{style:'taxi'},...['ambulance','parcel','swat','glazier','sunrise'].map(livery=>({style:'van',livery}))];
  for(const v of fleet){
    const {rim,style}=roadSpec(v);
    assert(patterns.includes(rim));
    assert.equal(wheelFit(v.style),wheelFit(style));
  }
  for(const rim of patterns)for(const lod of [1,2]){
    const raw=[];
    wheelUnit({tri(a,b,c,col,tag,n,ns){
      const v=parseInt(col.slice(1),16);
      assert.match(col,/^#[a-f\d]{6}$/);
      let k=0;
      for(const p of [a,b,c]){
        const dir=ns[k++];
        assert(Math.abs(norm(dir)-1)<1e-6);
        raw.push(...p,...dir,(v>>16)/255,(v>>8&255)/255,(v&255)/255,tag);
      }
    }},rim,lod);
    assert(raw.length/30<=(lod===1?1120:8900));
    const result=indexMesh(packMesh(raw));
    assert(result.indices&&result.indices.length===raw.length/10);
    assert(result.vertices.byteLength+result.indices.byteLength<(lod===1?34000:260000));
  }
  assert(readFileSync(new URL('../studio-wheels.js',import.meta.url)).length<97000);
});

test('the wheel carries the camera around its exact steered hub on a banked road',()=>{
  const car={x:5622.77,z:-1819.892,a:1.326};
  const y=46.18,pose={bank:.116,pitch:-.193},steer=-.438;
  const basis=panelFrame(car.a,0,0,pose.bank,pose.pitch);
  const eye=[5620.1,47.328,-1822.31],origin=[car.x,y,car.z];
  for(const style of ['sedan','suv','sport']){
    const fit=wheelFit(style),camera=axleView(eye,car,y,pose,steer,fit);
    const cases=[];
    fitWheels(fit,'Split',[.713,steer],()=>{},basis,origin,(x,h,z)=>{cases.push([x,h,z]);return false});
    for(const sign of [-1,1])for(const axle of [-fit.half*.59,fit.half*.58]){
      const [a,b,c,...hub]=camera(sign,axle);
      close(hub,cases.shift());
      const angle=axle<0?steer:0,s=Math.sin(angle),k=Math.cos(angle);
      const u=sign*a*k-c*s,w=sign*a*s+c*k;
      close(eye,hub.map((x,i)=>x+fit.r*(u*basis[i]+b*basis[i+3]+w*basis[i+6])));
    }
  }
});

test('front calipers steer but never roll, rear calipers never steer and tires stay on their axles',()=>{
  const fit=wheelFit('sedan');
  function capture(roll,steer){
    const parts={brake:[],rear:[],moving:[]};
    fitWheels(fit,'Petal',[roll,steer],(a,b,c,color,tag,n)=>{
      assert(dot(normal(a,b,c),n)>0);
      for(const point of [a,b,c]){
        if(tag===UPRIGHT)parts[point[2]<0?'brake':'rear'].push(point);
        if(tag===23)parts.moving.push(point);
        assert(point[1]>.021&&point[1]<.773);
      }
    });
    return parts;
  }
  const a=capture(0,0),b=capture(.526,0),c=capture(1.28,-.46);
  assert.deepEqual(a.brake,b.brake);
  assert.notDeepEqual(a.brake,c.brake);
  assert.deepEqual(a.rear,c.rear);
  assert.notDeepEqual(a.moving,b.moving);
  function offset([x,h,z]){
    const origin=[Math.sign(x)*(fit.w-.076),fit.r+.022,fit.half*(z<0?-.59:.58)];
    return norm(sub([x,h,z],origin));
  }
  for(let i=0;i<a.moving.length;i++)
    assert(Math.abs(offset(a.moving[i])-offset(c.moving[i]))<1e-6);
});

test('the repeating blade intervals match coverage independently sampled over the whole turn',()=>{
  const pixels=treadPixels();
  assert.equal(pixels.length,1024*64*4);
  const rows=new Set();
  for(const rim of patterns){
    const {row,spokes}=wheelKit[rim].meta;
    rows.add(row);
    assert.equal(wheelExposure(rim,0,.375),row);
    for(const speed of [.5,2,8,14,24,37,70]){
      const exposure=wheelExposure(rim,speed,.375);
      assert(exposure>row&&exposure<row+1);
      assert.equal(wheelExposure(rim,-speed,.375),exposure);
      assert(exposure-row<=speed*spokes/(120*Math.PI*.375)+1e-6);
    }
    for(let i=55;i<161;i++){
      const base=row*4*4096+i*16,interval=(16+row)*4096+i*16;
      const sampled=pixels[base+2],w1=pixels[interval+1],w2=pixels[interval+3];
      assert(sampled>30&&sampled<195);
      assert(Math.abs(sampled-w1-w2)<=2,rim+' @ '+i);
      assert.equal(!!w2,rim==='Split'||rim==='Petal');
      assert.deepEqual(pixels.slice(base,base+4),pixels.slice(base+12288,base+12292));
    }
  }
  assert.equal(rows.size,4);
  let raised=0,partial=0;
  for(let i=20*4096+3;i<pixels.length;i+=4){
    if(pixels[i])raised++;
    if(pixels[i]&&pixels[i]<255)partial++;
  }
  assert(raised>600&&raised<2500&&partial>235);
});

test('hysteresis preserves wheel detail during small camera movements without sharing state across cars',()=>{
  const level=wheelDetail(),a={},b={};
  assert.deepEqual([14,18,16,15,80,83,77,70,66,65,81,14,12].map(x=>level(a,x)),
    [0,1,1,1,1,2,2,2,2,1,1,1,0]);
  assert.equal(level(b,16),0);
  assert.equal(level(a,99),2);
  assert.equal(level(b,76),1);
  assert.equal(level(a,76),2);
});

test('the wheel chart uploads once, releases its texture, and skips unsupported sizes',()=>{
  let uploads=0,generated=0,deleted=0;
  const texture={},gl={
    TEXTURE0:1,TEXTURE4:5,getParameter:()=>1024,
    createTexture:()=>texture,bindTexture:(t,p)=>assert.equal(p,texture),
    texParameteri(){},activeTexture(){},
    texImage2D(...args){assert.equal(args.at(-1).byteLength,262144);uploads++},
    uniform1i(slot,unit){assert.equal(slot,'chart');assert.equal(unit,4)},
    generateMipmap(){generated++},
    deleteTexture(p){assert.equal(p,texture);deleted++}
  };
  const wheel=treadLight(gl);
  for(let i=0;i<5;i++)assert(wheel.bind({uPaint:'chart'}));
  wheel.dispose();wheel.dispose();
  const small=treadLight({...gl,getParameter:()=>512});
  assert.equal(small.bind({}),false);
  small.dispose();
  assert.deepEqual([uploads,generated,deleted],[1,1,1]);
});

test('the software shutter lights the rotating band, leaves the hub intact and skips a rear view',()=>{
  const r=.375,camera={cam:{x:3*r,y:0,z:0},w:640,h:360,lens:330,right:[0,0,-1],up:[0,1,0],forward:[-1,0,0]};
  const basis=[[1,0,0],[0,1,0],[0,0,1]],base=0xff123456|0;
  assert.equal(canvasSweep(camera,'Turbine',0,0,1),null);
  for(const name of patterns){
    const probe=speed=>canvasSweep(camera,name,speed,.736,1)(0,0,0,r,...basis);
    const shade=probe(30),reverse=probe(-30);
    assert.equal(shade(320,180,1,base),base);
    assert.equal(shade(420,180,1,base),base);
    for(let i=0;i<30;i++){
      const x=260+i*4;
      const c=shade(x,144,1,base);
      assert.equal(c,reverse(x,144,1,base));
      assert.equal(c>>>24,255);
      assert.notEqual(c,base);
    }
    const brake=shade(262,180,1,base);
    assert((brake&255)>(brake>>8&255));
  }
  camera.cam.x*=-1;
  assert.equal(canvasSweep(camera,'Turbine',26,0,1)(0,0,0,r,...basis),null);
});
