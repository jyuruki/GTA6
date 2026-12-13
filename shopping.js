// The parcel joint carries a separate indexed mesh. The same load can
// travel between poses without uploading another copy of the person.
import trugs from './studio-trug.js';
import groceries from './studio-market.js';
import {studioMesh} from './studio-mesh.js';
import {packBasket,packedPoint} from './basket-pack.js';

const drawings=new WeakMap();
const blue={spruce:'#1c465d',lagoon:'#2e6581',palm:'#659faf',pool:'#89bbc5',
  mint:'#b1d3d7',jade:'#306f8c',brass:'#dc9357'};
const available=new Set(['idle','walk','watch','phone']);
export const basketGrip=trugs.Trug.meta.grip;

// Centre a 21 mm grip in the arch formed by the index, thumb and palm.
export function basketSocket(mesh,scale=1){
  const {x,y}=mesh.handFrames[0];
  return mesh.pivots[41].map((v,i)=>v+(.027*x[i]-.0065*y[i])*scale);
}

export function handsFree(person){
  return available.has(person.pose||'idle')&&!person.duel&&!person.fallen&&!person.returning&&
    !person.swimming&&!person.carryParcel&&!person.acting&&!person.cinemaProp&&!person.treads;
}

export function shopLoad(person,store,order){
  if(!handsFree(person))return null;
  const load=packBasket(order);
  if(!load)return null;
  const harbor=store==='gellhornmarket';
  return {load,harbor,key:(harbor?'port/':'grove/')+load.key};
}

export function basketGeometry({load,harbor},detail){
  const compact=detail!==true,slot=2*Number(harbor)+Number(compact);
  let options=drawings.get(load);
  if(!options){options=[];drawings.set(load,options)}
  if(options[slot])return options[slot];
  const vertices=[],faces=[],ambient=[];
  function attach(model,product){
    for(const layer of studioMesh(model)){
      const first=vertices.length;
      for(const [i,point] of layer.vertices.entries()){
        const v=product?packedPoint(product,point):point;
        vertices.push([v[0],v[1],v[2],36]);
        ambient.push(product?Math.max(0,Math.round((.24-v[1])*25)):layer.occlusion?.[i]||0);
      }
      for(const {ids,slot} of layer.faces){
        const tint=harbor&&!product&&blue[slot];
        faces.push({ids:ids.map(j=>first+j),color:tint||model.palette[slot]||slot,bone:36,
          finish:slot==='brass'?4:0});
      }
    }
  }
  attach(compact?trugs.TrugLo:trugs.Trug);
  for(const item of load.items)attach((compact?trugs:groceries)[item.model],item);
  return options[slot]={vertices,faces,occlusion:Uint8Array.from(ambient)};
}
