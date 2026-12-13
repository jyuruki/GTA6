// The rental turntable uses the same geometry as the road. A fixed camera
// matches the plate from Blender. Depth and surface normals are interpolated
// before lighting, including a second layer for the windows.
import {wheelKit} from './wheel-detail.js';
import {fitWheels} from './canvas-wheels.js';
import {assembleMotor,wheelFit} from './studio-motor.js';

const roomURL=new URL('./art/salon-set-b1ff049bddaf.webp',import.meta.url);
const lightURL=new URL('./art/salon-sky-d25bb6b7b09a.webp',import.meta.url);
const tau=2*Math.PI;
const range=10.15,eye=2.56,aim=.92;
const distance=Math.hypot(range,eye-aim),tilt=(eye-aim)/distance,flat=range/distance;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const sat=x=>Math.min(1,Math.max(0,x));
const rgb=(r,g,b)=>0xff000000|clamp(r,0,255)|clamp(g,0,255)<<8|clamp(b,0,255)<<16;
// Roll highlights gently towards white so pale paint retains its contours.
const shoulder=x=>x<205?x:255-2500/(x-155);
const aspect=58/36;
let preload;

// Convert the photographic dome once. A normalized reflection then needs
// one octahedral lookup instead of two angular conversions per pixel.
const lightMaps=new WeakMap();
export function lightMap(env){
  if(lightMaps.has(env))return lightMaps.get(env);
  const {width,height,data}=env;
  const oct=new Uint32Array(256*256);
  for(let j=0,k=0;j<256;j++)for(let i=0;i<256;i++,k++){
    let x=(i+.5)/128-1,y=(j+.5)/128-1;
    const z=1-Math.abs(x)-Math.abs(y);
    if(z<0){
      const a=x;
      x=Math.sign(x)*(1-Math.abs(y));
      y=Math.sign(y)*(1-Math.abs(a));
    }
    const u=.5+Math.atan2(x,y)/tau,v=.5-Math.asin(z/Math.sqrt(x*x+y*y+z*z))/Math.PI;
    oct[k]=data[Math.min(width-1,u*width|0)+Math.min(height-1,v*height|0)*width];
  }
  lightMaps.set(env,oct);
  return oct;
}
// A single environment texel can span an entire door on a flat panel.
// Blend red and blue together using the empty byte between them.
function blendPixels(a,b,w){
  const v=256-w;
  const rb=((a&0xff00ff)*v+(b&0xff00ff)*w+0x800080)>>>8;
  const g=((a&0xff00)*v+(b&0xff00)*w+0x8000)>>>8;
  return (rb&0xff00ff)|(g&0xff00);
}
export function reflectMap(map,x,y,z){
  const k=127.999/(Math.abs(x)+Math.abs(y)+Math.abs(z));
  if(z<0){
    const a=x;x=(x<0?-1:1)*(127.999-Math.abs(y)*k);
    y=(y<0?-1:1)*(127.999-Math.abs(a)*k);
  }else{x*=k;y*=k}
  x=clamp(x+127.5,0,254.9999);y=clamp(y+127.5,0,254.9999);
  const offset=(x|0)+((y|0)<<8),u=((x-(x|0))*256+.5)|0,v=((y-(y|0))*256+.5)|0;
  const a=blendPixels(map[offset],map[offset+1],u);
  const b=blendPixels(map[offset+256],map[offset+257],u);
  return blendPixels(a,b,v);
}

function loadPhoto(url){
  return new Promise(resolve=>{
    const image=new Image();
    image.onload=()=>{
      const tile=document.createElement('canvas');
      const sky=url===lightURL;
      function print(width,height){
        tile.width=width;tile.height=height;
        const ctx=tile.getContext('2d');
        ctx.imageSmoothingQuality='high';
        if(sky)ctx.filter='blur(1.4px)';
        ctx.drawImage(image,0,0,width,height);
        return {width,height,data:new Uint32Array(ctx.getImageData(0,0,width,height).data.buffer)};
      }
      try{
        // Prefilter the fluted wall at each scale. Nearest sampling of the
        // master plate makes thin strips jump the moment the drag starts.
        resolve(sky?print(512,256):{...print(864,516),small:print(432,258)});
      }catch{resolve(null)}
    };
    image.onerror=()=>resolve(null);
    image.src=url;
  });
}

