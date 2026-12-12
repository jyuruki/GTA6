// Keep metre coordinates at full precision. Normals and sRGB colours need
// only three bytes each. Signed shorts preserve both joint and signal IDs.
export function packMesh(source){
  const buffer=new ArrayBuffer(source.length*2);
  const xyz=new Float32Array(buffer),normal=new Int8Array(buffer);
  const rgb=new Uint8ClampedArray(buffer),material=new Int16Array(buffer);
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

// Snap the projected world origin, not the camera's X/Z. An oblique sun
// otherwise slides the shadow grid across stationary receivers on every turn.
export function stabilizeShadow(matrix,size){
  const half=size/2;
  matrix[12]=Math.round(matrix[12]*half)/half;
  matrix[13]=Math.round(matrix[13]*half)/half;
  return matrix;
}
