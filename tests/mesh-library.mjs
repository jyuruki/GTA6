import test from 'node:test';
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import models from '../studio-motors.js';
import {meshLibrary,studioMesh} from '../studio-mesh.js';

const base64=bytes=>Buffer.from(bytes).toString('base64');
const model=tag=>({scale:1,parts:[[12,'all',['shell'],tag]]});
const triangle=[3,0,0,0,2,0,0,1,2,0,2];
const quad=[4,0,0,0,2,0,0,0,2,0,1,0,0,1,0,2,2,2];
const literal=a=>[2*(a.length-1),...a];

test('a repeated edge stream and independent deltas can be read in either order',()=>{
  for(const reverse of [false,true]){
    const table={a:model(23),b:model(45),c:model(80)};
    const m=meshLibrary(table,base64([...literal(triangle),21,11,...literal(quad)]));
    if(!reverse){
      assert.deepEqual(studioMesh(m.a)[0].faces[0].ids,[0,1,2]);
      const start=m.a.parts[0][3];
      assert(start.stream(start.end).subarray(start.end).every(b=>b===0));
    }
    const q=studioMesh(m.c);
    assert.deepEqual(q[0].faces[0].ids,[0,1,2,3]);
    assert.deepEqual(q[0].vertices,[[0,0,0],[1,0,0],[1,1,0],[0,1,0]]);
    assert.equal(studioMesh(m.c),q);
    assert.deepEqual(studioMesh(m.a),studioMesh(m.b));
    assert.notEqual(studioMesh(m.a),studioMesh(m.b));
    assert.deepEqual([...m.b.parts[0][3].stream()],[...triangle,...triangle,...quad]);
  }
});

test('detached and reordered parts can mix direct and shared data from different libraries',()=>{
  const m=meshLibrary({both:{scale:1,parts:[model(23).parts[0],model(58).parts[0]]}},
    base64([...literal(triangle),...literal(quad)]));
  const n=meshLibrary({another:model(23)},base64(literal(triangle)));
  const [tri,square]=m.both.parts;
  const piece=parts=>studioMesh({scale:1,parts});
  assert.deepEqual(piece([square]),[studioMesh(m.both)[1]]);
  assert.deepEqual(piece([square,n.another.parts[0],...model(base64(quad)).parts,tri]),
    [studioMesh(m.both)[1],studioMesh(n.another)[0],...studioMesh(model(base64(quad))),studioMesh(m.both)[0]]);
});

test('a literal can cross a part boundary and a copy can end exactly at the library limit',()=>{
  const table={a:model(23),b:model(45),c:model(67)};
  const combined=[...triangle,...triangle];
  const m=meshLibrary(table,base64([...literal(combined),21,22]));
  assert.deepEqual(studioMesh(m.b),studioMesh(m.c));
  assert.deepEqual(studioMesh(m.a),studioMesh(model('!'+base64(triangle))));
});

test('corrupt or truncated ranges fail without caching a partial model',()=>{
  for(const [tag,commands] of [
    [-1,[]],[0,[]],[5.5,[]],[2**29,[]],[23,[255]],[23,[21,11]],
    [23,[20,...triangle.slice(0,10)]],[23,[20,...triangle,0]],[23,[22,...triangle,0]],
    [45,[...literal(triangle),21,5]],[23,[128,128,128,128,0]]
  ]){
    assert.throws(()=>studioMesh(meshLibrary({a:model(tag)},base64(commands)).a),/Invalid mesh library/);
  }
  assert.throws(()=>meshLibrary({a:model(17),b:model(14)},''),/Invalid mesh library/);
});

test('older browsers can read the same exact vertex and face bytes without native base64 conversion',t=>{
  const original=Uint8Array.fromBase64;
  Uint8Array.fromBase64=undefined;
  t.after(()=>{if(original)Uint8Array.fromBase64=original;else delete Uint8Array.fromBase64});
  const m=meshLibrary({a:model(23),b:model(45)},base64([...literal(triangle),21,11]));
  assert.deepEqual(studioMesh(m.b),studioMesh(model('!'+base64(triangle))));
});

test('the assembled motor library stays below its transfer budget and every part decodes',()=>{
  const data=readFileSync(new URL('../studio-motors.js',import.meta.url));
  assert(data.length<590*1024);
  assert(gzipSync(data,{level:9}).length<340*1024);
  const list=Object.values(models);
  let vertices=0,faces=0;
  for(const m of list.reverse())for(const part of studioMesh(m)){
    vertices+=part.vertices.length;faces+=part.faces.length;
    assert(part.faces.every(f=>f.slot&&f.ids.every(i=>part.vertices[i])));
  }
  assert(vertices>110000&&faces>100000);
});
