import {fitFixture,projectFixture} from './fixture-model.js';
import library from './studio-avenue.js';
import shelters from './studio-waystation.js';
import {studioMesh,panelShading} from './studio-mesh.js';
import {lensMaterial} from './road-signals.js';
import {placementBatch} from './placement-batch.js';

// Horizontal half span, vertical centre, bounding radius, maximum range,
// middle-distance trim and close hardware. All distances are in metres.
const specs={
  Broadway:[3.97,4.62,6.49,391,53,19], Local:[3.26,3.84,5.39,348,49,18],
  Esplanade:[1.37,2.95,3.48,269,58,18], SeaGrape:[1.09,.45,1.21,131,52,12],
  Receptacle:[.35,.5,.69,108,24,9], RootGuard:[1.04,.175,1.08,114,29,10],
  Palmetto:[1.985,1.43,2.53,329,66,16], CoastStop:[3.48,1.58,3.77,278,79,24],
  Waystation:[2.24,1.2,3.01,289,83,27],
  ExitBoard:[6.61,4.46,8.2,592,124,26], Reflector:[.70,1.37,1.59,218,36,11],
  SignalColumn:[.43,3.034,3.114,354,43,15], SignalHead:[.647,.09,1.247,354,61,26],
  SignalSpan:[0,5.51,0,354,81,21]
};
const materials={
  gold:1,brass:1,copper:1,metal:1,bronze:1,bright:1,enamel:1,steel:1,
  glass:2,glasscell:2,window:2,shadeglass:2,mirror:2,lens:29,light:29,reflector:30,sign:30,exit:30
};
const lens={red:0,yellow:1,green:2};
const definitions=new Map();
function definition(key){
  if(definitions.has(key))return definitions.get(key);
  const [name,variant]=key.split('/'),model=library[name]||shelters[name];
  let [width,y,r,reach,middle,near]=specs[name],scale=1;
  if(name==='SignalSpan'){
    width=+variant/1000+.02;r=Math.hypot(width,.53);
    scale=(width-.02)/model.meta.span;
  }
  const data={name,key,variant,model,scale,width,y,r,reach,middle,near};
  definitions.set(key,data);
  return data;
}
function facing(o){
  return o.a??(o.dx===undefined?0:Math.atan2(o.dx,-o.dz));
}
export function lightPosition(item){
  const key=item.kind==='beachLamp'?'Esplanade':item.h>8?'Broadway':'Local';
  const a=facing(item),[u,h,v]=library[key].meta.light;
  return {x:item.x+u*Math.cos(a)-v*Math.sin(a),y:item.y+h,z:item.z+u*Math.sin(a)+v*Math.cos(a)};
}

// Make placement records while streaming a tile. A loose bin or lamp is
// omitted from that tile and gets the same model on its rotating physics body.
function place(g,o,key,lod,p=o){
  const model=definition(key),a=facing(o);
  if(g.street){
    g.street({model,item:o,x:p.x,y:p.y,z:p.z,a});
    return;
  }
  // A non-instanced distant terrain tile only needs the roof and posts.
  const detail=lod?(key==='Waystation'?0:1):2;
  drawStreetObject(g,key,detail,p.x,p.y,p.z,a);
}
export function furnish(g,o,lod){
  switch(o.kind){
    case 'lamp':return place(g,o,o.h>8?'Broadway':'Local',lod);
    case 'beachLamp':return place(g,o,'Esplanade',lod);
    case 'shelter':return place(g,o,o.trail?'Waystation':'CoastStop',lod);
    case 'bin':return place(g,o,'Receptacle',lod);
    case 'bench':return place(g,o,'SeaGrape',lod);
    case 'tree':return place(g,o,'RootGuard',lod);
    case 'bend':return place(g,o,'Reflector',lod);
    case 'guide':return place(g,o,'ExitBoard',lod);
    case 'parasol':return place(g,o,o.mint?'Palmetto/mint':'Palmetto',lod);
    case 'signal':{
      const span=Math.hypot(o.x-o.head.x,o.z-o.head.z);
      if(!o.wire)place(g,o,'SignalColumn',lod);
      place(g,o,'SignalSpan/'+Math.round(span*1000),lod);
      place(g,o,'SignalHead/'+lensMaterial(o.arm,0),lod,o.head);
    }
  }
}

