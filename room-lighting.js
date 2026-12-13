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

const decodedWindows=new WeakMap();
export function windowMap(source){
  if(!source)return null;
  if(decodedWindows.has(source))return decodedWindows.get(source);
  const n=source.size*source.size,bytes=atob(source.planes);
  const pixels=new Uint8Array(n*4);
  let ptr=0;
  // Transpose the four compressed planes to WebGL's packed RGBA order.
  for(let i=0;i<bytes.length;){
    const op=bytes.charCodeAt(i++),run=op>=128,steps=run?op-125:op+1;
    if(i+(run?1:steps)>bytes.length||ptr+steps>pixels.length)throw Error('Invalid light run');
    const value=run?bytes.charCodeAt(i++):0;
    for(let j=0;j<steps;j++,ptr++)pixels[(ptr%n)*4+Math.floor(ptr/n)]=run?value:bytes.charCodeAt(i++);
  }
  if(ptr!==pixels.length)throw Error('Incomplete daylight map');
  const map={size:source.size,pixels};
  decodedWindows.set(source,map);return map;
}
const ease=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
export function windowSun(day,light,cloud){
  const dawn=1-ease(.344,.509,day),late=ease(.509,.675,day);
  const power=light*(1-.96*cloud);
  return [light*(1-.456*cloud),power*dawn,power*(1-dawn-late),power*late];
}

// The CPU rasterizer already has inverse depth. Reconstruct room position
// there so the same filtered light falls across floorboards and upholstery.
const baked=new WeakMap();
function channel(p,i,j,fx,fy){
  return ((p[i]*(1-fx)+p[i+4]*fx)*(1-fy)+(p[j]*(1-fx)+p[j+4]*fx)*fy)/255;
}
export function windowBrush(room,{cam,w,h,lens,forward,right,up,sun}){
  const floor=windowMap(room.scene.daylight);
  if(!floor||!sun)return null;
  if(!baked.has(room.scene))baked.set(room.scene,bakeRoomLighting(room.scene));
  const lamp=baked.get(room.scene);
  const local=(x,y,z)=>[room.c*x+room.s*z,y,room.c*z-room.s*x];
  const [x0,y0,z0]=local(cam.x-room.x,cam.y-room.y,cam.z-room.z);
  const [ax,ay,az]=local(...forward),[bx,by,bz]=local(...right),[cx,cy,cz]=local(...up);
  const [l,n,sx,sz]=lamp.uv,ls=lamp.size,fs=floor.size;
  const [ambient,dawn,noon,dusk]=sun;
  const a=lamp.pixels,b=floor.pixels;
  const base=.57+.356*ambient,sky=.071*(1-ambient);
  const gain=.121+.023*(1-ambient);
  function byte(v){return Math.max(0,Math.min(255,Math.round(v*255)))}
  return (u,v,iz,color)=>{
    const d=1/iz,dx=(u-w*.5)*d/lens,dy=(h*.5-v)*d/lens;
    const x=x0+ax*d+bx*dx+cx*dy,y=y0+ay*d+by*dx+cy*dy,z=z0+az*d+bz*dx+cz*dy;
    const mx=(x-l)*sx,mz=(z-n)*sz;
    const x1=Math.min(ls-1.001,Math.max(0,ls*mx-.5)),z1=Math.min(ls-1.001,Math.max(0,ls*mz-.5));
    const i=((z1|0)*ls+(x1|0))*4,j=i+4*ls,tx=x1-(x1|0),tz=z1-(z1|0);
    let contact=0,lit=0;
    if(y<.846){
      const x2=Math.min(fs-1.001,Math.max(0,fs*mx-.5)),z2=Math.min(fs-1.001,Math.max(0,fs*mz-.5));
      const k=((z2|0)*fs+(x2|0))*4,m=k+4*fs,fx=x2-(x2|0),fz=z2-(z2|0);
      contact=.42*channel(b,k,m,fx,fz)*(1-ease(.037,.846,Math.abs(y)));
      if(y<.328)lit=(1-ease(.09,.328,Math.abs(y)))*(dawn*channel(b,k+1,m+1,fx,fz)+
        noon*channel(b,k+2,m+2,fx,fz)+dusk*channel(b,k+3,m+3,fx,fz));
    }
    const shine=gain+.144*(1-ease(.1,2.8,Math.abs(y-1.9)));
    const weight=base-contact,glow=lit*.254;
    function expose(value,n0,k,s){
      const diffuse=value/255*(weight+s*sky);
      const fill=shine*channel(a,i+n0,j+n0,tx,tz)*(.55+diffuse);
      return byte(diffuse+(fill+k*glow)*Math.min(1,(1-diffuse)*1.65));
    }
    return (0xff000000|expose(color&255,0,1,0)|expose((color>>8)&255,1,.745,.39)<<8|
      expose((color>>16)&255,2,.433,1)<<16)>>>0;
  };
}
