// Build a signed distance from the same wet/dry samples that control boats.
// One byte per cell, local shoreline at 128, increasing toward open water.
// The terrain raster is immutable and the temporary distance field can be
// released as soon as WebGL has uploaded it.
export function coastField({data,width,height},bounds,limit=4096){
  const step=Math.max(1,Math.ceil(Math.max(width,height)/limit));
  const w=Math.ceil(width/step),h=Math.ceil(height/step);
  const field=new Uint8Array(w*h);
  const samples=step===1?data:new Uint8Array(w*h);
  if(step>1)for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    samples[y*w+x]=data[Math.min(height-1,y*step+Math.floor(step/2))*width+Math.min(width-1,x*step+Math.floor(step/2))];
  }
  const cost=4*step,diagonal=Math.round(cost*Math.SQRT2),edge=cost*.5;
  // Distances are unsigned until both sweeps finish. Distinct dry terrain
  // types are a single class, so a paved town does not create a false beach.
  for(let j=0,i=0;j<h;j++){
    for(let k=0;k<w;k++,i++){
      const land=!!samples[i];
      let d=127;
      if(k)d=land!==!!samples[i-1]?edge:Math.min(127,field[i-1]+cost);
      if(j){
        if(land!==!!samples[i-w])d=edge;
        else d=Math.min(d,field[i-w]+cost);
        if(k)d=Math.min(d,field[i-w-1]+diagonal);
        if(k<w-1)d=Math.min(d,field[i-w+1]+diagonal);
      }
      field[i]=d;
    }
  }
  for(let j=h-1,i=w*h-1;j>=0;j--){
    for(let k=w-1;k>=0;k--,i--){
      const land=!!samples[i];
      let d=field[i];
      if(k<w-1)d=land!==!!samples[i+1]?edge:Math.min(d,field[i+1]+cost);
      if(j<h-1){
        if(land!==!!samples[i+w])d=edge;
        else d=Math.min(d,field[i+w]+cost);
        if(k)d=Math.min(d,field[i+w-1]+diagonal);
        if(k<w-1)d=Math.min(d,field[i+w+1]+diagonal);
      }
      field[i]=d;
    }
  }
  for(let i=0;i<field.length;i++)field[i]=128+(samples[i]?-field[i]:field[i]);
  const u=1/(bounds.maxX-bounds.minX),v=1/(bounds.maxZ-bounds.minZ);
  return {field,width:w,height:h,transform:[u,v,-u*bounds.minX,-v*bounds.minZ]};
}

// Bilinear sampling for the canvas path, matching GL_CLAMP_TO_EDGE.
export function sampleCoast({field,width:w,height:h,transform:k},x,z){
  const u=Math.min(w-1,Math.max(0,(x*k[0]+k[2])*w-.5));
  const v=Math.min(h-1,Math.max(0,(z*k[1]+k[3])*h-.5));
  const i=Math.floor(u),j=Math.floor(v),a=i+j*w,b=i<w-1?a+1:a,t=j<h-1?w:0;
  const left=field[a]+(field[a+t]-field[a])*(v-j);
  const right=field[b]+(field[b+t]-field[b])*(v-j);
  return left+(right-left)*(u-i);
}
