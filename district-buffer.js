import {indexBlocks,vertexCount} from './mesh-buffer.js';

// Upload once. Neither the CPU index list nor the compacted vertex arrays
// should be held by the renderer after the GPU has its copy.
function upload(gl,blocks,wide){
  const {pages,indices,bytes}=indexBlocks(blocks,wide);
  const buffer=gl.createBuffer(),elements=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,bytes,gl.STATIC_DRAW);
  for(const {base,vertices} of pages)gl.bufferSubData(gl.ARRAY_BUFFER,base*20,vertices);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  return {buffer,elements,packed:true,pages:wide?[{base:0,end:indices.length}]:
    pages.map(({base,end})=>({base,end}))};
}

export function districtBuffers(gl,blocks,multi,bind){
  // A local surface that fits in a single page can use 16-bit addresses
  // even on multi-draw devices. Reserve global addresses for large districts.
  const large=blocks.reduce((n,b)=>n+vertexCount(b.v),0)>65535;
  const wide=large&&!!multi&&!!gl.getExtension('OES_element_index_uint');
  const mesh=upload(gl,blocks,wide);
  const offsets=new Int32Array(blocks.length),sizes=new Int32Array(blocks.length);
  const type=wide?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,width=wide?4:2;
  function draw(shader,starts,counts,n){
    if(!n)return;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.elements);
    let i=0,at=starts[0];
    for(const page of mesh.pages){
      if(at>=page.end)continue;
      let visible=0;
      // Clip a run spanning two pages on a triangle boundary. Keep both
      // the culling list and its order intact for the next pass.
      while(at<page.end){
        const end=starts[i]+counts[i];
        offsets[visible]=at*width;
        sizes[visible++]=Math.min(page.end,end)-at;
        if(end>page.end){at=page.end;break}
        if(++i===n)break;
        at=starts[i];
      }
      bind(shader,mesh,page.base*20);
      if(multi&&visible>1)multi.multiDrawElementsWEBGL(gl.TRIANGLES,sizes,0,type,offsets,0,visible);
      else for(let k=0;k<visible;k++)gl.drawElements(gl.TRIANGLES,sizes[k],type,offsets[k]);
      if(i===n)break;
    }
  }
  function dispose(){
    gl.deleteBuffer(mesh.buffer);gl.deleteBuffer(mesh.elements);
  }
  return {draw,dispose};
}
