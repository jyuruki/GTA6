import {test} from 'node:test';
import assert from 'node:assert/strict';
import {viaSection,walkingPace,routeMetres} from '../campus-network.js';
import {clearLeg,routeToNode} from '../venue-routes.js';
import {campusDistances} from '../campus-distances.js';

test('interior directions follow open public corridors across large floor plans and reciprocal sections',()=>{
  const pt=(x,z)=>({x,z}),from=pt(-100,1),to=pt(100,1);
  const scene={bounds:[-410,410,-240,240],obstacles:[{l:-12,r:12,n:-18,s:16}],
    walkPaths:[[from,pt(-14,19),pt(14,19),to],[pt(-14,19),pt(-22,60)]]};
  const route=routeToNode(scene,from,to);assert(route.length>=2);let p=from;
  assert(!clearLeg(scene,p,to));
  for(const q of route){assert(clearLeg(scene,p,q));p=q}
  assert.equal(p,to);assert(routeMetres(from,route)>200);
  const campus={links:[{a:'entry',b:'arcade'},{a:'arcade',b:'north'},{a:'north',b:'roof'},{a:'entry',b:'lift'},{a:'lift',b:'roof'}]};
  assert.equal(viaSection(campus,'entry','roof'),'lift');
  assert.equal(viaSection(campus,'roof','entry'),'lift');assert.equal(viaSection(campus,'entry','missing'),null);
});
test('guided tours include every public venue at a walkable neighborhood scale',()=>{
  const maximum={sundownzoo:650,bluecurrent:550,palmettomall:300,vicemedical:180,gellhornmedical:180,viceprecinct:180,ambrosiaprecinct:180,palmmarket:110,gellhornmarket:110,corner24:75,keypantry:75,gulfstar:75,keysfuel:75,airport:750,vicearms:50,harborarms:50,tackle:50};
  assert.deepEqual(Object.keys(campusDistances).sort(),Object.keys(maximum).sort());
  for(const [id,metres] of Object.entries(campusDistances)){
    assert(metres>5&&metres<=maximum[id],id+' '+metres+' metres');
    assert(metres/walkingPace<(id==='airport'||id==='sundownzoo'?9:7)*60,id);
  }
});
