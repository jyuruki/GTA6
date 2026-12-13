import {cookbook} from './kitchen.js';
import library from './studio-market.js';
import {studioMesh} from './studio-mesh.js';

// The preview and the display case share the same local vertices. Keep
// artwork out of the collision-only floor plan and route measurements.
export function marketProp(g,name,x,y,z,a=0,scale=1){
  if(!g.liveActors)return;
  const c=Math.cos(a)*scale,s=Math.sin(a)*scale;
  const src=library[name];
  const volume={x,y,z,range:name==='Basket'||name==='Checkout'?19:14};
  for(const {vertices,faces} of studioMesh(src)){
    const pts=vertices.map(([u,v,w])=>[x+c*u-s*w,y+scale*v,z+s*u+c*w]);
    for(const {ids,slot} of faces){
      g.face(ids.map(i=>pts[i]),src.palette[slot]||slot);
      g.faces.at(-1).display=volume;
    }
  }
}

export function previewFood(name){
  const vertices=[],faces=[];
  function add(key,x=0,y=0,z=0,size=1,layer=null){
    const src=library[key];
    for(const part of studioMesh(src)){
      if(layer!==null&&layer!==part.bone)continue;
      const start=vertices.length;
      for(const [u,v,w] of part.vertices)vertices.push([x+u*size,y+v*size,z+w*size]);
      for(const {ids,slot} of part.faces)faces.push({ids:ids.map(k=>start+k),color:src.palette[slot]||slot});
    }
  }
  if(name.startsWith('prep-')){
    add('Board');
    const needs=cookbook[name.slice(5)].needs;
    for(const [i,key] of needs.entries()){
      const src=studioMesh(library[key])[0],width=Math.max(...src.vertices.map(p=>Math.abs(p[0])))*2;
      add(key,(i%2?1:-1)*.103,.029,i<2?.062:-.064,Math.min(1,.126/width));
    }
  }else if(name.startsWith('pan-')){
    add('Skillet');add('dish-'+name.slice(4),0,.005,0,1,1);
  }else add(name);
  const low=[Infinity,Infinity,Infinity],high=low.map(v=>-v);
  for(const point of vertices)for(let i=0;i<3;i++){
    low[i]=Math.min(low[i],point[i]);high[i]=Math.max(high[i],point[i]);
  }
  const size=high.map((h,i)=>h-low[i]),center=size.map((v,i)=>low[i]+v*.5);
  const points=vertices.map(p=>p.map((v,i)=>v-center[i]));
  return {points,faces,size};
}
