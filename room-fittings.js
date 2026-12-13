// Furniture is authored in metres, facing local +Z. Each placement keeps
// one transform. Repeated pieces share their corners, creases and baked AO.
import {studioMesh,panelShading} from './studio-mesh.js';
import {boundsOf,worldBounds,fittingCover} from './room-visibility.js';
import {indexMesh} from './mesh-buffer.js';

const templates=new WeakMap(),streams=new WeakMap();
const byte=v=>Math.max(0,Math.min(255,Math.round(v)));
function light(slot,n,shade,point,paint){
  const [x,y,z]=n,rgb=paint[slot],u=1-.024*shade;
  const up=Math.max(0,y),down=Math.max(0,-y);
  const floor=Math.max(0,1-point[1]/.59)*(1-Math.abs(y));
  const lamp=slot==='lamp'||slot==='aqua';
  const diffuse=.85+up*.171+.083*x+.068*z-.144*floor-.103*down;
  const metal=slot==='metal'||slot==='alloy'||slot==='brass'||slot==='steel';
  const highlight=metal?54*Math.max(0,-x*.43+y*.71+z*.55)**7:0;
  const r=rgb>>16,g=rgb>>8&255,b=rgb&255;
  return lamp?[r,g,b]:[byte(r*(diffuse+.036*up)*u+highlight),
    byte(g*diffuse*u+highlight),byte(b*(diffuse-.034*up+.024*down)*u+highlight)];
}

function bake(model,{width=1,height=1,depth=1,angle=0,lift=0,colors={},omit=[]}){
  if(!templates.has(model))templates.set(model,new Map());
  const cache=templates.get(model);
  const key=JSON.stringify([width,height,depth,angle,lift,colors,omit]);
  if(cache.has(key))return cache.get(key);
  const paint={...model.palette,...colors};
  // Hand-painted still lifes also use literal colours as material slots.
  for(const [,,slots] of model.parts)for(const slot of slots)if(slot[0]==='#')paint[slot]??=slot;
  for(const slot in paint)paint[slot]=parseInt(paint[slot].slice(1),16);
  const co=Math.cos(angle),si=Math.sin(angle);
  const normal=([a,b,c])=>{
    const x=a/width,y=b/height,z=c/depth,inv=1/(Math.hypot(x,y,z)||1);
    return [(x*co-z*si)*inv,y*inv,(x*si+z*co)*inv];
  };
  const layers=[];
  for(const part of studioMesh(model)){
    if(omit.includes(part.bone))continue;
    const points=part.vertices.map(([x,y,z])=>
      [x*width*co-z*depth*si,lift+y*height,x*width*si+z*depth*co]);
    const faces=panelShading(part).map(({ids,corners,slot,n})=>{
      const colors=corners.map((v,j)=>light(slot,normal(v),part.occlusion?.[ids[j]]||0,points[ids[j]],paint));
      const avg=k=>Math.round(colors.reduce((sum,rgb)=>sum+rgb[k],0)/ids.length);
      const color=(0xff000000|avg(2)<<16|avg(1)<<8|avg(0))>>>0;
      return {ids,colors,n:normal(n),color};
    });
    const range=part.bone===2?9:part.bone===1?21:Infinity;
    layers.push({points,faces,range});
  }
  const bounds=boundsOf(layers.flatMap(v=>v.points));
  const result={layers,bounds};
  if(cache.size>=40)cache.delete(cache.keys().next().value);
  cache.set(key,result);
  return result;
}

