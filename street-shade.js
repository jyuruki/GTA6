// A camera near the ground can see the broad shadow of a hotel as well
// as the dark seam around a bench leg. Keep both on the ground surface
// itself. A second coplanar polygon would fight the paving on slopes.
const span=128,cell=16,half=span/(2*cell),bin=64;
const index=(i,j)=>i*65536+j;
const wrap=i=>i&(2*half-1);

function groupObstacles(world){
  const groups=new Map();
  function add(b){
    if(!(b.h>.14)||b.frontageFurniture||b.bridge||!(b.r>0||b.w>0&&b.d>0))return;
    const r=(b.r||Math.hypot(b.w,b.d)*.5)+9;
    for(let i=Math.floor((b.x-r)/bin);i<=Math.floor((b.x+r)/bin);i++)
      for(let j=Math.floor((b.z-r)/bin);j<=Math.floor((b.z+r)/bin);j++){
        const key=index(i,j);
        let group=groups.get(key);
        if(!group)groups.set(key,group=[]);
        group.push(b);
      }
  }
  world.blocks?.forEach(add);
  world.solids?.forEach(add);
  return groups;
}

// Evaluate the clearance outside a round trunk, a rotated foundation
// or a compact piece of street furniture. Work in absolute metres so
// clipping this calculation to any cell yields the same texels.
function mark(b,ox,oz,pixels,data){
  if(b.prop?.loose)return;
  const x=b.x-ox,z=b.z-oz,r=b.r||0;
  const w=r||b.w*.5,d=r||b.d*.5,h=b.h;
  const broad=r&&r>=.19&&h>3.4&&!b.prop;
  const wall=!r&&h>=2.4;
  const shade=wall?Math.min(8.7,1.38+h*.41):broad?Math.min(4.6,h*.48):.54+Math.min(1.32,1.15*Math.min(w,d));
  const reach=w+d+shade;
  if(x< -reach||z< -reach||x>cell+reach||z>cell+reach)return;
  const c=Math.cos(b.a||0),s=Math.sin(b.a||0);
  const dw=Math.abs(c)*w+Math.abs(s)*d+shade,dz=Math.abs(s)*w+Math.abs(c)*d+shade;
  const rate=pixels/cell;
  const x0=Math.max(0,Math.floor((x-dw)*rate)),x1=Math.min(pixels,Math.ceil((x+dw)*rate));
  const z0=Math.max(0,Math.floor((z-dz)*rate)),z1=Math.min(pixels,Math.ceil((z+dz)*rate));
  // Two bytes carry the base elevation. The receiving fragment can
  // reject contact from another level of a bridge or sloping lot.
  const ground=Math.min(65535,Math.max(0,Math.round(((b.baseY||0)+8)*64)));
  const narrow=wall?.91:broad?.63:Math.min(.54,shade*.43);
  const strength=wall?.56:broad?.49:.34;
  const near=wall?.38:broad?.48:.38;
  let painted=false;
  for(let j=z0;j<z1;j++){
    const vz=(j+.5)/rate-z;
    for(let i=x0;i<x1;i++){
      const vx=(i+.5)/rate-x;
      const side=Math.max(0,Math.abs(vx*c+vz*s)-w),end=Math.max(0,Math.abs(vz*c-vx*s)-d);
      const t=r?Math.max(0,Math.sqrt(vx*vx+vz*vz)-r):Math.sqrt(side*side+end*end);
      if(t>=shade)continue;
      const offset=4*(j*pixels+i);
      const soft=1-t/shade,edge=Math.max(0,1-t/narrow);
      const light=Math.round(255*(strength*soft*soft+near*edge*edge));
      if(light<=data[offset])continue;
      painted=true;
      data[offset]=light;
      data[offset+1]=broad?Math.round(255*soft*soft):0;
      data[offset+2]=ground&255;
      data[offset+3]=ground>>8;
    }
  }
  return painted;
}