const lookup=new Map();
function sections(key){
  if(lookup.has(key))return lookup.get(key);
  const {name,variant,model,scale}=definition(key);
  const mesh=studioMesh(model).map(part=>{
    const vertices=scale===1?part.vertices:part.vertices.map(([x,y,z])=>[scale*x,y,z]);
    const input=vertices===part.vertices?part:{...part,vertices};
    const faces=panelShading(input).map(({ids,slot,n,corners})=>{
      const lamp=name==='SignalHead'&&Object.hasOwn(lens,slot);
      const mat=lamp?+variant+lens[slot]:materials[slot]||0;
      const color=variant==='mint'&&slot==='redcloth'?'#3d9e90':model.palette[slot];
      const ambient=mat===29||lamp?null:part.occlusion;
      return {ids,color,mat,n,corners,ambient:ambient&&ids.map(i=>1-ambient[i]/37.5)};
    });
    return {vertices,faces,level:part.bone};
  });
  lookup.set(key,mesh);
  return mesh;
}

// GPU templates use smooth normals at round edges and the four-bit
// accessibility samples baked in Blender. A local origin avoids jitter
// when viewing a small bolt several kilometres from the origin.
export function streetMesh(g,key,level){
  for(const part of sections(key)){
    if(part.level>level)continue;
    const v=part.vertices;
    for(const {ids:id,color,mat,n,corners,ambient} of part.faces){
      g.tri(v[id[0]],v[id[1]],v[id[2]],color,mat,n,corners,ambient);
      if(id.length===4)g.tri(v[id[0]],v[id[2]],v[id[3]],color,mat,n,
        [corners[0],corners[2],corners[3]],ambient&&[ambient[0],ambient[2],ambient[3]]);
    }
  }
  return g;
}

export function drawStreetObject(g,key,level,x,y,z,a){
  const c=Math.cos(a),s=Math.sin(a);
  for(const part of sections(key)){
    if(part.level>level)continue;
    const v=part.vertices.map(([u,h,w])=>[x+u*c-w*s,y+h,z+u*s+w*c]);
    for(const {ids,color,mat} of part.faces){
      if(ids.length===4)g.quad(v[ids[0]],v[ids[1]],v[ids[2]],v[ids[3]],color,mat);
      else g.tri(v[ids[0]],v[ids[1]],v[ids[2]],color,mat);
    }
  }
}

export function visitStreet(stream,frame,eye,inView,draw,pass='colour'){
  const software=pass==='canvas',depth=pass==='sun';
  const power=depth?1:Math.max(1,Math.min(3,frame.cam?.spyglass||1));
  const [x,y,z]=eye;
  const max=software?179:depth?430:836;
  stream?.forEach(({street})=>{
    if(!street?.length)return;
    for(const p of street){
      if(p.item.loose)continue;
      const {key,r,reach,near,middle,y:mid}=p.model;
      const top=p.y+mid;
      const d2=(p.x-x)**2+(top-y)**2+(p.z-z)**2;
      if(d2>Math.min(max,reach*power)**2||!inView(p.x,top,p.z,r,p.model.width))continue;
      const projected=d2/(power*power);
      let level=0;
      if(depth)level=projected<20**2?1:0;
      else if(software)level=projected<(.335*near)**2?2:projected<(.544*middle)**2?1:0;
      else level=projected<near**2?2:projected<middle**2?1:0;
      draw(key,level,p.x,p.y,p.z,p.a,p);
    }
  });
}

export function streetBatch(gl,stream,mesh){
  const ext=stream&&gl.getExtension('ANGLE_instanced_arrays');
  return placementBatch(gl,{...mesh,ext,visit:(...args)=>visitStreet(stream,...args)});
}

// A streamed placement owns its CPU cache. Retire all the projected
// hardware with its tile. The base section stays valid across LOD changes.
const installed=new WeakMap();
export function projectStreet(stream,frame,eye,visible,draw,projectPoint){
  visitStreet(stream,frame,eye,visible,(key,level,x,y,z,a,p)=>{
    let cache=installed.get(p);
    if(!cache){cache=new Map();installed.set(p,cache)}
    for(const part of sections(key)){
      if(part.level>level)continue;
      let item=cache.get(part);
      if(!item){
        const c=Math.cos(a),s=Math.sin(a);
        const world=part.vertices.map(([u,h,w])=>[x+u*c-w*s,y+h,z+u*s+w*c]);
        // The Canvas ground plane is painted before the object depth
        // buffer. End the vertical concrete plinth at that plane and
        // discard buried vents on flat ground. On the hills the relief
        // mesh itself masks the buried portion of each foundation.
        let faces=part.faces;
        if(key==='Waystation'&&y<1.223){
          faces=faces.filter(f=>f.ids.some(i=>world[i][1]>0));
          for(const q of world)q[1]=Math.max(0,q[1]);
        }
        item=fitFixture(world,faces);
        cache.set(part,item);
      }
      projectFixture(item,draw,projectPoint);
    }
  },'canvas');
}
