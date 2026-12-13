// Send the exact in-game triangle fans to Blender's intersection
// test. Stream one frame at a time to bound memory in the verifier.
import {actorGeometry,actorMovement,articulatePoint} from '../../actor-model.js';
import {skinChild} from '../../actor-skin.js';
import {castKey} from '../../crew-names.js';
import cast from '../../studio-actors.js';
import {glass} from './flex.mjs';
import {residentStyle} from '../../resident-style.js';
import {companyCast} from '../../company-cast.js';
import {loadShoreTeam,team} from '../../shore-team.js';

const kind=process.argv[2];
if(kind==='team')await loadShoreTeam();
const ensemble=kind==='team'?Object.keys(team).map(shoreKit=>({shoreKit})):
  kind==='company'?Object.keys(companyCast).map(company=>({company})):
  kind==='residents'?'Yvette Sora Paloma Lin Andre Gil Victor Emil'.split(' ').map(portrait=>({portrait})):null;
const samples=ensemble||glass().cast;
for(const sample of samples){
  const {lead,frames,expressions}=sample;
  const person={...(ensemble?sample:{lead}),pose:'talk',acting:{arms:[null,null],smile:.8},lips:.9,lipRound:.5};
  const look=ensemble?residentStyle(person):null;
  const mesh=actorGeometry(person),name=ensemble?look.face:castKey(lead);
  const offset=look?.build[0]||0;
  const palette=look?.colors||cast[name].palette;
  const colors=new Set([palette.skin,palette.beard,palette.stubble]);
  const neck=i=>mesh.vertices[i][4]<-32&&skinChild(mesh.vertices[i][4])===32;
  const near=i=>{
    const [,h,,bone]=mesh.vertices[i];
    return (bone===32||bone===33)&&h<1.623+offset&&h>1.46+offset;
  };
  const ids=new Map(),triangles=[],moving=[];
  const id=i=>ids.has(i)?ids.get(i):ids.set(i,ids.size).get(i);
  for(const {ids:face,color} of mesh.faces){
    const flex=face.some(neck);
    if(!flex&&(!colors.has(color)||!face.some(near)))continue;
    for(let i=1;i+1<face.length;i++){
      triangles.push([id(face[0]),id(face[i]),id(face[i+1])]);
      moving.push(flex);
    }
  }
  const vertices=Array.from(ids.keys(),i=>mesh.vertices[i]);
  console.log(JSON.stringify({name,triangles,moving}));
  function emit(state){
    console.log(JSON.stringify(vertices.map(v=>state?articulatePoint(v,state):v.slice(0,3))));
  }
  emit(null);
  for(let j=-4;j<=4;j++)for(let k=-4;k<=4;k++)for(const tilt of [-.103,0,.103]){
    person.eyeContact={yaw:.95*j/4,pitch:.49*k/4,distance:1.2};
    person.acting.tilt=tilt;
    emit(actorMovement(person,2.375,mesh));
  }
  frames?.forEach((matrices,i)=>emit({matrices,expression:expressions[i]}));
}
