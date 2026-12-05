import assert from 'node:assert/strict';
import test from 'node:test';
import {getSoftwareVehicleGeometry} from '../render.js';

// Inspect the vertices sent to the 3D renderers. Updating the simulation's
// crush numbers alone used to pass the collision tests with an intact car.
function body(mesh) {
  let nose=Infinity, tail=-Infinity, headlights=0, taillights=0;
  for(let i=0;i<mesh.length;i+=10) {
    const z=mesh[i+2], material=mesh[i+9];
    if(material===23 || material===24)continue; // tyre and wheel
    nose=Math.min(nose,z); tail=Math.max(tail,z);
    if(material===4 && z < -1.65)headlights++;
    if(material===19 && z > 1.6)taillights++;
  }
  return {nose,tail,headlights,taillights};
}
test('hard impacts move the rendered body and extinguish only lamps on the struck end',()=>{
  for(const style of ['sport','coupe','sedan','suv','van','taxi','police']){
    const geometry=crush=>getSoftwareVehicleGeometry(style,'#b52a42',crush);
    const clean=geometry(), intact=body(clean);
    assert.ok(intact.headlights && intact.taillights,style);
    const front=body(geometry([.82,0,0,0])),rear=body(geometry([0,.82,0,0]));
    assert.ok(front.nose>intact.nose+.30 && rear.tail<intact.tail-.30,style);
    assert.equal(front.tail,intact.tail); assert.equal(rear.nose,intact.nose);
    assert.equal(front.headlights,0); assert.equal(front.taillights,intact.taillights);
    assert.equal(rear.taillights,0); assert.equal(rear.headlights,intact.headlights);
    assert.deepEqual(geometry([0,0,0,0]),clean);
  }
});
