import assert from 'node:assert/strict';
import test from 'node:test';
import {vehicleReport,vehicleStreets,wantedCard} from '../wanted.js';
import {createPoliceDispatch} from '../police-dispatch.js';

test('dispatch saves a vehicle description by value, changes it on a new report and resets the case',()=>{
  const world={kind:'state',places:[],policeStations:[],venues:[],solids:[]};
  const dispatch=createPoliceDispatch(world,{edges:[]},[],null,{},()=>true,()=>{},()=>0);
  const at={x:31,z:-22},car={model:'Faro',color:'#c0555e',style:'sport',a:Math.PI/2,speed:24};
  dispatch.report(at,2,car);
  car.color='#202020';car.speed=0;
  assert.equal(dispatch.reportedRide.label,'Red Faro');
  assert.equal(dispatch.reportedRide.speed,24);
  const saved=JSON.parse(JSON.stringify(dispatch.caseSnapshot()));
  dispatch.end();assert.equal(dispatch.reportedRide,null);
  dispatch.resumeCase(saved,2,at);
  assert.deepEqual(dispatch.reportedRide,saved.reportedRide);
  dispatch.report(at,2,car);assert.equal(dispatch.reportedRide.label,'Black Faro');
  dispatch.report(at,2);assert.equal(dispatch.reportedRide,null);
  delete saved.reportedRide;
  dispatch.resumeCase(saved,2,at);assert.equal(dispatch.reportedRide,null);
  assert.equal(vehicleReport({style:'constructor'}),null);
});

test('a moving vehicle report orders the same road destinations by recorded direction',()=>{
  const roads=[{x:0,z:20},{x:50,z:0},{x:0,z:-70}],origin={x:0,z:0};
  assert.equal(vehicleStreets(roads,origin,null),roads);
  const car={style:'suv',speed:13,a:0};
  assert.deepEqual(vehicleStreets(roads,origin,vehicleReport(car)),roads.slice().reverse());
  assert.equal(vehicleStreets(roads,origin,vehicleReport({...car,a:Math.PI/2}))[0],roads[1]);
  assert.deepEqual(vehicleStreets(roads,origin,vehicleReport({...car,speed:-9})),roads);
  assert.equal(vehicleStreets(roads,origin,vehicleReport({...car,speed:0})),roads);
});

test('wanted display separates stars, state, vehicle, response and fractional progress',()=>{
  const status={heat:5,heatEscape:.561,policeAir:[{phase:'orbit'},{phase:'return'}],specialResponse:1,
    reportedRide:vehicleReport({style:'van',color:'#62a7a4'}),wantedState:'SEARCH',custodyProgress:0};
  assert.deepEqual(wantedCard(status),{level:5,phase:'SEARCH',pct:56,label:'SEARCH',ride:'Teal Van',response:'SWAT · AIR 1'});
  status.heat=2;status.custodyProgress=.316;status.wantedState='PURSUIT';
  assert.equal(wantedCard(status).label,'Arrest 32%');
  assert.equal(wantedCard(status).response,'');
  assert.equal(wantedCard({heat:0}),null);
});
