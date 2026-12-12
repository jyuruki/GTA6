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
