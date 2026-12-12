// A local light map keeps the cost of furnishings and fixtures independent
// of the number of pixels or lamps visible each frame. Alpha stores floor
// occlusion separately so it falls off vertically on furniture and walls.
export function bakeRoomLighting(scene){
  const size=128,rgba=new Uint8ClampedArray(size*size*4);
  const bounds=scene.bounds;
  if(!Array.isArray(bounds)||bounds.length!==4||!bounds.every(Number.isFinite))return null;
  const [l,r,n,s]=bounds;
  if(r<=l||s<=n)return null;
  const x0=l-.5,z0=n-.5,dx=(r-l+1)/size,dz=(s-n+1)/size;
  const visit=(left,right,north,south,fn)=>{
    const minX=Math.max(0,Math.floor((left-x0)/dx)),maxX=Math.min(size-1,Math.floor((right-x0)/dx));
    const minZ=Math.max(0,Math.floor((north-z0)/dz)),maxZ=Math.min(size-1,Math.floor((south-z0)/dz));
    for(let i=minZ;i<=maxZ;i++)for(let j=minX;j<=maxX;j++)
      fn(x0+(j+.5)*dx,z0+(i+.5)*dz,(i*size+j)*4);
  };
  const lights=new Set();
  for(const face of scene.lamps?[...scene.lamps,...scene.faces]:scene.faces){
    if(!face.emit||face.tex||!face.col.startsWith('#'))continue;
    const [x,y,z]=face.ctr;
    if(y<.75)continue;
    // One lamp can have many triangles. Combine nearby emitting faces.
    const key=Math.round(x)+','+Math.round(z);
    if(lights.has(key))continue;
    lights.add(key);
    const col=parseInt(face.col.slice(1),16),radius=Math.min(5,1.7+y*.87);
    visit(x-radius,x+radius,z-radius,z+radius,(u,v,k)=>{
      const fall=Math.max(0,1-((u-x)**2+(v-z)**2)/(radius*radius));
      const f=fall*fall*.74;
      rgba[k]+=(col>>16)*f;
      rgba[k+1]+=(col>>8&255)*f;
      rgba[k+2]+=(col&255)*f;
    });
  }
  for(const b of scene.obstacles||[]){
    if(![b.l,b.r,b.n,b.s].every(Number.isFinite))continue;
    const penumbra=.48;
    visit(b.l-penumbra,b.r+penumbra,b.n-penumbra,b.s+penumbra,(x,z,k)=>{
      let gap=Math.hypot(Math.max(0,b.l-x,x-b.r),Math.max(0,b.n-z,z-b.s));
      if(b.ellipse){
        const u=(b.r-b.l)*.5,v=(b.s-b.n)*.5;
        const r=Math.hypot((x-b.l-u)/u,(z-b.n-v)/v);
        gap=Math.max(0,(r-1)*Math.min(u,v));
      }
      const t=Math.max(0,1-gap/penumbra);
      rgba[k+3]=Math.max(rgba[k+3],t*t*(3-2*t)*255);
    });
  }
  return {pixels:new Uint8Array(rgba.buffer),size,uv:[x0,z0,1/(dx*size),1/(dz*size)]};
}
