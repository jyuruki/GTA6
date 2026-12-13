import {packMesh,indexMesh} from './mesh-buffer.js';

// Small pavement, road marking and scenery batches stream in camera order.
// Pack unrelated chunks in the same buffers, retaining each visibility box
// and the order of visible triangles. No rebuild is needed to hide one tile.
function room(capacity){
  const gaps=[{at:0,n:capacity}];
  function find(n){
    for(const gap of gaps)if(gap.n>=n)return gap;
    return null;
  }
  function claim(gap,n){
    const start=gap.at;gap.at+=n;gap.n-=n;
    if(!gap.n)gaps.splice(gaps.indexOf(gap),1);
    return start;
  }
  function drop(at,n){
    let i=0;
    while(i<gaps.length&&gaps[i].at<at)i++;
    const before=gaps[i-1],after=gaps[i];
    if(after&&at+n===after.at){
      n+=after.n;gaps.splice(i,1);
    }
    if(before&&before.at+before.n===at)before.n+=n;
    else gaps.splice(i,0,{at,n});
  }
  return {find,claim,drop};
}

export function sceneryBuffers(gl,multi,bind,capacity=12288){
  if(capacity<3||capacity>65535||capacity%3)throw Error('Expected 3 to 65535 vertices in complete triangles');
  const pages=new Set();
  let counts=new Int32Array(96),offsets=new Int32Array(96);
  function allocate(target,bytes){
    const buffer=gl.createBuffer();
    gl.bindBuffer(target,buffer);gl.bufferData(target,bytes,gl.DYNAMIC_DRAW);
    return buffer;
  }
  function create(){
    const page={packed:true,users:0,
      buffer:allocate(gl.ARRAY_BUFFER,capacity*20),vertices:room(capacity),
      elements:allocate(gl.ELEMENT_ARRAY_BUFFER,capacity*2*2),indices:room(capacity*2)};
    pages.add(page);
    return page;
  }
  function put(raw,part){
    const data=indexMesh(packMesh(raw)),n=data.vertices.byteLength/20,count=raw.length/10;
    let page;
    for(const p of pages){
      if(p.vertices.find(n)&&p.indices.find(count)){page=p;break}
    }
    page??=create();
    const base=page.vertices.claim(page.vertices.find(n),n);
    const first=page.indices.claim(page.indices.find(count),count);
    const indices=data.indices||new Uint16Array(count);
    for(let i=0;i<count;i++)indices[i]=base+(data.indices?indices[i]:i);
    gl.bindBuffer(gl.ARRAY_BUFFER,page.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER,base*20,data.vertices);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,page.elements);
    gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER,first*2,indices);
    page.users++;
    return {page,n,base,count,first,min:part.min,max:part.max};
  }
  function upload(g){
    const chunks=[],limit=capacity*10;
    for(const p of g.map.values()){
      const v=p.v;
      // A dense downtown block can straddle pages on 16-bit hardware.
      for(let i=0;i<v.length;i+=limit)chunks.push(put(v.length<=limit?v:v.slice(i,i+limit),p));
      p.v=null;
    }
    g.map.clear();
    return chunks;
  }
  function release(chunks){
    for(const {page,n,base,first,count} of chunks){
      page.vertices.drop(base,n);page.indices.drop(first,count);page.users--;
    }
  }
  function trim(){
    for(const p of pages)if(!p.users){
      gl.deleteBuffer(p.buffer);gl.deleteBuffer(p.elements);pages.delete(p);
    }
  }
  function draw(shader,stream,visible){
    let page=null,n=0;
    function flush(){
      if(!n)return;
      bind(shader,page);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,page.elements);
      if(multi&&n>1)multi.multiDrawElementsWEBGL(gl.TRIANGLES,counts,0,gl.UNSIGNED_SHORT,offsets,0,n);
      else for(let i=0;i<n;i++)gl.drawElements(gl.TRIANGLES,counts[i],gl.UNSIGNED_SHORT,offsets[i]);
      n=0;
    }
    stream?.forEach(({chunks})=>{
      for(const q of chunks){
        if(!visible(q))continue;
        if(page!==q.page){flush();page=q.page}
        const offset=q.first*2;
        if(n&&offsets[n-1]+counts[n-1]*2===offset){counts[n-1]+=q.count;continue}
        if(n===counts.length){
          const a=counts,b=offsets;
          counts=new Int32Array(n*2);counts.set(a);
          offsets=new Int32Array(n*2);offsets.set(b);
        }
        offsets[n]=offset;counts[n]=q.count;n++;
      }
    });
    flush();
  }
  return {upload,release,trim,draw};
}
