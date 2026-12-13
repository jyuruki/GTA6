// A texel of the statewide ground map covers several metres. Only a
// narrow band straddling the actual bank needs the exact survey. Include
// neighbours touched by the stroke and the bilinear footprint of the
// local map. Clip before stepping so a long channel costs little locally.
export function bankMask(banks,x0,z0,w,h,s){
  if(!banks.length)return;
  let mask;
  for(const [p,q] of banks){
    const x=(p[0]-x0)*s,z=(p[2]-z0)*s;
    const u=(q[0]-x0)*s,v=(q[2]-z0)*s;
    if(Math.max(x,u)<-2||Math.min(x,u)>w+2)continue;
    const lo=Math.max(0,Math.floor(Math.min(z,v))-2);
    const hi=Math.min(h-1,Math.floor(Math.max(z,v))+2);
    if(lo>hi)continue;
    if(!mask)mask=new Uint8Array(Math.ceil(w*h/8));
    const rate=z===v?0:(u-x)/(v-z);
    for(let j=lo;j<=hi;j++){
      const a=x+rate*(Math.max(j-2,Math.min(z,v))-z);
      const b=z===v?u:x+rate*(Math.min(j+3,Math.max(z,v))-z);
      const left=Math.max(0,Math.floor(Math.min(a,b))-2);
      const right=Math.min(w-1,Math.floor(Math.max(a,b))+2);
      for(let i=left+j*w;i<=right+j*w;i++)mask[i>>3]|=1<<(i&7);
    }
  }
  return mask;
}