export function studioPhotos(){
  return preload??(preload=Promise.all([loadPhoto(roomURL),loadPhoto(lightURL)]));
}

export function displayCar(spec,paint,inspect=0){
  const points=[],faces=[],glass=[],ids=new Map();
  const index=p=>{
    if(!ids.has(p)){ids.set(p,points.length);points.push(p)}
    return ids.get(p);
  };
  const fit=wheelFit(spec.style);
  const colors=new Map(),types=[null];
  function coat(color,mat){
    const name=color+mat;
    if(colors.has(name))return colors.get(name);
    const hex=parseInt(color.slice(1),16);
    const base=[hex>>16,hex>>8&255,hex&255];
    const shell=mat===1||mat===34;
    const glazing=mat===38||mat===39;
    const kind=glazing?2:shell?1:mat===24?3:mat===23&&base[0]<63?4:mat===4?5:
      mat===19?6:mat===31?7:mat===23?8:mat===212?9:0;
    const info={base,kind,id:types.length};
    types.push(info);colors.set(name,info);return info;
  }
  function panel(a,b,c,color,mat,n,normals){
    const type=coat(color,mat);
    (type.kind===2?glass:faces).push({a:index(a),b:index(b),c:index(c),type,normals:normals||[n,n,n]});
  }
  assembleMotor({tri(a,b,c,color,mat,n,ns){
    if(wheelKit&&(mat===23||mat===24))return;
    panel(a,b,c,color,mat,n,ns);
  }},spec,paint,false,true);
  if(wheelKit)fitWheels(fit,spec.rim,[0,0],(a,b,c,color,mat,n,corners,turn,sign)=>{
    const order=sign<0?[0,2,1]:[0,1,2];
    panel(a,b,c,color,mat,n,order.map(i=>turn(corners[i])));
  },undefined,undefined,inspect?(x,y,z)=>x<0&&Math.sign(z)===inspect:null,inspect?2:1);
  return {points,faces,glass,fit,types};
}

// Camera-facing rig coordinates are right, away from the eye and up.
// Inspecting a wheel crops the same image plane about the axle.
export function studioLens(width,height,angle,fit,inspect){
  const c=Math.cos(angle),s=Math.sin(angle);
  let cx=width/2,cy=height/2,lens=aspect*width,zoom=1;
  function project([x,h,z]){
    const u=-c*x+s*z,d=s*x+c*z,y=h-.022-aim;
    const r=1/(distance+d*flat-y*tilt);
    return [cx+u*r*lens,cy-(flat*y+tilt*d)*r*lens,r];
  }
  if(inspect){
    const axle=fit.half*(inspect<0?-.59:.58);
    const [tx,ty,r]=project([-(fit.w-.076),fit.r+.022,axle]);
    zoom=.368*height/(fit.r*lens*r);
    lens*=zoom;
    cx-=zoom*(tx-width/2);
    cy-=zoom*(ty-height/2);
  }
  return {width,height,c,s,cx,cy,lens,zoom,project};
}

function room(data,camera,photo,fit,marks){
  const {width,height,c,s,cx,cy,lens,zoom}=camera;
  const u=fit.w-.076,front=-fit.half*.59,rear=fit.half*.58;
  for(let j=0,k=0;j<height;j++){
    const v=(cy-j-.5)/lens;
    const depth=eye/(tilt-v*flat);
    const along=-range+depth*(flat+v*tilt);
    const pv=((j+.5-cy)/zoom/height+.5);
    const offset=photo?clamp(Math.floor(pv*photo.height),0,photo.height-1)*photo.width:0;
    const line=sat(pv*1.64);
    const fallback=pv>.62?rgb(184,177,166):rgb(32+line*62,68+line*52,88+line*48);
    const shadow=depth>0&&Math.abs(along)<3.44;
    for(let i=0;i<width;i++,k++){
      if(marks[k])continue;
      const t=i+.5-cx;
      const pu=t/zoom/width+.5;
      let color=photo?photo.data[offset+clamp(Math.floor(pu*photo.width),0,photo.width-1)]:fallback;
      if(shadow){
        const across=t/lens*depth;
        const x=Math.abs(-c*across+s*along),z=s*across+c*along;
        const side=Math.max(0,x-.63),end=Math.max(0,Math.abs(z)-fit.half*.749);
        const contact=12*side*side+12*end*end;
        const dx=x-u,dz=Math.min(Math.abs(z-front),Math.abs(z-rear));
        const rubber=59*dx*dx+41*dz*dz;
        const k=1-Math.min(.948,.61/(1+contact)+.237/(1+contact*.26)+.72/(1+rubber*rubber));
        color=rgb((color&255)*k,((color>>8)&255)*k,((color>>16)&255)*k);
      }
      data[k]=color;
    }
  }
}

