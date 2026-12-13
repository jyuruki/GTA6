import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {packMesh} from '../mesh-buffer.js';
import {roadInk,walkInk,coverStation} from '../road-ink.js';
import {canvasRoad,ironSampler} from '../canvas-road.js';
import {foundryURL} from '../paving-light.js';
import {addStreetDetails} from '../render.js';

function block(a,length=156){
  const x1=-5126.58,z1=7284.4,dx=Math.cos(a),dz=Math.sin(a);
  const r={x1,z1,x2:x1+dx*length,z2:z1+dz*length,lengthMetres:length,w:8.1,type:'urban',roadClass:'local'};
  const at=(station,side)=>[x1+dx*station-dz*side,2+.022*station,z1+dz*station+dx*side];
  return {r,dx,dz,at};
}
function decode(ink,p){
  const bytes=packMesh([...p,0,1,0,...ink.encode(p)]);
  const [low,x,y]=new Uint8Array(bytes,15,3);
  const bits=new Int16Array(bytes,18,1)[0]-8192;
  const side=(low+256*(bits%64)-8192)/512;
  const station=(x+256*y+65536*(Math.floor(bits/64)%8)-16384)/128;
  return [side,station,Math.floor(bits/512)];
}

test('cast centres and raised curb edges survive packing on a sloped street in every direction',()=>{
  for(let i=0;i<121;i++){
    const {r,at}=block(i*.247,27+3.246*i);
    for(const district of [true,false]){
      const ink=roadInk({...r,streetDistrict:district},5.1);
      assert.ok(ink.local&&!ink.walk);
      assert.ok(ink.origin>=0&&ink.origin<72);
      for(const d of [-6,0,coverStation(r),r.lengthMetres+6]){
        for(const s of [-3.65,-1.944,0,1.944,3.65]){
          const [side,station,style]=decode(ink,at(d,s));
          assert.equal(style,district?6:5);
          assert.ok(Math.abs(side-s)<.001);
          assert.ok(Math.abs(station+ink.origin-d)<.004);
        }
      }
    }
  }
});

test('an expansion joint keeps its station at every deck and tile boundary',()=>{
  for(let i=0;i<113;i++){
    const {dx,dz,at}=block(.61*i);
    const length=15+i%6;
    function board(d){
      const [x,,z]=at(d,5.40);
      return walkInk({x,z,length,dx,dz});
    }
    const curb=board(length/2),next=board(1.5*length);
    for(const x of [-1.17,0,1.17]){
      const p=at(length,5.40+x);
      const [s,t,kind]=decode(curb,p),[v,u]=decode(next,p);
      assert.equal(kind,7);
      assert.equal(s,v);
      assert.ok(Math.abs(s-x)<.001);
      const count=(t-u)/3.4;
      assert.ok(Math.abs(count-Math.round(count))<.0025);
    }
  }
});

test('street castings replace the depth layers and the relief chart is content-addressed',()=>{
  const {r}=block(0);
  let triangles=0;
  const writer={tri(){triangles++},quad(){triangles+=2}};
  addStreetDetails({...writer,roadInk},{roads:[r]});
  assert.equal(triangles,0);
  addStreetDetails(writer,{roads:[r]});
  assert.equal(triangles,48);
  const file=readFileSync(new URL(foundryURL));
  const hash=createHash('sha256').update(file).digest('hex');
  assert.ok(foundryURL.endsWith('/foundry-'+hash.slice(0,12)+'.webp'));
  assert.equal(file.toString('ascii',8,16),'WEBPVP8L');
  const bits=file.readUInt32LE(21);
  assert.deepEqual([bits&16383,bits>>>14&16383],[511,511]);
  assert.ok(file.byteLength<96*1024);
});

test('Canvas projects all six castings from a single relief chart and keeps coverage filtered in motion',()=>{
  const {r,dx,dz,at}=block(1.29,224),ink=roadInk(r);
  const [x,,z]=at(ink.origin,0);
  const cam={cam:{x,z,y:1},w:400,h:400,lens:400,right:[-dz,0,dx],up:[dx,0,dz],forward:[0,-1,0]};
  const calls=[],stamp=(i,j,c,span)=>{calls.push([i,j,span]);return 90};
  const tones={white:0xffe4e6e8,fill:0xff686f74,yellow:0xff5bb6e4,metal:stamp};
  const p=[x,0,z],n=[0,1,0];
  const sample=canvasRoad(ink,cam,p,n,tones);
  for(const [s,t,u,v] of [[1.944,0,.25,.25],[-1.944,72,.75,.25],
    [-3.65,11,.32,.625],[3.65,11,.32,.875],[-3.65,20,.805,.625],[3.65,20,.805,.875]]){
    sample(200+400*s,200-400*t,1,0xff544e4c);
    const [i,j,span]=calls.shift();
    assert.ok(Math.abs(i+.5-u*512)<1e-6&&Math.abs(j+.5-v*512)<1e-6);
    assert.ok(span>=1);
  }
  const ride=canvasRoad(ink,{...cam,travel:[.015,0,0]},p,n,tones);
  ride(200+400*1.944,200,1,0xff544e4c);
  assert.ok(calls.shift()[2]>4);
  sample(200,200,1,0xff544e4c);
  assert.equal(calls.length,0);
  const relief=ironSampler(new Uint8Array([128,128,128,255,144,128,128,255,112,128,128,255,128,128,128,255]),2);
  assert.equal(relief(1,0,0,1),144);
  assert.equal(relief(1,0,0,2),128);
});

test('crossing branch tips retain coverage through the half-opaque threshold',async()=>{
  const {textureTriangle}=await import('../room-filter.js');
  function draw(alpha,sky){
    const colors=new Uint32Array(1).fill(sky?0:0xff404040);
    const depths=new Float32Array([.1]);
    const card=(dep,pixel)=>{
      const quad={foliage:true,xy:[0,0,1,0,1,1,0,1],iz:[dep,dep,dep,dep],uv:[0,0,dep,0,dep,dep,0,dep],
        texture:{pixels:new Uint32Array([pixel]),w:1,h:1}};
      for(const i of [1,2])textureTriangle(quad,i,1,1,depths,colors);
    };
    card(.9,(alpha<<24)|alpha<<8);
    card(.7,0x64640000);
    return [colors[0]>>>16&255,depths[0]];
  }
  for(const sky of [true,false]){
    const before=draw(127,sky),after=draw(128,sky);
    assert.ok(Math.abs(before[0]-after[0])<2&&after[0]>90);
    assert.ok(after[1]<.2);
    assert.ok(draw(251,sky)[1]>.8);
  }
});
