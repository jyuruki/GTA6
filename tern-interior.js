import library from './studio-cabin.js';
import {studioMesh} from './studio-mesh.js';

const {aisle,seats}=library.TernChair.meta;
export const cabinAisle=aisle;
export const seatPoint=seat=>[seats['ABC'.indexOf(seat.at(-1))],Number(seat.slice(0,-1))-6];

// The bay and the three chairs have a common row origin. The camera can
// change direction while the aircraft banks, but its position relative
// to each row is constant, so the hardware never flickers between LODs.
export function cabinPlan(cam,software=false){
  const z=cam?.rowZ??4.35,items=[];
  if(cam?.window){
    // On wide displays the lower corners reach into the adjacent
    // reveals. Draw that run of the side wall without any chairs.
    for(let at=Math.max(-5,z-1);at<=Math.min(4,z+1);at++){
      items.push({kind:'window',z:at,level:software&&at!==z?1:2,side:cam.window});
    }
    return items;
  }
  for(let i=0;i<10;i++){
    const at=i-5,d=Math.abs(at-z);
    if(cam?.aisle&&at>z+.56)continue;
    if(cam?.traveller&&at<z-1.8)continue;
    const level=d<(software?.85:1.92)?2:d<(software?3.4:5.6)?1:0;
    items.push({kind:'row',z:at,level});
  }
  items.push({kind:'front',z:-5.71,level:cam?.aisle?1:2});
  if(!cam?.aisle)items.push({kind:'back',z:4.71,level:1});
  return items;
}
const surface={lamp:4,metal:1,gold:1,buckle:1,track:1,trim:1,fabric:8,carpet:8,
  velvet:8,leather:10,pad:10,piping:10,wood:12,grain:12};
const sets=new Map();
export const cabinKey=part=>part.kind+part.level+(part.side||'');

function cabinParts({kind,level,side}){
  const groups=[];
  function add(model,x=0,sign=1){
    for(const part of studioMesh(model)){
      if(part.bone>level)continue;
      const vertices=part.vertices.map(([u,v,w])=>[u+x,v,sign*w]);
      const faces=[];
      for(const f of part.faces){
        const {slot}=f;
        if(side&&f.ids.every(k=>side*vertices[k][0]<.25))continue;
        const ids=sign<0?f.ids.slice().reverse():f.ids;
        const light=part.occlusion?ids.map(k=>1-part.occlusion[k]/37.5):null;
        const color=model.palette[slot];
        faces.push({ids,light,color,mat:surface[slot]||0});
      }
      groups.push({vertices,faces});
    }
  }
  if(kind==='row'||kind==='window'){
    add(library.TernBay);
    if(kind==='row')for(const x of seats)add(library.TernChair,x);
  }else add(library.TernBulkhead,0,kind==='back'?-1:1);
  return groups;
}
function pieces(part){
  const key=cabinKey(part);
  if(!sets.has(key))sets.set(key,cabinParts(part));
  return sets.get(key);
}
export function interiorMesh(g,part){
  for(const {vertices,faces} of pieces(part)){
    for(const {ids,light,color,mat} of faces){
      const [a,b,c,d]=ids.map(i=>vertices[i]);
      if(light){
        g.tri(a,b,c,color,mat,undefined,undefined,light);
        if(d)g.tri(a,c,d,color,mat,undefined,undefined,[light[0],light[2],light[3]]);
      }else if(d)g.quad(a,b,c,d,color,mat);
      else g.tri(a,b,c,color,mat);
    }
  }
  return g;
}
export function projectInterior(world,draw,cam){
  for(const part of cabinPlan(cam,true)){
    for(const {vertices,faces} of pieces(part)){
      const points=vertices.map(([x,y,z])=>world([x,y,z+part.z]));
      for(const {ids,color,mat} of faces)draw(ids.map(i=>points[i]),color,mat);
    }
  }
}
