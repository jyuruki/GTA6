// The Canvas renderer projects both a flat ground plane and the actual
// mountain faces. Share the same wrap convention on either side of a
// seam, including negative world coordinates and the sea's wave tile.
function bilinear(bytes,mask,row,x,z,channel){
  const u=Math.floor(x),v=Math.floor(z),fx=x-u,fz=z-v;
  const left=(u&mask)*4+channel,right=((u+1)&mask)*4+channel;
  const top=(v&mask)*row,bottom=((v+1)&mask)*row;
  const a=bytes[top+left]*(1-fx)+bytes[top+right]*fx;
  const b=bytes[bottom+left]*(1-fx)+bytes[bottom+right]*fx;
  return a*(1-fz)+b*fz;
}

export function terrainSampler({size,data,mineral=false}){
  const mask=size-1,row=4*size;
  function sampleTile(x,z,channel,tile=data){
    return bilinear(tile,mask,row,x,z,channel);
  }
  const levels=[data];
  // Average the mineral grain and broad patches once. Store the
  // original channel spacing so the hot loop can read every level.
  for(let n=size>>1;n>0;n>>=1){
    const lo=levels.at(-1),hi=new Uint8Array(n*n*4);
    for(let j=0;j<n;j++)for(let i=0;i<n;i++)for(let c=0;c<2;c++){
      const k=(2*j*n*2+2*i)*4+c;
      hi[(j*n+i)*4+c]=(lo[k]+lo[k+4]+lo[k+n*8]+lo[k+n*8+4]+2)>>2;
    }
    levels.push(hi);
  }
  function read(index,x,z,channel){
    const width=size>>index;
    // Keep sample centres on the same world grid through mip transitions.
    return bilinear(levels[index],width-1,width*4,(x+.5)/(1<<index)-.5,(z+.5)/(1<<index)-.5,channel);
  }
  function filtered(x,z,channel,span){
    if(span<=1)return sampleTile(x,z,channel);
    if(span>=size)return levels.at(-1)[channel];
    const index=31-Math.clz32(span),t=span/(1<<index)-1;
    return read(index,x,z,channel)*(1-t)+read(index+1,x,z,channel)*t;
  }
  function reliefTone(x,z,depth,footprint){
    if(depth>=140)return 1;
    if(mineral){
      const u=x*19.1,v=z*23.1;
      const rock=(filtered(u,v,0,Math.max(3.98,footprint*28.875))-128)*0.00191;
      const bed=(filtered(x*4.24,z*6.39,1,Math.max(2.54,footprint*7.9875))-128)*0.00231;
      return 1+(rock+bed)*Math.min(1,(140-depth)/65);
    }
    const grain=depth>=105?0:(filtered(x*7,z*7,0,footprint*7)-128)*.0011*(1-depth/105);
    const patch=(filtered(x*.90,z*.90,1,footprint*.9)-128)*.0008*Math.min(1,(140-depth)/45);
    return 1+grain+patch;
  }
  return {sampleTile,reliefTone,filtered};
}
