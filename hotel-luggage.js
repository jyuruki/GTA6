// The hotel porter, street rig and baggage belt share the same Blender
// shells. Only the spinner's two rails extend when a traveller pulls it.
import cases from './studio-luggage.js';
import {studioMesh} from './studio-mesh.js';

export const caseGrip=[0,cases.Spinner.meta.grip+cases.Spinner.meta.extension,.038];

const meshes=new Map();
export function suitcaseMesh(color='#a06243',extended=false,detail=true,soft=false){
  const key=color+extended+detail+soft;
  if(meshes.has(key))return meshes.get(key);
  const model=soft?cases.Holdall:cases.Spinner;
  const faces=[];
  for(const {bone,vertices,faces:parts} of studioMesh(model)){
    if(!extended&&bone===4||!detail&&(bone===1||bone===2))continue;
    const points=extended&&bone===3?
      vertices.map(([x,y,z])=>[x,y+model.meta.extension,z]):vertices;
    for(const {ids,slot} of parts){
      faces.push({points:ids.map(i=>points[i]),color:slot==='main'?color:model.palette[slot]});
    }
  }
  if(meshes.size>42)meshes.delete(meshes.keys().next().value);
  meshes.set(key,faces);
  return faces;
}

export function passMesh(detail){
  const key=detail?'ticket':'ticket-outline';
  if(meshes.has(key))return meshes.get(key);
  const ticket=[];
  for(const part of studioMesh(cases.BoardingPass)){
    for(const {ids,slot} of part.faces){
      if(!detail&&!['white','main','kiln'].includes(slot))continue;
      ticket.push({points:ids.map(i=>part.vertices[i]),color:cases.BoardingPass.palette[slot]});
    }
  }
  meshes.set(key,ticket);
  return ticket;
}