export function placeFitting(g,model,x,y,z,options={}){
  if(!g.liveActors&&!g.preview)return null;
  const movable=!!options.moving;
  const item={x,z,c:1,s:0,movable,
    shape:bake(model,{...options,lift:y,angle:movable?0:options.angle})};
  if(g.liveActors)(g.fittings??=[]).push(item);
  else{
    // The small canvas preview has no GPU buffers. Lay the outer shell
    // into its existing polygon list without allocating hidden hardware.
    item.preview=[];
    for(const layer of item.shape.layers){
      if(layer.range<Infinity)continue;
      const pts=layer.points.map(p=>[p[0]+x,p[1],p[2]+z]);
      for(const {ids,color} of layer.faces){
        const css='rgb('+(color&255)+','+(color>>8&255)+','+(color>>16&255)+')';
        g.face(ids.map(i=>pts[i]),css);
        if(movable)g.faces.at(-1).moving=true;
      }
      if(movable)item.preview.push({pts,anchors:layer.points,faces:g.faces.slice(-layer.faces.length)});
    }
  }
  if(movable)moveFitting(item,x,z,options.angle||0);
  return item;
}
export function moveFitting(item,x,z,angle){
  item.x=x;item.z=z;item.c=Math.cos(angle);item.s=Math.sin(angle);
  if(item.preview)for(const {pts,anchors,faces} of item.preview){
    for(let i=0;i<pts.length;i++){
      const [u,,v]=anchors[i];
      pts[i][0]=x+item.c*u-item.s*v;pts[i][2]=z+item.s*u+item.c*v;
    }
    for(const f of faces)for(const i of [0,2])f.ctr[i]=f.pts.reduce((s,p)=>s+p[i],0)/f.pts.length;
  }
}

export function fittingBounds(item){
  const [l,b,n,r,t,s]=item.shape.bounds;
  const [x,z,u,v]=worldBounds({...item,y:0},[l,b,n,r,t,s]);
  return [x,b,z,u,t,v];
}

// Pack once per distinct finish. The same 20-byte layout works for the
// painted walls, rigid luggage and fixed shelves on WebGL 1.
function pack(shape){
  if(streams.has(shape))return streams.get(shape);
  let count=0;
  for(const layer of shape.layers)for(const f of layer.faces)count+=3*(f.ids.length-2);
  const raw=new ArrayBuffer(20*count),pos=new Float32Array(raw),rgba=new Uint8Array(raw);
  let n=0;
  for(const {points,faces} of shape.layers)for(const {ids,colors} of faces){
    for(let j=1;j<ids.length-1;j++)for(const k of [0,j,j+1]){
      pos.set(points[ids[k]],n*5);
      rgba.set(colors[k],20*n+12);rgba[20*n+15]=255;n++;
    }
  }
  const {vertices,indices}=indexMesh(raw);
  const out={vertices:new Uint8Array(vertices),indices:indices||Uint16Array.from({length:count},(_,i)=>i)};
  streams.set(shape,out);
  return out;
}

export function* fittingBuffers(items,split=false){
  const cells=new Map();
  for(const item of items){
    // An animated object stays in local space. Its yaw and position are
    // four uniforms, so turning a corner requires no vertex upload.
    const key=item.movable?item:Math.floor(item.x/6.5)+','+Math.floor(item.z/6.5);
    if(!cells.has(key))cells.set(key,[]);
    const cellsAtKey=cells.get(key),stream=pack(item.shape),size=stream.vertices.length/20;
    let group=cellsAtKey.at(-1);
    if(!group||group.size+size>65535){
      group={size:0,count:0,entries:[]};
      cellsAtKey.push(group);
    }
    group.entries.push({item,stream});group.size+=size;group.count+=stream.indices.length;
  }
  const batches=[];
  for(const groups of cells.values())for(const group of groups){
    const prior=batches.at(-1);
    // A room with individual frustum checks can share one static buffer
    // across cells. Keep the old index order and the 16-bit vertex limit.
    if(split&&prior&&!prior.entries[0].item.movable&&!group.entries[0].item.movable&&
       prior.size+group.size<=65535){
      prior.entries.push(...group.entries);prior.size+=group.size;prior.count+=group.count;
    }else batches.push(group);
  }
  for(const {size,count,entries} of batches){
    const vertices=new Uint8Array(size*20),xyz=new Float32Array(vertices.buffer);
    const indices=new Uint16Array(count);
    let start=0,first=0;
    const boxes=[],parts=split&&entries.length>1?[]:null;
    for(const {item,stream} of entries){
      const n=stream.vertices.length/20;
      vertices.set(stream.vertices,start*20);
      for(const i of stream.indices)indices[first++]=i+start;
      if(!item.movable)for(let i=start*5;i<(start+n)*5;i+=5){
        xyz[i]+=item.x;xyz[i+2]+=item.z;
      }
      const bounds=fittingBounds(item);
      boxes.push(bounds.slice(0,3),bounds.slice(3));
      if(parts)parts.push({bounds,start:first-stream.indices.length,end:first});
      start+=n;
    }
    const {item}=entries[0];
    yield {vertices,indices,count,parts,bounds:boundsOf(boxes),motion:item.movable?item:null};
  }
}

