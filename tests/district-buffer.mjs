import test from 'node:test';
import assert from 'node:assert/strict';
import {cityWriter,indexBlocks,packMesh,uploadBlocks,vertexCount} from '../mesh-buffer.js';
import {districtBuffers} from '../district-buffer.js';

function district(){
  // Shared corners plus coincident seams with different light, pigment
  // and signed material IDs. Include an oversize, indivisible block.
  let next=0;
  return [177,71559,5802,306,906,72156,1578,9273].map(count=>{
    const v=new Float32Array(count*10);
    for(let j=0;j<count;j++,next++){
      const i=next%10<3?next-next%10:next;
      v.set([7518.25+i/128,i%133,23-i/16,-.3,.6,.56,.44,i%5*.2,.92,36],j*10);
      if(next%10===2){
        const k=(next/10|0)%3;
        v[j*10+[3,8,9][k]]=[.88,.26,-19][k];
      }
    }
    return {v};
  });
}

test('static page breaks preserve whole triangles and every packed vertex in the source',()=>{
  for(const wide of [true,false]){
    const blocks=district(),raw=Buffer.concat(blocks.map(({v})=>Buffer.from(packMesh(v))));
    const compact=indexBlocks(blocks,wide);
    let expected=0;
    for(const part of blocks){
      assert.equal(part.v,null);
      assert.equal(part.first,expected);
      expected+=part.count;
    }
    assert.equal(compact.indices.length,expected);
    assert.equal(compact.indices.BYTES_PER_ELEMENT,wide?4:2);
    const restored=Buffer.alloc(raw.length);
    let at=0,bytes=0;
    for(const {first,end,base,vertices} of compact.pages){
      assert.equal(first,at);assert.equal(end%3,0);
      assert.equal(bytes,base*20);
      assert.ok(vertices.length/5<=65535);
      const data=Buffer.from(vertices.buffer,vertices.byteOffset,vertices.byteLength);
      for(;at<end;at++){
        const k=20*(compact.indices[at]-(wide?base:0));
        data.copy(restored,20*at,k,k+20);
      }
      bytes+=vertices.byteLength;
    }
    assert.equal(bytes,compact.bytes);
    assert.ok(compact.pages.length>=3);
    assert.equal(Buffer.compare(restored,raw),0);
  }
});

test('interleaved city blocks share records, including across upload boundaries',()=>{
  const sample=[.5,.75,-7012,0,1,0,.4,.2,.9,36];
  const blocks=Array.from({length:3},()=>({v:new Float32Array(Array(36000).fill(sample).flat())}));
  const compact=indexBlocks(blocks,true);
  assert.equal(compact.pages.length,1);
  assert.equal(compact.bytes,20);
  assert.ok(compact.indices.every(i=>i===0));
});

