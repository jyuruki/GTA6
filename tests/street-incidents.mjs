import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../sim.js';
import {createStreetIncidents} from '../street-incidents.js';
import {actorGeometry,actorMovement,articulatePoint} from '../actor-model.js';

test('minor taps draw one reaction, harder collisions draw witnesses and clear the lane again',()=>{
  const scenes=createStreetIncidents(),events=[],player={x:0,z:0},van={...player,a:0,style:'van',driver:'traffic',speed:.6,id:29,
    nav:{edge:{lanes:2,w:17},laneIndex:1,lateralOffset:5.4}},car={...player,style:'sedan'};
  const walkers=[3,7,12,19,25,35].map(x=>({x,z:1,a:0,walk:2}));
  const hit=(speed,t)=>scenes.react(car,van,speed,player,t,player,walkers,e=>events.push(e));
  hit(2,0);hit(2,1);assert.deepEqual(events,['driver-horn']);assert.ok(walkers.every(p=>!p.reaction));assert.ok(!van.hazards);
  hit(12,3);hit(13,3.1);assert.ok(van.hazards);assert.equal(scenes.speedLimit(van,5),0);
  assert.equal(scenes.pullOver(van,5.2),6.5);assert.ok(scenes.watch(walkers[0],5));assert.equal(walkers[0].pose,'phone');
  assert.ok(walkers[3].reaction);assert.equal(walkers[4].reaction,undefined);
  assert.ok(scenes.update(5,player,[van,car],p=>p.x>1.4));assert.equal(scenes.drivers.length,1);
  assert.equal(scenes.speedLimit({...car,x:0,z:10,a:0},6),7.1);assert.equal(scenes.speedLimit({...car,x:20,z:10,a:0},6),Infinity);
  assert.ok(scenes.update(15,player,[van,car],()=>true));assert.equal(scenes.drivers.length,0);assert.ok(!van.hazards);
  assert.ok(!scenes.watch(walkers[0],15));assert.equal(walkers[0].pose,undefined);assert.equal(scenes.speedLimit(van,15),Infinity);
});
test('on-road relative impacts trigger the street scene through both vehicles’ driving physics',()=>{
  const events=[],from={x:-100,z:-2.1},to={x:100,z:-2.1};
  const g=createGame({bounds:{minX:-200,maxX:200,minZ:-200,maxZ:200},
    roads:[{x1:-100,z1:0,x2:100,z2:0,w:12}],blocks:[],places:[],spawn:{x:0,z:0,a:0},ground:()=>'land'},{event:e=>events.push(e)});
  try{
    g.start('free');g.cars.splice(0,g.cars.length,g.vehicle);
    const traffic={id:301,style:'sedan',x:-3.35,z:0,a:Math.PI/2,speed:15,cruise:15,driver:'traffic',nav:{from,to,edge:{length:200,w:10},t:99}};
    g.cars.push(traffic);
    for(let i=0;i<6;i++)g.update(1/60,{});
    assert.ok(traffic.hazards&&traffic.incident);
    // Switch the affected car to a different role (e.g. the player boards it).
    // A stale driver or blocker must not be left at its original location.
    traffic.driver=null;g.update(.12,{});
    assert.equal(traffic.incident,undefined);
  }finally{g.destroy()}
});
test('crew and working actors have finite, distinct meshes and seated/handheld poses in both renderers',()=>{
  const actor={x:3,z:10,lead:'Jason',color:'#c4a275'};
  for(const detailed of [false,true]){
    const pose=name=>actorGeometry({...actor,pose:name},detailed);
    const maxY=g=>Math.max(...g.vertices.map(v=>v[1]));
    assert.ok(maxY(pose('helm'))+.25<maxY(pose('idle')));assert.ok(maxY(pose('wave'))>maxY(pose('helm')));
    assert.ok(pose('carry').faces.some(f=>f.color==='#aa805b'));assert.ok(pose('phone').faces.some(f=>f.color==='#242d37'));
    assert.ok(pose('line').faces.some(f=>f.color==='#d5bb86'));
    for(const name of ['watch','talk','carry','helm','fish','sit','wave','line']){
      const g=pose(name),motion=actorMovement({...actor,pose:name},3);
      for(const v of g.vertices)assert.ok(articulatePoint(v,motion,g.headZ).every(Number.isFinite),name);
    }
    const g=pose('talk'),head=g.vertices.find(v=>v[3]===32);
    assert.notDeepEqual(articulatePoint(head,actorMovement({...actor,pose:'talk'},1),g.headZ),articulatePoint(head,actorMovement({...actor,pose:'talk'},3),g.headZ));
  }
});

import {stageCrewConversation} from '../crew-conversation.js';
test('the opening camera shows both partners and cuts to the responding speaker',()=>{
  const parked={x:85,z:31,a:.7},frame={people:[{x:33,z:15}],cam:{x:0}};
  const intro={title:'Welcome to Vice City',count:2,speaker:'Lucia'};
  stageCrewConversation(frame,intro,parked,0,1,()=>4);
  assert.equal(frame.people.length,3);assert.equal(frame.people.find(p=>p.pose==='talk').lead,'Lucia');
  const first=frame.cam;
  stageCrewConversation(frame,{...intro,speaker:'Jason'},parked,0,.2,()=>4);
  assert.equal(frame.people.length,3);assert.equal(frame.people.find(p=>p.pose==='talk').lead,'Jason');
  assert.notEqual(frame.cam.x,first.x);assert.ok(frame.cam.y>5);
});

test('a struck driver goes to the verge, returns, and physically drives forward with the player still parked behind',()=>{
  const from={x:0,z:400,neighbors:[]},to={x:0,z:-400,neighbors:[]};
  const g=createGame({roads:[{x1:0,z1:-400,x2:0,z2:400,w:11}],bounds:{minX:-500,maxX:500,minZ:-500,maxZ:500},
    places:[],blocks:[],spawn:{x:2.31,z:13,a:0},ground:()=>'land'});
  try{
    g.start('free');g.cars.splice(0,g.cars.length,g.vehicle);g.vehicle.speed=21;
    const npc={id:88,x:2.31,z:0,a:0,style:'sedan',driver:'traffic',speed:5,cruise:9,damaged:0,
      nav:{from,to,edge:{length:800,w:11,lanes:1},t:400,laneIndex:0,lateralOffset:2.31}};
    g.cars.push(npc);
    const phases=new Set();
    for(let i=0;i<18*60;i++){
      g.update(1/60,{});
      if(npc.hazards)phases.add('hazards');
      const driver=npc.incident?.driver;
      if(driver?.pose==='watch'&&g.people.includes(driver))phases.add('curb');
      if(!npc.incident&&npc.speed>6&&npc.z<-20)phases.add('resumed');
    }
    assert.deepEqual([...phases],['hazards','curb','resumed']);assert.equal(g.player.speed,0);
  }finally{g.destroy()}
});