function clipNear(list,near){
  let prev=list.at(-1);
  const cut=[];
  for(const v of list){
    if((v[2]>=near)!==(prev[2]>=near)){
      const t=(near-prev[2])/(v[2]-prev[2]);
      cut.push([prev[0]+(v[0]-prev[0])*t,prev[1]+(v[1]-prev[1])*t,near]);
    }
    if(v[2]>=near)cut.push(v);
    prev=v;
  }
  return cut;
}

// In software, transform each visible point once. Keep indexed quads until
// after clipping so an edge crossing the near plane cannot leave a pinhole.
export function projectFittings(room,cameraPoint,{w,h,lens,near,cam,roomCover},queue,polish=null){
  const lx=.5*w/lens,ly=.5*h/lens;
  const cover=room.scene.screens&&fittingCover(room,cam.x,cam.y,cam.z,near*Math.hypot(1,lx,ly));
  for(const item of room.scene.fittings){
    if(item.hidden)continue;
    const bounds=item.movable?fittingBounds(item):(item.local??=fittingBounds(item));
    if(cover?.(bounds))continue;
    const box=item.movable?worldBounds(room,bounds):(item.world??=worldBounds(room,bounds));
    const [l,n,r,s,t,b]=box,radius=.01+.5*Math.hypot(r-l,s-n,t-b);
    const [u,v,d]=cameraPoint([.5*(r+l),.5*(t+b),.5*(s+n)]);
    if(d+radius<near||Math.abs(u)>Math.max(d,0)*lx+radius*(1+lx)||
        Math.abs(v)>Math.max(d,0)*ly+radius*(1+ly)||roomCover&&roomCover(...box))continue;
    const co=room.c*item.c-room.s*item.s,si=room.s*item.c+room.c*item.s;
    const x=room.x+room.c*item.x-room.s*item.z,z=room.z+room.s*item.x+room.c*item.z;
    const ex=cam.x-x,ez=cam.z-z;
    const cx=co*ex+si*ez,cy=cam.y-room.y,cz=co*ez-si*ex;
    const distance2=cx*cx+cz*cz;
    for(const layer of item.shape.layers){
      if(distance2>layer.range**2)continue;
      const {points,faces}=layer;
      const projected=layer.temp??=Array(points.length);
      const masks=layer.masks??=new Uint8Array(points.length);
      for(let i=0;i<points.length;i++){
        const p=points[i];
        const q=projected[i]=cameraPoint([x+co*p[0]-si*p[2],room.y+p[1],z+si*p[0]+co*p[2]]);
        masks[i]=(q[2]<near?1:0)|(q[0]<-lx*q[2]?2:0)|(q[0]>lx*q[2]?4:0)|
          (q[1]<-ly*q[2]?8:0)|(q[1]>ly*q[2]?16:0);
      }
      for(const {ids,n,color} of faces){
        const a=points[ids[0]];
        if((cx-a[0])*n[0]+(cy-a[1])*n[1]+(cz-a[2])*n[2]<0)continue;
        let all=31,some=0;
        for(const i of ids){all&=masks[i];some|=masks[i]}
        if(all)continue;
        const cut=some&1?clipNear(ids.map(i=>projected[i]),near):null;
        const count=cut?cut.length:ids.length;
        if(count<3)continue;
        const xy=Array(count*2),iz=Array(count);
        let depth=0,area=0;
        for(let i=0;i<count;i++){
          const p=cut?cut[i]:projected[ids[i]],scale=lens/p[2];
          xy[i*2]=w*.5+p[0]*scale;xy[i*2+1]=h*.5-p[1]*scale;
          iz[i]=1/p[2];depth+=p[2];
        }
        for(let i=0,j=xy.length-2;i<xy.length;j=i,i+=2)area+=xy[i]*xy[j+1]-xy[i+1]*xy[j];
        if(Math.abs(area)<.021)continue;
        queue.push({xy,iz,color,polish,alpha:1,depth:depth/count,coverage:1});
      }
    }
  }
}
