// Compact and distant Blender canopies for Canvas. Opaque limbs use the
// standard street pass. Textured leaves share its reciprocal depth buffer.
import {plantInstance,leafAtlas,leafPanel,bladeFlex,barkCharts} from './grove-models.js';
import {cushionLeaf} from './room-filter.js';
import {barkURL,loadCrown} from './grove-paint.js';
import {canvasStrata} from './canvas-strata.js';
import {studioMesh} from './studio-mesh.js';
import library from './studio-botany.js';
const clamp=x=>Math.max(0,Math.min(255,x));
const cache=new Map();
function branches(name,lod){
  const tag=name+lod;
  if(cache.has(tag))return cache.get(tag);
  const model=library[name],mesh=studioMesh(model)[lod];
  const flex=new Float32Array(mesh.vertices.length),bark=barkCharts(name,lod);
  const faces=mesh.faces.map(f=>{
    const panel=leafPanel(model,f.slot);
    if(panel.key)f.ids.forEach((id,j)=>{
      flex[id]=bladeFlex(panel.key,mesh.vertices[id][1],panel.uv[j][1],model.meta.height===2);
    });
    const wood=bark.get(f);
    if(wood)return {...f,uv:wood.uv,wood:wood.tag/3-1,color:model.palette[f.slot]};
    return {...f,...panel,color:model.palette[f.slot]};
  });
  const data={faces,vertices:mesh.vertices,flex};
  cache.set(tag,data);return data;
}

function cards(){
  const sheet=loadCrown(2048),textures=new Map();
  let previous=-1,width=512,atlas=leafAtlas();
  const ready=sheet.ready.then(()=>{
    const image=sheet.take();
    if(!image)return false;
    try{
      // Start one level down the 2K chart. Browser area filtering
      // preserves the coverage of needles narrower than one texel.
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=1024;
      const ctx=canvas.getContext('2d');
      ctx.imageSmoothingEnabled=true;
      ctx.drawImage(image,0,0,1024,1024);
      atlas=ctx.getImageData(0,0,1024,1024).data;
      width=1024;textures.clear();return true;
    }catch{return false}
  });
  function texture(face,light,cloud){
    const tone=Math.round((.53+.55*light)*(1-cloud*.29)*32);
    if(tone!==previous){textures.clear();previous=tone}
    const k=face.tile,id=face.color+k;
    let result=textures.get(id);
    if(!result){
      const rgb=parseInt(face.color.slice(1),16);
      const size=width/4;
      const x0=k%4*size,y0=(k>>2)*size;
      const data=new Uint32Array(size*size);
      const bright=tone/32;
      const flower=face.key==='bloom',oats=face.key==='oats';
      for(let y=0;y<size;y++){
        let u=(x0+(y0+y)*width)*4;
        for(let x=0;x<size;x++,u+=4){
          const a=atlas[u+3];
          if(!a)continue;
          const accent=atlas[u+1]>127;
          const c=accent?(flower?(atlas[u+2]<99?0xc16625:0xffd983):oats?0xb89046:0x765533):rgb;
          const f=bright*(face.key==='coast'||face.key==='inland'?1:.778+.26*y/size)*(accent?.64+.61*atlas[u+2]/255:.596+.619*atlas[u]/255);
          const weight=a/255;
          data[y*size+x]=a<<24|(clamp((c&255)*f)*weight<<16)|
            (clamp((c>>8&255)*f)*weight<<8)|clamp((c>>16)*f)*weight;
        }
      }
      result={pixels:data,w:size,h:size};
      cushionLeaf(result);textures.set(id,result);
    }
    return result;
  }
  return {texture,ready,get painted(){return width===1024},dispose(){
    sheet.dispose();textures.clear();atlas=null;
  }};
}

function barkRelief(source){
  // Match the three channels on the Blender material. A single mip
  // chain per species family serves every branch, even at dusk.
  const channels=[];
  for(let k=0;k<3;k++){
    const w=256,pixels=new Uint32Array(w*w);
    for(let y=0;y<w;y++)for(let x=0;x<w;x++){
      const i=(y*1024+x*2)*4+k;
      const v=(source[i]+source[i+4]+source[i+2048]+source[i+2052])*.25;
      const tone=clamp(188+.865*(v-128))|0;
      pixels[y*w+x]=0xff000000|tone*0x10101;
    }
    channels[k]={pixels,w,h:w};
    cushionLeaf(channels[k],true);
  }
  return channels;
}

function project(points,face,{cameraPoint,w,h,lens,near,light,cloud,queue,flow,barkTint},texture,timber){
  let vs=points.map((q,i)=>[...cameraPoint(q),...face.uv[i]]);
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
  depth/=vs.length;
  let dx=0,dy=0;
  if(flow){
    dx=(lens*flow[0]-.5*(l+r-w)*flow[2])/depth+lens*flow[3];
    dy=(lens*flow[1]-.5*(top+bot-h)*flow[2])/depth+lens*flow[4];
    const shrink=Math.min(1,12/Math.max(.001,Math.hypot(dx,dy)));
    dx*=shrink;dy*=shrink;
  }
  if(timber){
    queue.push({xy,iz,uv:tex,tint:barkTint(points,face.color),texture:timber,depth,dx,dy});
  }else queue.push({xy,iz,uv:tex,foliage:true,nearFade:true,dx,dy,texture:texture(face,light,cloud),depth});
}

export function canvasGrove(){
  const leaves=cards(),bark=canvasStrata(barkURL,undefined,barkRelief);
  return {plant:plantInstance,ready:Promise.all([leaves.ready,bark.ready]),
    get painted(){return leaves.painted&&!!bark.sample},
    dispose(){leaves.dispose();bark.dispose()},
    draw(trees,view){
    const {cam,cameraPoint,xlim,ylim,near,far,wind,time,opaque}=view;
    for(const plant of trees){
      const {name,root,bed,radius:r}=plant,[x,y,z,s,c,q,b]=root;
      const [dx,dy,d]=cameraPoint([x,y+(bed?.74:5)*s,z]);
      if(d+r<near||d-r>(bed?53:far+68)||Math.abs(dx)>d*xlim+r*(1+xlim)||Math.abs(dy)>d*ylim+r*(1+ylim))continue;
      const dist=Math.hypot(x-cam.x,y-cam.y,z-cam.z);
      const lod=bed?(dist<(plant.detail?plant.detail*.712:19)?0:1):dist<48?1:2;
      const mesh=branches(name,lod);
      const gust=Math.sin(.31*x+.44*z+time*1.34)*wind;
      const vertices=mesh.vertices.map(([u,v,t],i)=>{
        const sway=mesh.flex[i]*.061*gust;
        const a=c*u-q*t,l=q*u+c*t;
        if(b<0)return [x+s*(a+sway),y+s*(v+a*(2+b)+l*root[7]),z+s*(l+sway*.45)];
        return [x+s*(a*b+sway),y+s*v,z+s*(l*b+sway*.45)];
      });
      for(const face of mesh.faces){
        const p=face.ids.map(i=>vertices[i]);
        if(face.wood!=null&&bark.sample&&dist<22&&view.barkTint&&!cam.streetClip){
          project(p,face,view,leaves.texture,bark.sample[face.wood]);
        }else if(face.tile===undefined)opaque(p,face.color,d);
        else project(p,face,view,leaves.texture);
      }
    }
  }};
}