for(const [multi,uint] of [[true,true],[true,false],[false,true],[false,false]]){
  test('city visibility reads the intended bytes on '+(multi?'multi-draw':'individual draws')+
    (uint?' with uint support':' with shorts only'),()=>{
    const blocks=district(),raw=Buffer.concat(blocks.map(({v})=>Buffer.from(packMesh(v))));
    const live=new Map(),bound=[],types=new Set();
    let origin=-1,draws=0,items=0,offset=0,output;
    const gl={
      ARRAY_BUFFER:1,ELEMENT_ARRAY_BUFFER:2,UNSIGNED_SHORT:5123,UNSIGNED_INT:5125,TRIANGLES:4,
      getExtension(name){assert.equal(name,'OES_element_index_uint');return uint?{}:null},
      createBuffer(){return {}},
      bindBuffer(id,p){bound[id]=p},
      bufferData(id,data){
        live.set(bound[id],typeof data==='number'?Buffer.alloc(data):Buffer.from(data.buffer,data.byteOffset,data.byteLength));
      },
      bufferSubData(id,at,data){
        Buffer.from(data.buffer,data.byteOffset,data.byteLength).copy(live.get(bound[id]),at);
      },
      deleteBuffer(p){assert.ok(live.delete(p))},
      drawElements(mode,n,type,at){
        assert.equal(mode,4);assert.equal(n%3,0);assert.ok(n>0);
        types.add(type);draws++;
        const indices=live.get(bound[2]),vertices=live.get(bound[1]);
        const View=type===5125?Uint32Array:Uint16Array;
        for(const k of new View(indices.buffer,indices.byteOffset+at,n)){
          const key=origin+k*20;
          vertices.copy(output,offset,key,key+20);offset+=20;
        }
      }
    };
    const ext=multi&&{multiDrawElementsWEBGL(mode,counts,i,type,starts,j,n){
      items++;
      for(let k=0;k<n;k++)gl.drawElements(mode,counts[i+k],type,starts[j+k]);
    }};
    const city=districtBuffers(gl,blocks,ext,(_,mesh,base)=>{
      assert.ok(mesh.packed);gl.bindBuffer(1,mesh.buffer);origin=base;
    });
    const n=raw.length/20;
    for(const runs of [[],[[0,n]],[[3,6],[18,3],[54201,84201],[n-6,6]],[[n-3,3]],[[0,9],[12,3]]]){
      const starts=Int32Array.from(runs,q=>q[0]),counts=Int32Array.from(runs,q=>q[1]);
      const target=Buffer.concat(runs.map(([i,k])=>raw.subarray(i*20,(i+k)*20)));
      offset=0;draws=0;output=Buffer.alloc(target.length);
      city.draw(null,starts,counts,runs.length);
      assert.equal(offset,target.length);
      assert.equal(Buffer.compare(output,target),0);
      assert.equal(draws>0,runs.length>0);
      for(let i=0;i<runs.length;i++)assert.deepEqual(runs[i],[starts[i],counts[i]]);
    }
    assert.deepEqual([...types],[multi&&uint?5125:5123]);
    assert.equal(items>0,multi);
    city.dispose();assert.equal(live.size,0);
  });
}

test('a small landscape uses short offsets even with full extension support',()=>{
  const blocks=Array.from({length:3},()=>({v:new Float32Array(30)}));
  let uploaded=0,submissions=0;
  const gl={
    ARRAY_BUFFER:1,ELEMENT_ARRAY_BUFFER:2,TRIANGLES:4,UNSIGNED_SHORT:5123,UNSIGNED_INT:5125,
    createBuffer(){return {}},bindBuffer(){},bufferSubData(){},deleteBuffer(){},
    getExtension(){return {}},
    bufferData(id,data){if(id===2)uploaded=data.byteLength}
  };
  const multi={multiDrawElementsWEBGL(mode,counts,i,type,offsets,j,n){
    assert.equal(type,gl.UNSIGNED_SHORT);
    assert.equal(n,2);assert.equal(offsets[j],0);assert.equal(offsets[j+1],12);
    submissions++;
  }};
  const surface=districtBuffers(gl,blocks,multi,()=>{});
  surface.draw(null,[0,6],[3,3],2);surface.dispose();
  assert.equal(uploaded,18);assert.equal(submissions,1);
});

test('revisiting a cell preserves every byte when the street builder rolls over to a new page',()=>{
  const writer=cityWriter();
  const cells=Array.from({length:6},()=>({v:writer.block(),source:[]}));
  // A run longer than the upload buffer, many interrupted runs and an
  // empty block. Use fractional values to catch float-rounding changes.
  for(let i=0;i<32013;i++){
    const {v,source}=cells[i<21000?0:(i%19)%5];
    for(let j=0;j<3;j++){
      const p=[-519.8+i/13,j/9,7341.81-j],n=[.71,-.5,.3],c=[.9,.7+j*.3,.125];
      const light=i%2?.83:1,tag=i%3===0?-45:200+j;
      writer.vertex(v,p,n,c,light,tag);
      source.push(...p,...n,...c.map(x=>x*light),tag);
    }
  }
  writer.finish();
  const blocks=[cells[4],cells[1],cells[5],cells[2],cells[0],cells[3]];
  const counts=blocks.map(({v})=>vertexCount(v));
  const ref=Buffer.concat(blocks.map(({source})=>Buffer.from(packMesh(source))));
  const result=Buffer.alloc(ref.length);
  let end=0;
  uploadBlocks(blocks,(offset,bytes)=>{
    assert.equal(offset,end);end+=bytes.byteLength;result.set(bytes,offset);
  });
  assert.equal(end,ref.length);
  assert.equal(Buffer.compare(result,ref),0);
  assert.deepEqual(blocks.map(b=>b.count),counts);
  assert.ok(blocks.every(b=>b.v===null));
});