// A small software depth buffer avoids another WebGL context while the
// game is paused. Share a lighting pass across all overlapping triangles.
function raster(buffer,projected,faces,width,height){
  const {depth,nx,ny,nz,marks}=buffer;
  marks.fill(0);
  for(const f of faces){
    const a=projected[f.a],b=projected[f.b],c=projected[f.c];
    const x0=a[0],y0=a[1],bx=b[0]-x0,by=b[1]-y0,cx=c[0]-x0,cy=c[1]-y0;
    const x1=Math.max(0,Math.ceil(Math.min(x0,b[0],c[0])-.5));
    const x2=Math.min(width-1,Math.floor(Math.max(x0,b[0],c[0])-.5));
    if(x1>x2)continue;
    const y1=Math.max(0,Math.ceil(Math.min(y0,b[1],c[1])-.5));
    const y2=Math.min(height-1,Math.floor(Math.max(y0,b[1],c[1])-.5));
    if(y1>y2)continue;
    const area=bx*cy-cx*by;
    if(Math.abs(area)<.0001)continue;
    const iu=cy/area,iv=-by/area,ju=-cx/area,jv=bx/area;
    const [m,n,o]=f.normals;
    const id=f.type.id;
    for(let j=y1;j<=y2;j++){
      const y=j+.5-y0;
      let u=(x1+.5-x0)*iu+y*ju,v=(x1+.5-x0)*iv+y*jv;
      for(let i=x1,k=j*width+x1;i<=x2;i++,u+=iu,v+=iv,k++){
        if(u<-.000001||v<-.000001||u+v>1.000001)continue;
        const s=(1-u-v)*a[2],t=u*b[2],p=v*c[2],z=s+t+p;
        if(z<=depth[k])continue;
        depth[k]=z;
        marks[k]=id;
        nx[k]=s*m[0]+t*n[0]+p*o[0];
        ny[k]=s*m[1]+t*n[1]+p*o[1];
        nz[k]=s*m[2]+t*n[2]+p*o[2];
      }
    }
  }
}

