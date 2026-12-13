// Keep metre coordinates at full precision. Normals and sRGB colours need
// only three bytes each. Signed shorts preserve both joint and signal IDs.
export function packMesh(source,buffer=new ArrayBuffer(source.length*2),offset=0){
  const xyz=new Float32Array(buffer,offset),normal=new Int8Array(buffer,offset);
  const rgb=new Uint8ClampedArray(buffer,offset),material=new Int16Array(buffer,offset);
  for(let i=0;i<source.length;i+=10){
    const j=i/2,b=i*2;
    xyz[j]=source[i];xyz[j+1]=source[i+1];xyz[j+2]=source[i+2];
    normal[b+12]=Math.round(source[i+3]*127);
    normal[b+13]=Math.round(source[i+4]*127);
    normal[b+14]=Math.round(source[i+5]*127);
    rgb[b+15]=source[i+6]*255;rgb[b+16]=source[i+7]*255;rgb[b+17]=source[i+8]*255;
    material[i+9]=source[i+9];
  }
  return buffer;
}

// Copy the city in bounded batches. A single staging buffer avoids one
// WebGL call per block and a second full-size copy in system memory.
export function uploadBlocks(blocks,write){
  let capacity=0;
  for(const part of blocks)capacity=Math.max(capacity,part.v.length*2);
  const buffer=new ArrayBuffer(Math.max(capacity,1024*1024));
  let start=0,used=0;
  function flush(){
    if(!used)return;
    write(start,new Uint8Array(buffer,0,used));
    start+=used;used=0;
  }
  for(const part of blocks){
    const size=part.v.length*2;
    if(used+size>buffer.byteLength)flush();
    packMesh(part.v,buffer,used);
    part.first=(start+used)/20;
    part.count=size/20;
    part.v=null;
    used+=size;
  }
  flush();
}

// Snap the projected world origin, not the camera's X/Z. An oblique sun
// otherwise slides the shadow grid across stationary receivers on every turn.
export function stabilizeShadow(matrix,size){
  const half=size/2;
  matrix[12]=Math.round(matrix[12]*half)/half;
  matrix[13]=Math.round(matrix[13]*half)/half;
  return matrix;
}

// Slots store record + 1. Hash collisions are resolved with bitwise
// equality of position, light normal, paint and the signed material tag.
function vertexBucket(words,i,vertices,slots,mask){
  let hash=words[i];
  for(let j=1;j<5;j++)hash=Math.imul(hash^words[i+j],0x01000193);
  let bucket=(hash^(hash>>>16))&mask;
  while(slots[bucket]){
    const j=(slots[bucket]-1)*5;
    if(vertices[j]===words[i]&&vertices[j+1]===words[i+1]&&vertices[j+2]===words[i+2]&&
      vertices[j+3]===words[i+3]&&vertices[j+4]===words[i+4])break;
    bucket=(bucket+1)&mask;
  }
  return bucket;
}

// Intern complete packed records. Equal positions on a seam may still have
// different normals, material IDs or colours. Preserve the original triangle
// order so a mesh's opaque/glass ranges retain exactly the same offsets.
export function indexMesh(packed){
  const count=packed.byteLength/20;
  if(count<36||count>65535)return {vertices:packed};
  const words=new Uint32Array(packed),indices=new Uint16Array(count);
  let size=64;
  while(size<count*1.5)size*=2;
  const slots=new Uint16Array(size),mask=size-1;
  let unique=0;
  for(let index=0;index<count;index++){
    const i=index*5;
    const bucket=vertexBucket(words,i,words,slots,mask);
    if(!slots[bucket]){slots[bucket]=index+1;unique++}
    indices[index]=slots[bucket]-1;
  }
  if(unique*20+indices.byteLength>=packed.byteLength)return {vertices:packed};
  // Each first occurrence points to itself and comes before its duplicates.
  // Compact in place only after we know the index buffer saves space.
  let next=0;
  for(let i=0;i<count;i++){
    if(indices[i]===i){
      if(i!==next)words.copyWithin(next*5,i*5,i*5+5);
      indices[i]=next++;
    }else indices[i]=indices[indices[i]];
  }
  return {vertices:new Uint8Array(packed,0,next*20),indices};
}

// Walk the street blocks along a Hilbert curve. A cone-shaped view then
// covers a few long runs of neighbouring cells even on WebGL 1 drivers
// without multi-draw. Only the order in the immutable buffer changes.
export function streetOrder({min,max}){
  let x=Math.floor((min[0]+max[0])/128)+512;
  let z=Math.floor((min[2]+max[2])/128)+512;
  let key=0;
  for(let b=512;b;b>>=1){
    const u=x&b?1:0,v=z&b?1:0;
    key+=b*b*((3*u)^v);
    if(!v){
      if(u){x=b-1-x;z=b-1-z}
      const t=x;x=z;z=t;
    }
  }
  return key;
}

// Keep the hash table small even on a large map. Fill pages with complete
// triangles and carry the dictionary across block and upload boundaries.
// Wide indices use absolute addresses so the entire city fits in one draw
// list. Short indices start over at zero for each page.
export function indexBlocks(blocks,wide){
  let count=0;
  for(const block of blocks)count+=block.v.length/10;
  const indices=wide?new Uint32Array(count):new Uint16Array(count);
  const capacity=Math.min(65535,count),slots=new Uint16Array(131072);
  const pages=[];
  let vertices=new Uint32Array(capacity*5);
  let first=0,base=0,used=0,out=0;
  function flush(){
    pages.push({vertices:vertices.subarray(0,used*5),first,end:out,base});
    first=out;base+=used;used=0;
  }
  uploadBlocks(blocks,(offset,bytes)=>{
    const words=new Uint32Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/4);
    for(let tri=0;tri<words.length;tri+=15){
      if(used>65532){
        flush();slots.fill(0);
        vertices=new Uint32Array(capacity*5);
      }
      for(let i=tri;i<tri+15;i+=5){
        const key=vertexBucket(words,i,vertices,slots,slots.length-1);
        if(!slots[key]){
          const j=used*5;
          vertices[j]=words[i];vertices[j+1]=words[i+1];vertices[j+2]=words[i+2];
          vertices[j+3]=words[i+3];vertices[j+4]=words[i+4];
          slots[key]=++used;
        }
        indices[out++]=(wide?base:0)+slots[key]-1;
      }
    }
  });
  if(out>first)flush();
  return {pages,indices,bytes:base*20};
}
