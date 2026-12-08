import assert from 'node:assert/strict';
import test from 'node:test';
import {createAirSupport} from '../police-air.js';
import {visitAirSupport} from '../response-models.js';
import {getSoftwareVehicleGeometry} from '../render.js';
import {buildWorld} from '../world.js';
import {createGame} from '../sim.js';
import {seatedActors} from '../vehicle-cabin.js';
import {actorKey} from '../actor-model.js';
import {finishVehicleTransition} from './helpers/vehicle-transition.js';

const point=(x,z)=>({x,z});
const gap=(a,b)=>Math.hypot(a.x-b.x,(a.y||0)-(b.y||0),a.z-b.z);
function aerialMap(){
  return {ground:()=>'land',places:[{id:'airport',x:180,z:8}],blocks:[],
    policeStations:[{id:'station',road:point(-120,0),door:point(-120,6)}]};
}
test('air dispatch lifts off from fixed pads, searches, loses indoor sight and returns to the same pads',()=>{
  let wall=false;
  const w=aerialMap(),spatial={hitAtHeight:()=>wall},service=createAirSupport(w,spatial);
  const player=point(0,0),units=service.units;assert.equal(units.length,2);
  const step=(seconds,stars,hidden=false)=>{
    let seen=false;
    for(let i=0;i<Math.round(seconds*10);i++){
      const prev=units.map(u=>({...u}));seen=service.tick(.1,stars,stars?player:null,player,hidden);
      units.forEach((u,j)=>assert(gap(u,prev[j])<7.3,'continuous flight or vertical landing'));
    }
    return seen;
  };
  step(12,3);assert(units.every(u=>u.phase==='parked'));
  step(7.5,4);assert(units.every(u=>u.phase==='parked'));
  step(1,4);const first=units.find(u=>u.phase==='launch');assert(first);assert.equal(gap(first,first.base),0);
  step(3,4);assert(first.y>first.base.y+.5);assert.equal(first.x,first.base.x);
  assert(step(22,4));assert.equal(first.phase,'orbit');assert(first.beam);assert(units.some(u=>u.phase==='parked'));
  wall=true;assert.equal(step(.6,4),false);wall=false;
  assert.equal(step(.9,4,true),false);assert(step(1,4));
  step(15,5);assert(units.some(u=>u.phase==='parked'));step(10,5);
  assert(units.every(u=>u.phase!=='parked'));const snap=service.snapshot(),caseData=service.caseData();
  const restored=createAirSupport(w,spatial);restored.restore(snap);restored.resetCase(caseData);
  for(let i=0;i<units.length;i++){assert.equal(restored.units[i].phase,units[i].phase);assert.equal(gap(restored.units[i],units[i]),0)}
  const at=units.map(u=>({...u}));service.resetCase();units.forEach((u,i)=>assert.equal(gap(u,at[i]),0));
  step(65,0);assert(units.every(u=>u.phase==='parked'&&u.rpm===0&&gap(u,u.base)===0));
});

test('rotor geometry animates and both 3D renderers share the distinct emergency bodies',()=>{
  const air=createAirSupport(aerialMap(),{hitAtHeight:()=>false}),u=air.units[0];
  const mesh=()=>{const faces=[];visitAirSupport([u],[u.x+14,8,u.z+6],(a,b,c)=>faces.push(...a,...b,...c));return faces};
  const stopped=mesh();u.rotor=.52;const spinning=mesh();
  assert.equal(stopped.length,spinning.length);assert(stopped.length>1200);assert.notDeepEqual(stopped,spinning);
  assert(spinning.every(Number.isFinite));
  const ordinary=getSoftwareVehicleGeometry('van','#34494a'),van=getSoftwareVehicleGeometry('van','#34494a',null,'swat');
  assert(van.length>ordinary.length);assert(van.some((v,i)=>i%10===9&&v===6));
  const first={officer:true,id:'guard'};assert.notEqual(actorKey(first,true),actorKey({...first,swat:true},true));
});
test('a five-star campaign call brings physical SWAT vehicles and two individually seated officers through their doors',()=>{
  const w=buildWorld({box(){},cyl(){},tri(){},quad(){},water(){},material(){}}),g=createGame(w);
  try{
    g.start('free');const vans=g.cars.filter(v=>v.driver==='police'&&v.livery==='swat');assert(vans.length);
    const bay={...vans[0]},riders=seatedActors(vans[0],[0,90,0],{height:0,bank:0,pitch:0});
    assert.equal(riders.length,2);assert(riders.every(p=>p.swat&&p.officer));
    g.act('interact');finishVehicleTransition(g);
    let volleys=0,arrived=null;
    for(let i=0;i<1100;i++){
      // A passing vehicle can knock the on-foot player down during dispatch.
      // Wait for the next available shot before counting that volley.
      if(i%40===0&&volleys<5&&g.fireWeapon())volleys++;
      g.update(.1);g.health=100;
      const v=vans.find(v=>v.officerOnFoot?.phase==='pursue'&&v.passengerOnFoot?.phase==='pursue');
      if(v){arrived=v;break}
    }
    assert.equal(g.heat,5);assert(arrived);assert(gap(arrived,bay)>35);
    assert.equal(seatedActors(arrived,[0,90,0],{height:0,bank:0,pitch:0}).length,0);
    assert.equal(g.people.filter(p=>p===arrived.officerOnFoot.actor||p===arrived.passengerOnFoot.actor).length,2);
    assert(arrived.passengerOnFoot.actor.swat&&arrived.officerOnFoot.actor.swat);
    assert.notEqual(arrived.passengerOnFoot.actor.id,arrived.officerOnFoot.actor.id);
    assert(g.policeAir.some(u=>u.phase==='orbit'));
  }finally{g.destroy()}
});