export function contactTiles(world,size=512){
  const pixels=size*cell/span,data=new Uint8Array(4*pixels*pixels);
  const groups=groupObstacles(world),groves=new Map();
  function roots(x,z,key){
    if(groves.has(key))return groves.get(key);
    const list=[];
    world.visitSceneryRoots(x-7,z-7,x+bin+7,z+bin+7,t=>{
      if(t.h)list.push(t);
      else list.push({x:t.x,z:t.z,baseY:t.y,r:t.size*(t.kind==='rock'?.69:.23),h:t.size*.46});
    });
    if(groves.size>=24)groves.delete(groves.keys().next().value);
    groves.set(key,list);
    return list;
  }
  // New WebGL and Canvas storage is zero-filled. A slot that was
  // empty last time can remain untouched until it contains a shadow.
  const filled=new Uint8Array(4*half*half);
  let x,z,revision;
  function draw(i,j,upload){
    data.fill(0);
    const ox=i*cell,oz=j*cell;
    const mx=Math.floor(ox/bin),mz=Math.floor(oz/bin),key=index(mx,mz);
    let painted=false;
    if(world.visitSceneryRoots)for(const b of roots(mx*bin,mz*bin,key)){
      if(mark(b,ox,oz,pixels,data))painted=true;
    }
    const local=groups.get(key);
    if(local)for(const b of local)if(mark(b,ox,oz,pixels,data))painted=true;
    const slot=wrap(i)+wrap(j)*2*half;
    if(painted||filled[slot])upload(wrap(i)*pixels,wrap(j)*pixels,pixels,data);
    filled[slot]=painted;
  }
  function update(px,pz,upload){
    // Leave 1.5 m of leeway at a seam for head movement. The last
    // visible texel at 54 m is always inside the loaded 128 m square.
    const cx=Math.abs(px-cell*x)<cell*.5+1.5?x:Math.round(px/cell);
    const cz=Math.abs(pz-cell*z)<cell*.5+1.5?z:Math.round(pz/cell);
    const next=world.roadProps?.revision;
    const all=x==null||revision!==next;
    if(!all&&cx===x&&cz===z)return;
    for(let j=cz-half;j<cz+half;j++)for(let i=cx-half;i<cx+half;i++){
      if(!all&&i>=x-half&&i<x+half&&j>=z-half&&j<z+half)continue;
      draw(i,j,upload);
    }
    x=cx;z=cz;revision=next;
  }
  return {size,update};
}

export function streetShade(gl,world){
  let grid,texture;
  function upload(x,y,n,data){
    gl.texSubImage2D(gl.TEXTURE_2D,0,x,y,n,n,gl.RGBA,gl.UNSIGNED_BYTE,data);
  }
  function bind(u,eye){
    if(!texture){
      texture=gl.createTexture();
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_2D,texture);
      const size=Math.min(512,gl.getParameter(gl.MAX_TEXTURE_SIZE));
      grid=contactTiles(world,size);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    }else{
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_2D,texture);
    }
    grid.update(eye[0],eye[2],upload);
    gl.uniform1i(u.uPaint,4);
    gl.uniform1i(u.uStreetShade,1);
    gl.activeTexture(gl.TEXTURE0);
  }
  return {bind,release(u){gl.uniform1i(u.uStreetShade,0)},
    dispose(){if(texture)gl.deleteTexture(texture);texture=grid=null}};
}

// The strand and portraits have their own passes. Borrow their sampler
// for the two opaque street batches, even on eight-unit WebGL 1.
export const streetFalloff=`
   if(uStreetShade&&dist<54.){
     vec4 contact=texture2D(uPaint,vPos.xz/128.);
     float base=dot(contact.ba,vec2(1.,256.))*(255./64.)-8.;
     float height=abs(vPos.y-base);
     float slope=smoothstep(.48,.93,n.y);
     float reach=.61+.54*slope;
     float low=1.-smoothstep(.09,reach,height);
     float shade=low*(1.-smoothstep(34.,54.,dist));
     float occlusion=shade*contact.r;
     c*=1.-vec3(.66,.614,.54)*occlusion*(1.-.36*vis*diff*uLight);
     c*=1.-vec3(.064,.112,.172)*contact.g*shade;
   }
`;

