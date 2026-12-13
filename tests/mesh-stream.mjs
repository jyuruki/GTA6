import test from 'node:test';
import assert from 'node:assert/strict';
import {studioMesh} from '../studio-mesh.js';

// All 16 commands from mesh_stream.encode in one mixed strip, including
// disjoint faces, a reversed edge, explicit negative deltas and a fan.
const indices=[
  [0,1,2,3],[4,5,6],[6,7,8],[9,10,11,12],[12,11,13,14],[14,13,15,16],
  [0,17,18,2],[2,18,19,3],[3,19,20,5],[5,20,21,22],[22,21,6,7],
  [7,24,2],[7,2,25],[26,7,25],[25,7,3],[3,27,28,4],[27,29,30,28],
  [29,31,1,30],[31,3,32,1],[4,2,0],[2,1,0,3]
];
const shared='!IQAAAAICAQICAQICAQICAQICAQICAQILAQICAQICAQICAQICAQICAQICAQILAQICAQICAQICAQICAQICAQICAQILAQICAQICAQICAQICAQICAQICAQILAQICAQICAQICAQICAQMSGAICExUVER8iAh8UFRYXHwIQACIrGRofKxsCHB01HjUQBgMDEQQBAQY=';
const source=data=>({scale:10,parts:[[32,'all',['lead','brass'],data]]});

test('all shared-edge opcodes keep face order, winding and material assignments',()=>{
  const sheet=source(shared),[p]=studioMesh(sheet);
  assert.equal(studioMesh(sheet)[0],p);
  assert.deepEqual(p.vertices,Array.from({length:33},(_,i)=>[i/10,(i%7)/10,(0-i)/10]));
  assert.deepEqual(p.faces,indices.map((ids,i)=>({ids,slot:i===0?'lead':'brass'})));
});

test('independent deltas, edge strips, light visibility and joint weights can coexist within one mesh',()=>{
  const plain=Buffer.from([3,0,0,0,20,0,0,19,20,0,0,0,2,2]).toString('base64');
  const s=source(plain);
  s.parts[0].push(Buffer.from([0x43,0x07]).toString('base64'),Buffer.from([129,0,33]).toString('base64'));
  s.parts.push(source(shared).parts[0]);
  const [first,second]=studioMesh(s);
  assert.deepEqual(first.vertices,[[0,0,0],[1,0,0],[0,1,0]]);
  assert.deepEqual([...first.weights],[-127,0,33]);
  assert.deepEqual([...first.occlusion],[3,4,7]);
  assert.deepEqual(first.faces,[{ids:[0,1,2],slot:'lead'}]);
  assert.deepEqual(second.faces.at(-1).ids,indices.at(-1));
});

test('a truncated position or an invalid edge cannot leave a half-built entry in the mesh cache',()=>{
  const bytes=xs=>'!'+Buffer.from(xs).toString('base64');
  const s=source(bytes([3,0,0]));
  assert.throws(()=>studioMesh(s),/Missing vertex positions/);
  s.parts[0][3]=bytes([3,0,0,0,2,4,6,6,8,10,6]);
  assert.throws(()=>studioMesh(s),/Invalid shared edge/);
  s.parts[0][3]=bytes([3,0,0,0,2,4,6,6,8,10,128]);
  assert.throws(()=>studioMesh(s),/Invalid mesh/);
  s.parts[0][3]=shared;
  assert.equal(studioMesh(s)[0].faces.length,indices.length);
});
