// Convert flat painted surfaces to mipmapped artwork. All four are
// single planes in Blender. Keep the untextured edges, trim and hardware
// in their original detail groups and replace only the coplanar faces.
import {studioMesh} from './studio-mesh.js';
import court from './studio-hardcourt.js';
import bowling from './studio-lanes.js';
import {laneTags} from './lane-finish.js';

const library={...court,SugarMaple:bowling.SugarMaple,Mirage:bowling.Mirage};

export const panels={
  Breakwater:{axis:2,depth:.042,x:-9.5,y:-16,w:19,h:32,size:[1024,2048],slot:'three'},
  EveningTide:{axis:1,depth:.137,x:-8.175,y:.03,w:16.35,h:3.05,size:[2048,512],slot:'ocean'},
  SugarMaple:{axis:2,depth:.149,x:-.5335,y:-10.24,w:1.067,h:24.18,size:[256,2048],slot:'board2',tag:laneTags.maple,fixed:true},
  Mirage:{axis:1,depth:.031,x:-6.6925,y:2.356,w:13.385,h:2.413,size:[2048,512],slot:'indigo',tag:laneTags.mural,fixed:true}
};
const cache=new Map();
function split(model){
  if(cache.has(model))return cache.get(model);
  const data=library[model],{x,y,w,h,depth,axis,slot}=panels[model];
  const pt=(u,v)=>axis===2?[u,depth,v]:[u,v,depth];
  const vertices=[pt(x,y),pt(x+w,y),pt(x+w,y+h),pt(x,y+h)];
  const ids=axis===2?[0,3,2,1]:[0,1,2,3];
  const pieces=[{bone:0,vertices,faces:[{ids,slot,overlay:panels[model].tag||35}]}];
  const artwork=[];
  for(const part of studioMesh(data)){
    const faces=[];
    for(const face of part.faces){
      if(face.ids.length!==3||!face.ids.every(i=>part.vertices[i][3-axis]===depth)){
        faces.push(face);continue;
      }
      const points=face.ids.map(i=>{
        const v=part.vertices[i];
        return [(v[0]-x)/w,(v[axis]-y)/h];
      }).sort((l,r)=>l[1]-r[1]);
      artwork.push({points,slot:face.slot});
    }
    if(faces.length)pieces.push({...part,faces});
  }
  const result={artwork,pieces};
  cache.set(model,result);
  return result;
}
export function panelGeometry(source,name){
  return panels[name]?split(name).pieces:studioMesh(source);
}
const rgba=hex=>{
  const n=parseInt(hex.slice(1),16);
  return (0xff000000|((n&255)<<16)|(n&0xff00)|(n>>>16))>>>0;
};

// Half-open scanline intervals. Shared edges never produce transparent
// cracks or a fringe of the base colour between adjacent stripe faces.
export function paintPanel(model,palette,maxSize=2048){
  const {size}=panels[model];
  const ratio=Math.min(1,maxSize/Math.max(...size));
  const w=size[0]*ratio,h=size[1]*ratio,pixels=new Uint32Array(w*h);
  const colors={};
  for(const {points:[a,b,c],slot} of split(model).artwork){
    const ink=colors[slot]??=rgba(palette[slot]);
    const y0=a[1]*h,y1=b[1]*h,y2=c[1]*h;
    const top=Math.max(0,Math.ceil(y0-.5)),bottom=Math.min(h,Math.ceil(y2-.5));
    const x0=a[0]*w,x1=b[0]*w,x2=c[0]*w;
    const long=(x2-x0)/(y2-y0),upper=(x1-x0)/(y1-y0||1),lower=(x2-x1)/(y2-y1||1);
    for(let j=top;j<bottom;j++){
      const d=j+.5-y0,e=j+.5-y1;
      const u=x0+long*d,v=e<0?x0+upper*d:x1+lower*e;
      const l=Math.max(0,Math.ceil(Math.min(u,v)-.5)),r=Math.min(w,Math.ceil(Math.max(u,v)-.5));
      for(let i=j*w+l,end=j*w+r;i<end;i++)pixels[i]=ink;
    }
  }
  return {w,h,pixels};
}

function colors(model,dye,tints){
  return panels[model].fixed?library[model].palette:{...library[model].palette,...tints[dye]};
}

// The texture belongs to the nearby venue. The hard cap also covers
// devices which lose their GL context and initialise a new renderer.
export function courtTextures(gl,anisotropy,tints){
  const store=new Map();
  const limit=Math.min(2048,gl.getParameter(gl.MAX_TEXTURE_SIZE));
  function bind(part,frame){
    const {model,dye}=part;
    if(!panels[model])return;
    const name=panels[model].fixed?model:model+'|'+dye;
    let slot=store.get(name);
    gl.activeTexture(gl.TEXTURE3);
    if(!slot){
      slot={texture:gl.createTexture(),stamp:frame};
      store.set(name,slot);
      gl.bindTexture(gl.TEXTURE_2D,slot.texture);
      const {w,h,pixels}=paintPanel(model,colors(model,dye,tints),limit);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(pixels.buffer));
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      if(anisotropy)gl.texParameterf(gl.TEXTURE_2D,anisotropy.TEXTURE_MAX_ANISOTROPY_EXT,
        Math.min(2,gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      gl.generateMipmap(gl.TEXTURE_2D);
    }else gl.bindTexture(gl.TEXTURE_2D,slot.texture);
    slot.stamp=frame;
    gl.activeTexture(gl.TEXTURE0);
  }
  function retire(frame){
    for(const [id,slot] of store)if(frame-slot.stamp>240){
      gl.deleteTexture(slot.texture);
      store.delete(id);
    }
  }
  return {bind,retire,dispose:()=>retire(Infinity)};
}

// Clip in 3D first. Recover the original local UVs even for a new vertex
// made by the near plane or a shop doorway. Cache the two colour maps for
// the current park, including their on-demand mip chains.
export function flatArtwork(tints){
  const current=new Map();
  return function surface(part,points,camera,right,up,forward){
    const {model,dye,c,s}=part;
    const {axis,x,y,w,h}=panels[model];
    let texture=current.get(model);
    if(!texture||texture.dye!==dye){
      texture=paintPanel(model,colors(model,dye,tints),model==='SugarMaple'?2048:1024);
      texture.dye=dye;
      current.set(model,texture);
    }
    const uv=[];
    for(const [side,high,z] of points){
      const dx=camera.x-part.x+side*right[0]+high*up[0]+z*forward[0];
      const dy=camera.y-part.y+side*right[1]+high*up[1]+z*forward[1];
      const dz=camera.z-part.z+side*right[2]+high*up[2]+z*forward[2];
      const u=c*dx+s*dz,v=axis===2?c*dz-s*dx:dy;
      uv.push((u-x)/(w*z),(v-y)/(h*z));
    }
    return {texture,uv};
  };
}