function light(data,buffer,camera,types,env){
  const {depth,nx,ny,nz,marks}=buffer;
  const {width,height,cx,cy,lens,c,s}=camera;
  let pixel=0;
  for(let j=0;j<height;j++){
    const up=(cy-j-.5)/lens,along=flat+tilt*up,high=up*flat-tilt;
    for(let i=0;i<width;i++,pixel++){
      const id=marks[pixel];
      if(!id)continue;
      const kind=types[id].kind,base=types[id].base;
      if(kind===5){data[pixel]=rgb(255,248,218);continue}
      const side=(i+.5-cx)/lens,x=nx[pixel],y=ny[pixel],z=nz[pixel];
      const inv=1/Math.sqrt(Math.max(1e-15,x*x+y*y+z*z));
      let a=(-c*x+s*z)*inv,b=(s*x+c*z)*inv,h=y*inv;
      let inc=-(a*side+b*along+h*high);
      if(inc<0){a=-a;b=-b;h=-h;inc=-inc}
      const key=sat(.532*a-.507*b+.68*h);
      const rim=sat(-.75*a+.377*b+.541*h);
      const elev=Math.max(0,eye+high/depth[pixel]);
      const ambient=.724+.276*sat(elev*1.37);
      const illumination=(.469+.178*h+.512*key+.249*rim+.136*Math.max(0,h))*ambient;
      if(kind===6||kind===7){
        data[pixel]=kind===6?rgb(231,47,51):rgb(246,144,51);
        continue;
      }
      const diffuse=kind===8?.65:kind===4?1.13:kind===9?1.16:1;
      const factor=illumination*diffuse;
      let r=base[0]*factor,g=base[1]*factor,blue=base[2]*factor;
      if(kind===0){
        const k=key*key,v=rim*rim;
        const spec=k*k*k*key*8+v*v*v*16;
        data[pixel]=rgb(r+spec+3,g+spec+4,blue+spec+7);continue;
      }
      const view=1/Math.sqrt(1+side*side+up*up);
      const reflectedX=(side+2*inc*a)*view,reflectedY=(along+2*inc*b)*view,reflectedZ=(high+2*inc*h)*view;
      const edge=1-sat(inc*view),fresnel=edge*edge*edge*edge;
      const strip=sat(1-8.1*Math.abs(reflectedZ-.596+.091*reflectedX));
      const slot=sat(1-6.4*Math.abs(reflectedX+.634))*sat(reflectedZ+.46);
      const sparkle=sat(.459*reflectedX-.576*reflectedY+.676*reflectedZ);
      const q=sparkle*sparkle,q4=q*q,q8=q4*q4,q16=q8*q8,q32=q16*q16;
      const glint=q32*q32*q4;
      if(kind===4||kind===8||kind===9){
        const spec=kind===4?4+10*edge+9*strip:kind===8?9+57*slot+13*strip:6+14*slot+13*edge;
        data[pixel]=rgb(r+spec,g+spec,blue+spec*1.11);continue;
      }
      let rr,gg,bb;
      if(env){
        const texel=reflectMap(env,reflectedX,reflectedY,reflectedZ);
        rr=texel&255;gg=texel>>8&255;bb=texel>>16&255;
      }else{
        const k=sat((reflectedZ+.12)*3.5);
        rr=46+178*k;gg=67+164*k;bb=83+153*k;
      }
      const direct=.32+.68*ambient,light=(rr+gg+bb)/766;
      const fill=sat((light-.62)*2.1);
      if(kind===2){
        const input=data[pixel];
        const weight=.207+.446*fresnel+.107*fill;
        const v=.914-weight,hot=22*strip+11*slot+64*glint;
        data[pixel]=rgb((input&255)*v*.81+rr*weight*.89+hot+3,
          ((input>>8)&255)*v*.931+gg*weight+hot+8,((input>>16)&255)*v+bb*weight+hot+14);
      }else{
        const chrome=kind===3;
        const pigment=chrome?.63:1.174-.24*fresnel;
        const lower=sat(-reflectedZ*3+.21);
        const coat=(chrome?.51:.061+.084*fill+.113*lower+.277*fresnel)*direct;
        const hot=(strip*strip*(chrome?62:43)+slot*slot*42+fresnel*24+glint*147)*ambient;
        data[pixel]=rgb(shoulder(r*pigment+rr*coat+hot),shoulder(g*pigment+gg*coat+hot),
          shoulder(blue*pigment+bb*coat+hot*1.094));
      }
    }
  }
}

export function drawStudio(surface,mesh,angle,inspect,photos=[]){
  const {width,height,data}=surface;
  const lens=studioLens(width,height,angle,mesh.fit,inspect);
  const projected=mesh.points.map(lens.project);
  const env=photos[1]&&lightMap(photos[1]);
  const plate=width===432&&!inspect&&photos[0]?.small||photos[0];
  surface.depth.fill(0);
  for(const faces of [mesh.faces,mesh.glass]){
    raster(surface,projected,faces,width,height);
    if(faces===mesh.faces)room(data,lens,plate,mesh.fit,surface.marks);
    light(data,surface,lens,mesh.types,env);
  }
  return data;
}

export function studioBuffer(width,height,data=new Uint32Array(width*height)){
  const layer=()=>new Float32Array(width*height);
  return {data,width,height,nx:layer(),ny:layer(),nz:layer(),depth:layer(),marks:new Uint16Array(width*height)};
}

export function studioCanvas(canvas){
  const ctx=canvas.getContext('2d'),sizes=new Map();
  return (mesh,angle,inspect,photos,dragging)=>{
    const width=dragging?432:864,height=dragging?258:516;
    if(!sizes.has(width)){
      const image=ctx.createImageData(width,height);
      sizes.set(width,{image,layer:studioBuffer(width,height,new Uint32Array(image.data.buffer))});
    }
    const {image,layer}=sizes.get(width);
    if(canvas.width!==width){canvas.width=width;canvas.height=height}
    drawStudio(layer,mesh,angle,inspect,photos);
    ctx.putImageData(image,0,0);
  };
}
