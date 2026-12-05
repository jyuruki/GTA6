import {buildCivicVenue} from './civic-venues.js';
import {venueFittings} from './venue-fittings.js';

// The primary room opens straight onto the street. An optional annex shares its rear doorway.
export function makeCampus(venue,entryName,annex){
  const gate=(scene,to,label,north)=>({
    to,label,x:0,z:north?scene.bounds[2]+.18:scene.bounds[3]-.18,a:north?Math.PI:0
  });
  function finish(scene,gates){
    scene.gates=gates;
    scene.tour=(scene.tour||scene.nodes).map(n=>({...n,name:n.zone}));
    return scene;
  }
  const entry={id:'entry',name:entryName,floor:1,level:'Street level',build(g,atlas,v=venue){
    const scene=buildCivicVenue(v.type,g,atlas,v);
    return finish(scene,annex?[gate(scene,annex.id,annex.name,true)]:[]);
  }};
  if(!annex)return {sections:[entry],links:[]};
  const extension={id:annex.id,name:annex.name,floor:1,level:'Street level',build(g,atlas,v=venue){
    const scene=annex.build(venueFittings(g,atlas,v.type),v);
    return finish(scene,[gate(scene,'entry',entryName,false)]);
  }};
  return {sections:[entry,extension],links:[{a:'entry',b:annex.id}]};
}
