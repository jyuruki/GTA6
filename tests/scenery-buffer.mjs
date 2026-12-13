import test from 'node:test';
import assert from 'node:assert/strict';
import {sceneryBuffers} from '../scenery-buffer.js';
import {packMesh} from '../mesh-buffer.js';

// Emulate indexed reads rather than counting calls alone. A stale offset
// after a gap is reused would look like a flash of a different city block.
function recorder(useMulti,capacity){
  const bound=new Map(),live=new Map(),drawn=[];
  let batches=0,longest=0;
  const gl={
    ARRAY_BUFFER:1,ELEMENT_ARRAY_BUFFER:2,TRIANGLES:4,UNSIGNED_SHORT:5123,
    createBuffer(){return {}},
    bindBuffer(target,buffer){bound.set(target,buffer)},
    bufferData(target,bytes){live.set(bound.get(target),new Uint8Array(bytes))},
    bufferSubData(target,offset,src){
      const data=src instanceof ArrayBuffer?new Uint8Array(src):new Uint8Array(src.buffer,src.byteOffset,src.byteLength);
      live.get(bound.get(target)).set(data,offset);
    },
    deleteBuffer(buffer){assert.ok(live.delete(buffer))},
    drawElements(mode,count,type,at){
      assert.equal(mode,4);assert.equal(type,5123);
      assert.equal(count%3,0);
      const indices=new Uint16Array(live.get(bound.get(2)).buffer,at,count);
      const vertices=live.get(bound.get(1));
      for(const i of indices)drawn.push(vertices.subarray(i*20,(i+1)*20));
    }
  };
  const multi=useMulti&&{multiDrawElementsWEBGL(mode,counts,a,type,offsets,b,n){
    batches++;longest=Math.max(longest,n);
    for(let i=0;i<n;i++)gl.drawElements(mode,counts[a+i],type,offsets[b+i]);
  }};
  const pool=sceneryBuffers(gl,multi,(_,p)=>{assert.equal(p.packed,true);gl.bindBuffer(1,p.buffer)},capacity);
  function check(stream,visible){
    drawn.length=0;
    pool.draw(null,stream,q=>visible(q.min));
    const expected=[];
    for(const {original} of stream)for(const {min,v} of original)if(visible(min))expected.push(Buffer.from(packMesh(v)));
    assert.equal(Buffer.compare(Buffer.concat(drawn),Buffer.concat(expected)),0,'visible vertices in source order');
  }
  function make(n,id){
    const v=[];
    for(let i=0;i<n*3;i++){
      const k=id%2?i:i%9;
      v.push(id-.125,k/10,8854.375,0,1,0,k%4/4,.2,.7,k%2?172:-4);
    }
    return {v,min:id,max:id+1};
  }
  function create(...original){
    const g={map:new Map(original.map((p,i)=>[i,{...p}]))};
    const chunks=pool.upload(g);
    assert.equal(g.map.size,0);
    return {chunks,original};
  }
  return {pool,make,create,check,live,get batches(){return batches},get longest(){return longest}};
}

for(const multi of [false,true])test('stream, cull and recycle indexed scenery '+(multi?'with multi-draw':'on basic WebGL'),()=>{
  const r=recorder(multi,75),stream=[],{pool,make,create,check}=r;
  let seed=18705;
  function rnd(n){seed=seed*16807%2147483647;return seed%n}
  for(let step=0;step<96;step++){
    if(stream.length&&rnd(10)<8)pool.release(stream.splice(rnd(stream.length),1)[0].chunks);
    const n=step*3;
    stream.splice(rnd(stream.length+1),0,create(make(rnd(18),n),make(12+rnd(35),n+1),make(rnd(8),n+2)));
    pool.trim();
    check(stream,i=>(i+step)%3!==0);
  }
  check(stream,()=>true);
  check(stream,()=>false);
  for(const entry of stream)pool.release(entry.chunks);
  pool.trim();
  assert.equal(r.live.size,0);
  assert.equal(r.batches>0,multi);
});

test('a long run of separated visible triangles grows both multi-draw arrays and coalesces free space',()=>{
  const r=recorder(true,1200),stream=[];
  for(let i=0;i<400;i++)stream.push(r.create(r.make(1,i)));
  assert.equal(r.live.size,2);
  r.check(stream,id=>id%2===0);
  assert.equal(r.longest,200);
  const first=stream[0].chunks[0].page;
  for(const parity of [0,1])for(let i=parity;i<stream.length;i+=2)r.pool.release(stream[i].chunks);
  const block=r.create(r.make(400,899));
  assert.equal(block.chunks[0].page,first);
  r.check([block],()=>true);
  r.pool.release(block.chunks);r.pool.trim();
  assert.equal(r.live.size,0);
});
