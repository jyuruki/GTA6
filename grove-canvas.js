// Compact and distant Blender canopies for Canvas. Opaque limbs use the
// standard street pass. Textured leaves share its reciprocal depth buffer.
import {plantInstance,leafAtlas} from './grove-models.js';
import {studioMesh} from './studio-mesh.js';
import library from './studio-botany.js';
import {masks} from './studio-foliage.js';

const uv=[[0,0],[1,0],[1,1],[0,1]];
const clamp=x=>Math.max(0,Math.min(255,x));
const keyIndex=new Map(masks.map((s,i)=>[s,i]));
const cache=new Map();
function branches(name,lod){
  const tag=name+lod;
  if(cache.has(tag))return cache.get(tag);
  const model=library[name],mesh=studioMesh(model)[lod];
  const faces=mesh.faces.map(f=>({...f,tile:keyIndex.get(f.slot),color:model.palette[f.slot]}));
  const data={faces,vertices:mesh.vertices};
  cache.set(tag,data);return data;
}

function cards(){
  const atlas=leafAtlas(),textures=new Map();
  let previous=-1;
  return function texture(face,light,cloud,extent){
    const tone=Math.round(light*12)*20+Math.round(cloud*12);
    if(tone!==previous){textures.clear();previous=tone}
    const k=face.tile;
    let levels=textures.get(face.color+k);
    if(!levels){
      const rgb=parseInt(face.color.slice(1),16);
      const x0=k%4*128,y0=(k>>2)*128;
      const data=new Uint32Array(128*128);
      const bright=(.53+.55*light)*(1-cloud*.29);
      for(let i=0;i<data.length;i++){
        const u=(x0+(i&127)+(y0+(i>>7))*512)*4;
        if(!atlas[u+3])continue;
        const bark=atlas[u+1],c=bark?(face.slot==='bloom'?0xf7b152:0x795938):rgb;
        const f=bright*(.64+.66*atlas[u]/255);
        data[i]=0xff000000|(clamp((c&255)*f)<<16)|(clamp((c>>8&255)*f)<<8)|clamp((c>>16)*f);
      }
      levels=[{pixels:data,w:128,h:128}];textures.set(face.color+k,levels);
    }
    const mip=extent>72?0:extent>35?1:extent>18?2:3;
    while(levels.length<=mip){
      const src=levels.at(-1),w=src.w>>1,pixels=new Uint32Array(w*w);
      for(let j=0;j<w;j++)for(let i=0;i<w;i++){
        let n=0,r=0,g=0,b=0;
        for(let v=0;v<2;v++)for(let u=0;u<2;u++){
          const c=src.pixels[(j*2+v)*src.w+i*2+u];if(!c)continue;
          r+=c&255;g+=(c>>8)&255;b+=(c>>16)&255;n++;
        }
        if(n>=2)pixels[j*w+i]=0xff000000|((b/n)<<16)|((g/n)<<8)|(r/n);
      }
      levels.push({pixels,w,h:w});
    }
    return levels[mip];
  };
}

function project(points,face,{cameraPoint,w,h,lens,near,light,cloud,queue},texture,bed){
  let vs=points.map((q,i)=>[...cameraPoint(q),...uv[i]]);
  if(vs.every(p=>p[2]<near))return;
  if(vs.some(p=>p[2]<near)){
    const cut=[];let a=vs[3];
    for(const b of vs){
      if((a[2]<near)!==(b[2]<near)){
        const t=(near-a[2])/(b[2]-a[2]);cut.push(a.map((n,i)=>n+(b[i]-n)*t));
      }
      if(b[2]>=near)cut.push(b);
      a=b;
    }
    vs=cut;
  }
  let l=w,r=0,top=h,bot=0,depth=0;
  const xy=[],iz=[],tex=[];
  for(const [x,y,z,u,v] of vs){
    const sx=w*.5+lens*x/z,sy=h*.5-lens*y/z;
    l=Math.min(sx,l);r=Math.max(sx,r);top=Math.min(sy,top);bot=Math.max(sy,bot);
    xy.push(sx,sy);iz.push(1/z);tex.push(u/z,v/z);depth+=z;
  }
  if(l>=w||r<=0||top>=h||bot<=0||Math.min(r-l,bot-top)<.35)return;
  queue.push({xy,iz,uv:tex,foliage:bed,texture:texture(face,light,cloud,Math.max(r-l,bot-top)),depth:depth/vs.length});
}

export function canvasGrove(){
  const texture=cards();
  return {plant:plantInstance,draw(trees,view){
    const {cam,cameraPoint,xlim,ylim,near,far,wind,time,opaque}=view;
    for(const plant of trees){
      const {name,root,bed,radius:r}=plant,[x,y,z,s,c,q,b]=root;
      const [dx,dy,d]=cameraPoint([x,y+(bed?.74:5)*s,z]);
      if(d+r<near||d-r>(bed?53:far+68)||Math.abs(dx)>d*xlim+r*(1+xlim)||Math.abs(dy)>d*ylim+r*(1+ylim))continue;
      const dist=Math.hypot(x-cam.x,y-cam.y,z-cam.z);
      const lod=bed?(dist<19?0:1):dist<48?1:2;
      const mesh=branches(name,lod);
      const gust=Math.sin(.31*x+.44*z+time*1.34)*wind;
      const vertices=mesh.vertices.map(([u,v,t])=>{
        const sway=Math.max(0,v*(bed?.5:.1))*.055*gust;
        return [x+s*((c*u-q*t)*b+sway),y+s*v,z+s*((q*u+c*t)*b+sway*.45)];
      });
      for(const face of mesh.faces){
        const p=face.ids.map(i=>vertices[i]);
        if(face.tile===undefined)opaque(p,face.color,d);
        else project(p,face,view,texture,bed);
      }
    }
  }};
}
