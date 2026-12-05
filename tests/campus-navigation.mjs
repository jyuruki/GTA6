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
test('all seven major buildings have at least two hours of measured normal-pace walking',()=>{
  for(const id of ['palmettomall','sundownzoo','bluecurrent','vicemedical','gellhornmedical','viceprecinct','ambrosiaprecinct'])
    assert(campusDistances[id]/walkingPace>=7200,id);
  assert(campusDistances.palmmarket>2000);assert(campusDistances.keypantry>500);
  assert(!('gulfstar' in campusDistances));assert(!('keysfuel' in campusDistances));
});
