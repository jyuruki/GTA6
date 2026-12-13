// Blender insert props share the right forearm bone in both renderers.
// Retain the export's indexed vertices and decode a prop on its first close-up.
import {actorGeometry} from './actor-model.js';
import {studioMesh} from './studio-mesh.js';
import props from './studio-supper.js';

const cache=new WeakMap();
const hand=[.23,1.28,-.284];

export function cinematicActorGeometry(actor,detail){
  const body=actorGeometry(actor,detail),kind=actor.cinemaProp;
  if(!Object.hasOwn(props,kind)||props[kind].parts[0][0]!==17)return body;
  let variants=cache.get(body);
  if(!variants){variants=new Map();cache.set(body,variants)}
  if(!variants.has(kind)){
    const vertices=body.vertices.slice(),faces=body.faces.slice();
    const source=props[kind];
    for(const part of studioMesh(source)){
      const offset=vertices.length;
      for(const [x,y,z] of part.vertices)vertices.push([x+hand[0],y+hand[1],z+hand[2],17]);
      for(const {ids,slot} of part.faces){
        faces.push({ids:ids.map(i=>i+offset),color:source.palette[slot],bone:17,finish:null});
      }
    }
    variants.set(kind,{...body,vertices,faces});
  }
  return variants.get(kind);
}
