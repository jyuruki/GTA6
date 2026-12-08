import assert from 'node:assert/strict';
import test from 'node:test';
import {createGame} from '../sim.js';

const street={x1:0,z1:240,x2:0,z2:-900,w:8.1,lanes:1,laneWidth:3.2,medianWidth:0,roadClass:'local'};
function setup(road=street,solids=[]){
  const x=road.laneWidth*(road.lanes-.5)+(road.medianWidth||0)/2;
  const game=createGame({spawn:{x,z:180,a:0},roads:[road],places:[],blocks:[],solids,
    bounds:{minX:-80,minZ:-950,maxX:80,maxZ:300},ground:()=>'land'});
  game.start('free');
  game.cars.splice(0,game.cars.length,game.vehicle);
  const north={x:0,z:-900,neighbors:[]},south={x:0,z:240,neighbors:[]};
  const edge={...road,a:south,b:north,length:1140};
  function driver(id,z,speed,laneIndex=0,opposing=false){
    const from=opposing?north:south,to=opposing?south:north;
    const offset=road.laneWidth*(laneIndex+.5)+(road.medianWidth||0)/2;
    const car={id,x:opposing?-offset:offset,z,style:'sedan',a:opposing?Math.PI:0,driver:'traffic',cruise:speed,speed,
      nav:{from,to,edge,t:Math.abs(z-from.z),laneIndex,lateralOffset:offset,laneReview:Infinity}};
    game.cars.push(car);
    return car;
  }
  return {game,driver};
}
function run(g,observe){
  assert(g.startAutoDrive({x:0,z:-360}));
  for(let i=0;i<1800&&g.autoDriving;i++){
    g.update(.05);
    observe();
  }
  assert.equal(g.toast,'Arrived at waypoint');
  assert.equal(g.vehicleHealth,100);
}

test('local-road auto-drive waits for oncoming traffic, passes two cars and rejoins before the pin',()=>{
  const {game:g,driver}=setup();
  try{
    const first=driver(991,145,7),second=driver(992,134,7),incoming=driver(993,74,15,0,true);
    let cleared=false,passedFirst=false,passedQueue=false,returned=false;
    g.vehicle.speed=12;
    run(g,()=>{
      if(incoming.z>g.player.z+5)cleared=true;
      if(!cleared)assert(g.player.x>.8,'entered the path of oncoming traffic');
      if(Math.abs(first.z-g.player.z)<3&&g.player.x<-.7)passedFirst=true;
      if(Math.abs(second.z-g.player.z)<3&&g.player.x<-.7)passedQueue=true;
      if(g.player.z<second.z-12&&g.player.x>1.2&&g.player.z>-270)returned=true;
      if(g.player.z<first.z+4&&g.player.z>second.z-4)assert(g.player.x<0,'cut back into the queue');
    });
    assert(cleared&&passedFirst&&passedQueue&&returned,'completed the queue pass');
  }finally{g.destroy()}
});

test('a clear third lane can be reached through a gap even when the adjacent lane is blocked ahead',()=>{
  const road={...street,w:28,lanes:3,laneWidth:3.5,medianWidth:2,roadClass:'freeway'};
  const {game:g,driver}=setup(road);
  try{
    const lead=driver(994,148,6,2),beside=driver(995,144,6,1);
    let passedBoth=false;
    run(g,()=>{
      assert(g.player.x>1,'crossed the divided median');
      if(Math.abs(g.player.z-lead.z)<4&&Math.abs(g.player.z-beside.z)<7&&g.player.x<4.2)passedBoth=true;
    });
    assert(passedBoth,'reached and used the inside travel lane');
  }finally{g.destroy()}
});

test('a divider blocks the initial crossing and the driver takes the opening beyond it',()=>{
  // The opposing lane itself is empty. A centreline-only check would select it
  // without noticing the low wall across the entry path.
  const wall={x:0,z:158,w:.42,d:62,h:1.2};
  const {game:g,driver}=setup(street,[wall]);
  try{
    const slow=driver(996,151,5);
    let crossed=false,passed=false;
    run(g,()=>{
      if(g.player.z>129)assert(g.player.x>1,'cut through the divider');
      if(g.player.z<124&&g.player.x<0)crossed=true;
      if(crossed&&g.player.z<slow.z-9&&g.player.x>1.2&&g.player.z>-270)passed=true;
    });
    assert(passed,'passed after the physical opening');
  }finally{g.destroy()}
});

test('a distant opposing vehicle leaves time to complete a short pass',()=>{
  const {game:g,driver}=setup();
  try{
    const slow=driver(997,156,5),incoming=driver(998,-95,8,0,true);
    let passed=false,back=false;
    g.vehicle.speed=11;
    run(g,()=>{
      if(g.player.z<slow.z-5&&g.player.x<0&&g.player.z>incoming.z+15)passed=true;
      if(passed&&g.player.x>1.2&&g.player.z>incoming.z+12)back=true;
    });
    assert(passed&&back,'used the available time gap and returned before meeting the opposing car');
  }finally{g.destroy()}
});
