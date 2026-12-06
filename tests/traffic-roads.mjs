import assert from 'node:assert/strict';
import test from 'node:test';
import {createGame} from '../sim.js';
import {signalState} from '../road-signals.js';

const road=(x1,z1,x2,z2,more={})=>({x1,z1,x2,z2,w:12,...more});
function city(roads,spawn,blocks=[]){
  const g=createGame({spawn,roads,blocks,solids:[],places:[],ground:()=>'land',
    bounds:{minX:-300,minZ:-300,maxX:300,maxZ:300}});
  g.start('free');g.cars.splice(0,g.cars.length,g.vehicle);
  return g;
}
const clock=.05;
function drive(g,seconds,observe=()=>{}){
  for(let i=0;i<seconds/clock&&g.autoDriving;i++){g.update(clock);observe();}
}

test('one-way ramp routing respects partial edges, opposite pins, and a loop back to an entrance',()=>{
  const ramp=road(0,0,0,-100,{oneWay:true,roadClass:'ramp',exitNumber:12,exitName:'Downtown',direction:'exit'});
  for(const loop of [false,true]){
    const roads=[ramp];
    if(loop)roads.push(road(0,-100,30,-100),road(30,-100,30,0),road(30,0,0,0));
    const g=city(roads,{x:0,z:-50,a:0});
    try{
      assert.equal(g.startAutoDrive({x:0,z:-25}),loop);
      if(loop){
        const path=g.waypointRoute({x:0,z:-25});
        assert.ok(path.some(q=>q.x===30));
        assert.ok(path.some(q=>q.viaRoad?.exitNumber===12));
      }
      assert.ok(g.startAutoDrive({x:0,z:-90}));
      assert.ok(g.autoDriveRoute.some(q=>q.viaRoad?.direction==='exit'));
    }finally{g.destroy()}
  }
});

test('auto-drive and AI stop before the painted line and resume on the permitted phase',()=>{
  const arm={x:0,z:11,dx:0,dz:-1,group:0,offset:20,back:11};
  const a=road(0,80,0,0,{signalAtEnd:arm}),b=road(0,0,0,-100);
  const g=city([a,b],{x:2.3,z:54,a:0});
  try{
    assert.equal(signalState(0,20,0),'red');assert.ok(g.startAutoDrive({x:0,z:-70}));
    let waiting=0,crossed=false,held=false;
    drive(g,90,()=>{
      if(g.time<23.99){
        assert.ok(g.player.z>=arm.z+2.3,'front bumper crossed red');
        if(g.player.speed<.15&&g.player.z<arm.z+4.5){waiting+=clock;held=g.autoDriving;}
      }
      if(g.player.z<arm.z-2)crossed=true;
    });
    assert.ok(held&&waiting>12,'stops for a full red without attempting a detour');
    assert.ok(crossed);assert.equal(g.player.speed,0);assert.equal(g.toast,'Arrived at waypoint');
    // NPC and player run the same stop-line rule and simulation clock.
    const n=city([a,b],{x:-6,z:52,a:0});
    try{
      const end={x:0,z:0,neighbors:[]},from={x:0,z:80},next={x:0,z:-100,neighbors:[]};
      const edge={...a,a:from,b:end,length:80},out={...b,a:end,b:next,length:100};
      end.neighbors.push({node:next,edge:out});next.neighbors.push({node:end,edge:out});
      const npc={x:2.52,z:45,a:0,id:999,style:'sedan',speed:7,driver:'traffic',cruise:10,nav:{from,to:end,edge,t:35}};
      n.cars.push(npc);
      let waited=false;
      for(let i=0;i<680;i++){n.update(clock);if(n.time<23.99){assert.ok(npc.z>arm.z+2);if(npc.signalWait&&npc.speed<.2)waited=true;}}
      assert.ok(waited&&npc.z<arm.z-4,'NPC resumed when green');
    }finally{n.destroy()}
  }finally{g.destroy()}
});

test('same-direction lanes pass a slower moving lead without crossing the median',()=>{
  const h=road(0,150,0,-150,{w:18,lanes:2,laneWidth:3.5,medianWidth:1.3,roadClass:'freeway'});
  const g=city([h],{x:5.9,z:105,a:0});
  try{
    const a={x:0,z:150},b={x:0,z:-150,neighbors:[]},edge={...h,a,b,length:300};
    const slow={x:5.9,z:77,a:0,id:810,style:'van',speed:7,cruise:7,driver:'traffic',
      nav:{from:a,to:b,edge,t:73,laneIndex:1,laneReview:Infinity}};
    g.cars.push(slow);assert.ok(g.startAutoDrive({x:0,z:-110}));
    let passed=false,shifted=false,minimum=Infinity;
    drive(g,30,()=>{
      minimum=Math.min(minimum,g.player.x);
      if(g.player.x<3.65&&Math.abs(g.player.z-slow.z)<13)shifted=true;
      if(g.player.z<slow.z-5)passed=true;
    });
    assert.ok(shifted&&passed,'overtake in adjacent travel lane');assert.ok(minimum>1);
    assert.equal(g.vehicleHealth,100);assert.equal(g.toast,'Arrived at waypoint');
  }finally{g.destroy()}
});

