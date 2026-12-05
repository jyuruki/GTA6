import assert from 'node:assert/strict';
import test from 'node:test';
import {getSoftwareVehicleGeometry} from '../render.js';
import {damageVehicle} from '../damage.js';
import {vehicleDamageProfile} from '../bodywork.js';
import {createCollisionWorld} from '../physics.js';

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

test('a parking impact leaves the rendered bumper and its contact distance near the intact dimensions',()=>{
  const wall=createCollisionWorld({
    bounds:{minX:-80,maxX:80,minZ:-80,maxZ:80},blocks:[{x:0,z:0,w:70,d:.05}],solids:[],ground:()=>'land'
  });
  function barrierImpact(mph){
    const car={x:0,z:8,a:0,style:'sport'};
    damageVehicle(car,mph*.44704,0,1);
    const mesh=body(getSoftwareVehicleGeometry(car.style,'#b52a42',vehicleDamageProfile(car)));
    wall.move(car,0,0,-18);
    return {...mesh,contact:car.z,wear:car.damaged||0};
  }
  const intact=barrierImpact(0);
  assert.deepEqual(barrierImpact(5),intact);
  const low=barrierImpact(10);
  assert.ok(low.nose-intact.nose>0 && low.nose-intact.nose<.035);
  assert.ok(intact.contact-low.contact>0 && intact.contact-low.contact<.035);
  assert.equal(low.headlights,intact.headlights);
  assert.equal(low.wear,0);
  const hard=barrierImpact(40);
  assert.ok(hard.nose-intact.nose>.27 && intact.contact-hard.contact>.27);
  assert.ok(hard.headlights<intact.headlights && hard.wear>.1);
});