// Canvas projects the flat ground in scanlines. Store just the amount
// of light lost there. Raised triangles are drawn separately.
export function canvasShade(world){
  const samples=new Uint8Array(256*256);
  let grid;
  function upload(x,z,n,data){
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const k=4*(i+j*n),base=data[k+2]+256*data[k+3];
      samples[(z+j)*256+x+i]=Math.abs(base-512)<32?data[k]:0;
    }
  }
  function update(x,z){
    grid??=contactTiles(world,256);
    grid.update(x,z,upload);
  }
  function sample(x,z){
    const u=x*2-.5,v=z*2-.5,i=Math.floor(u),j=Math.floor(v);
    const a=i&255,b=(i+1)&255,c=(j&255)<<8,d=((j+1)&255)<<8;
    const tl=samples[c+a],tr=samples[c+b],bl=samples[d+a],br=samples[d+b];
    if(!(tl|tr|bl|br))return 0;
    const top=tl+(tr-tl)*(u-i);
    return top+(bl+(br-bl)*(u-i)-top)*(v-j);
  }
  function shade(color,x,z,eye){
    const amount=sample(x,z);
    if(!amount)return color;
    const range=(x-eye.x)**2+(z-eye.z)**2;
    if(range>=2704)return color;
    const loss=amount*Math.min(1,(2704-range)/1600)/255;
    const red=(color&255)*(1-.48*loss),green=(color>>8&255)*(1-.46*loss);
    const blue=(color>>16&255)*(1-.41*loss);
    return 0xff000000|((blue+.5)<<16)|((green+.5)<<8)|(red+.5);
  }
  return {update,sample,shade};
}

// Both renderers place the wheel centres at 60% across the patch and
// project its corners onto the same road plane as the chassis.
export function axleShade(v,pose,fit,eye,paint){
  const range=Math.hypot(v.x-eye[0],v.z-eye[2]);
  const fade=1-step(31,42,range),grip=1-step(.025,.4,Math.abs(v.y||0));
  const alpha=.88*fade*grip;
  if(alpha<.012)return;
  const a=v.a||0,c=Math.cos(a),s=Math.sin(a);
  const w=(fit.w-.076)/.6,d=fit.half/.75;
  paint(v.x,pose.height+.071,v.z,w*c,-w*pose.bank,w*s,-d*s,-d*pose.pitch,d*c,axleColor,alpha,-6);
}
const axleColor=[.026,.035,.064];
function step(a,b,t){
  const n=Math.min(1,Math.max(0,(t-a)/(b-a)));
  return n*n*(3-2*n);
}
export function wheelShadow(x,z){
  const p=Math.abs(x),q=Math.abs(z);
  const u=(p-.6)*4.56,v=(q-(z<0?.59:.58)*.75)*7.3;
  const tyre=1-step(.0625,1,u*u+v*v);
  const dx=Math.max(0,p-.407)*1.72,dz=Math.max(0,q-.47)*1.91;
  const body=.785*(1-step(.058,.97,Math.sqrt(dx*dx+dz*dz)));
  return body+tyre*(1-body);
}

export function axleMask(camera,x,z,ux,uz,vx,vz){
  const {cam,w,h,forward,right,up,lens}=camera;
  const sx=1/(ux*ux+uz*uz),sz=1/(vx*vx+vz*vz);
  return (i,j,inv)=>{
    const u=(i-w*.5)/lens,v=(h*.5-j)/lens;
    const dx=(cam.x-x)+(forward[0]+u*right[0]+v*up[0])/inv;
    const dz=(cam.z-z)+(forward[2]+u*right[2]+v*up[2])/inv;
    return wheelShadow((ux*dx+uz*dz)*sx,(vx*dx+vz*dz)*sz);
  };
}
