import assert from 'node:assert/strict';
import test from 'node:test';
import {createPolicePerception,interceptStreet,allyBlocksShot} from '../police-tactics.js';
import {tickPoliceFire} from '../police-fire.js';

test('throttled cruiser perception stores an observation rather than tracking a hidden live object',()=>{
  let probes=0,visible=true;
  const observe=createPolicePerception(()=>{probes++;return visible});
  const car={},player={x:12,z:3};
  assert.deepEqual(observe(car,player,0).position,{x:12,z:3});
  player.x=34;visible=false;
  for(let t=.01;t<.18;t+=.01)assert.deepEqual(observe(car,player,t).position,{x:12,z:3});
  assert.equal(probes,1,'one raycast batch per observation interval');
  assert.equal(observe(car,player,.19),null);
  visible=true;
  assert.deepEqual(observe(car,player,.4).position,{x:34,z:3});
  assert.equal(observe(car,player,.41,false),null,'entering a hidden interior cancels contact immediately');
});

test('backup intercepts observed travel on a road while the lead unit follows the report',()=>{
  const graph={nearestEdge:p=>({point:{x:p.x,z:0},edge:{w:12}})};
  const report={x:10,z:0},velocity={x:18,z:0};
  assert.equal(interceptStreet(graph,report,velocity,0),report);
  const backup=interceptStreet(graph,report,velocity,2);
  assert.ok(backup.x>report.x+20&&backup.x<report.x+49);
  assert.equal(backup.z,0);
  assert.equal(interceptStreet(graph,report,{x:0,z:18},2),report,'do not intercept across off-road ground');
  assert.equal(interceptStreet(graph,report,{x:1,z:0},2),report,'stationary suspects do not need an interception');
});

test('officers hold a committed shot when a partner crosses the firing lane',()=>{
  const officer={id:'backup',actor:{x:0,z:0}},player={x:0,z:-12},ally={x:0,z:-6};
  assert.equal(allyBlocksShot(officer.actor,player,[officer.actor],officer.actor),false);
  assert.equal(allyBlocksShot(officer.actor,player,[ally],officer.actor),true);
  ally.x=2;assert.equal(allyBlocksShot(officer.actor,player,[ally],officer.actor),false);
  let shots=0;
  const step=()=>tickPoliceFire(officer,.05,{stars:4,player,
    fireLine:(from,to)=>!allyBlocksShot(from,to,[ally],officer.actor),shoot:()=>shots++},()=>true,()=>true);
  for(let i=0;i<20;i++)step();
  assert.equal(officer.fire.phase,'aim');
  ally.x=0;
  for(let i=0;i<25;i++)step();
  assert.equal(shots,0,'ally arriving during the aiming tell cancels the shot');
});

test('a helicopter relays only sampled positions and loses contact behind solid geometry',async()=>{
  const {createAirSupport}=await import('../police-air.js');
  let wall=false;
  const world={ground:()=>'land',places:[],blocks:[],policeStations:[{id:'pad',road:{x:-120,z:0},door:{x:-120,z:6}}]};
  const air=createAirSupport(world,{hitAtHeight:()=>wall}),player={x:0,z:0};
  for(let i=0;i<450;i++)air.tick(.1,4,{x:0,z:0},player,false);
  assert.ok(air.contact);
  const sampled={...air.contact.position};
  player.x=12;wall=true;
  air.tick(.01,4,{x:0,z:0},player,false);
  if(air.contact)assert.deepEqual(air.contact.position,sampled,'between scans, no live coordinates leak into radio contact');
  for(let i=0;i<4;i++)air.tick(.1,4,{x:0,z:0},player,false);
  assert.equal(air.contact,null);
});

test('a shot at an old aim marker cannot pass through new cover after the player sidesteps',()=>{
  const f={id:'officer',actor:{x:0,z:0},fire:{phase:'aim',age:2,shots:1,mark:{x:0,z:-10},spot:null}};
  let shots=0;
  tickPoliceFire(f,.05,{stars:4,player:{x:3,z:-10},
    fireLine:(from,to)=>to.x!==0,shoot:()=>shots++},()=>true,()=>true);
  assert.equal(shots,0);
  assert.equal(f.fire.phase,'move');
});

test('ground responders cannot see a suspect through a terrain ridge',async()=>{
  const {createPoliceDispatch}=await import('../police-dispatch.js');
  const edge={a:{x:0,z:0},b:{x:100,z:0},w:12,length:100};
  const graph={edges:[edge],nearestEdge:p=>({point:{x:p.x,z:0},edge,d:Math.abs(p.z)}),route:(a,b)=>[{x:a.x,z:0},{x:b.x,z:0}]};
  for(const ridge of [false,true]){
    const world={places:[],blocks:[],bounds:{minX:-100,maxX:200,minZ:-100,maxZ:100},ground:()=>'land',
      heightAt:x=>ridge&&x>15&&x<25?8:0};
    const car={id:'patrol',postId:'patrol',driver:'police',policeDuty:'response',x:0,z:0,a:Math.PI/2,speed:0,style:'police'};
    const spatial={canPlace:()=>true,hitAtHeight:()=>false,touchesVehicle:()=>false,move:()=>[]};
    const dispatch=createPoliceDispatch(world,graph,[car],()=>{},spatial,()=>true,()=>{});
    dispatch.report({x:38,z:0},3);
    dispatch.tick(.1,3,{x:40,z:0},false,null,()=>{},()=>{},()=>{});
    assert.deepEqual(dispatch.caseSnapshot().lastKnown,{x:ridge?38:40,z:0});
    assert.equal(dispatch.phase,ridge?'DISPATCH':'PURSUIT');
  }
});