test('an obstructed road replans through the other streets, and a sole route waits then resumes',()=>{
  for(const detour of [true,false]){
    const roads=[road(0,110,0,-80),road(0,-80,0,-150)];
    if(detour)roads.push(road(0,110,48,110),road(48,110,48,-80),road(48,-80,0,-80));
    const g=city(roads,{x:2.5,z:68,a:0});
    try{
      const block=[];
      for(const x of [-5,-2.5,0,2.5,5]){
        const car={x,z:26,a:0,id:911+block.length,style:'van',speed:0};g.cars.push(car);block.push(car);
      }
      assert.ok(g.startAutoDrive({x:0,z:-120}));
      let tookDetour=false,waited=false;
      drive(g,detour?200:88,()=>{
        if(g.player.x>32)tookDetour=true;
        if(g.autoDriveStatus.includes('obstructed'))waited=true;
      });
      if(detour){assert.ok(tookDetour,'took connected alternate streets');}
      else{
        assert.ok(g.autoDriving&&waited,'kept the pin and waited for the reopening');
        g.cars.splice(0,g.cars.length,g.vehicle);
        drive(g,120);
      }
      assert.equal(g.toast,'Arrived at waypoint');
    }finally{g.destroy()}
  }
});

test('a driver approaching a one-way slip road from the opposing carriageway reaches a legal entry first',()=>{
  const main={roadClass:'freeway',lanes:2,laneWidth:3.5,medianWidth:2,w:18};
  const roads=[road(-65,0,0,0,main),road(0,0,100,0,main),
    road(0,0,48,18,{oneWay:true,roadClass:'ramp',exitNumber:8,direction:'exit'}),road(48,18,48,65)];
  const g=city(roads,{x:45,z:-4,a:-Math.PI/2});
  try{
    const route=g.waypointRoute({x:48,z:54}),ramp=route.findIndex(p=>p.viaRoad?.direction==='exit');
    assert.ok(ramp>=2);
    const leg=route[ramp-1],before=route[ramp-2];
    assert.equal(leg.x,0);
    assert.ok(before.x<0,'oncoming carriageway cannot turn across the median onto the off-ramp');
  }finally{g.destroy()}
});

test('clear straight roads use the actual vehicle speed, then brake for a right angle and the pin',()=>{
  function run(style){
    const highway=road(0,1380,0,0,{w:17,lanes:2,laneWidth:3.6,medianWidth:1,roadClass:'highway'});
    const street=road(0,0,230,0, {w:17,lanes:2,laneWidth:3.6,medianWidth:1});
    const g=createGame({spawn:{x:5.9,z:1300,a:0},roads:[highway,street],blocks:[],solids:[],places:[],ground:()=>'land',
      bounds:{minX:-500,maxX:500,minZ:-500,maxZ:1600}});
    try{
      g.start('free');g.cars.splice(0,g.cars.length,g.vehicle);g.vehicle.style=style;
      g.startAutoDrive({x:170,z:0});let peak=0,bend=0;
      drive(g,130,()=>{peak=Math.max(peak,g.vehicle.speed);if(Math.hypot(g.vehicle.x,g.vehicle.z)<12)bend=Math.max(bend,g.vehicle.speed)});
      assert.equal(g.toast,'Arrived at waypoint');assert.equal(g.vehicleHealth,100);
      assert(bend<18&&peak>2*bend,style+' brakes before turning');return peak;
    }finally{g.destroy()}
  }
  const sport=run('sport'),van=run('van');assert(sport>41&&sport<=43.01);assert(van>26.5&&van<=28.01);
});

test('auto-drive lets faster traffic clear the passing lane, then overtakes a moving 40 mph lead',()=>{
  const h=road(0,1800,0,-400,{w:18,lanes:2,laneWidth:3.5,medianWidth:1.3,roadClass:'freeway'});
  const g=createGame({spawn:{x:5.9,z:1500,a:0},roads:[h],blocks:[],solids:[],places:[],ground:()=>'land',
    bounds:{minX:-50,maxX:50,minZ:-420,maxZ:1820}});
  try{
    g.start('free');g.cars.splice(0,g.cars.length,g.vehicle);g.vehicle.speed=24;
    const from={x:0,z:1800},to={x:0,z:-400,neighbors:[]},edge={...h,a:from,b:to,length:2200};
    const npc=(id,x,z,speed,laneIndex)=>({id,x,z,style:'sedan',a:0,driver:'traffic',cruise:speed,speed,
      nav:{from,to,edge,t:1800-z,laneIndex,lateralOffset:x,laneReview:Infinity}});
    const lead=npc(481,5.9,1456,18,1),passingCar=npc(482,2.4,1513,33,0);
    g.cars.push(lead,passingCar);assert(g.startAutoDrive({x:0,z:650}));
    let passed=false,returned=false,rearCleared=false;
    drive(g,80,()=>{
      if(passingCar.z<g.player.z-9)rearCleared=true;
      if(!rearCleared)assert(g.player.x>4.45,'cut across the fast overtaker');
      if(g.player.z<lead.z-8){passed=true;if(g.player.x>5.15&&g.player.z>750)returned=true;}
      assert(g.player.x>1,'crossed median');
    });
    assert(passed&&returned,'completed the pass and rejoined the travel lane');
    assert.equal(g.vehicleHealth,100);assert.equal(g.toast,'Arrived at waypoint');
  }finally{g.destroy()}
});
