import assert from 'node:assert/strict';
import {createCollisionWorld} from '../physics.js';
import {createGame} from '../sim.js';

const bounds={minX:-200,maxX:200,minZ:-200,maxZ:200};
const vehicle=(x,z,a=0,style='sport')=>({x,z,a,style,speed:0});
const scene=(blocks=[],solids=[],ground=()=>'land')=>createCollisionWorld({bounds,blocks,solids,ground});
const wall={x:0,z:-10,w:100,d:.10};
{
  const city=scene([wall]),car=vehicle(0,10);
  const contacts=city.move(car,0,0,-70);
  assert(contacts.some(c=>c.nz>.99));
  assert(Math.abs(car.z-(-10+.05+2.22))<.006,'front bumper stops at a wall even if a single step crosses the entire building');
  city.move(car,0,12,-20);
  assert(Math.abs(car.x-12)<.01&&car.z>-7.74,'a glancing impact preserves tangential displacement');
  city.move(car,0,0,4);
  assert(car.z>-4,'a vehicle touching a wall can immediately reverse away');
}
{
  const city=scene([],[{x:0,z:0,r:.13}]),car=vehicle(.8,7);
  city.move(car,0,0,-18);
  assert(car.z>2.33&&car.z<2.37,'a narrow round pole clips the offset bumper');
  const miss=vehicle(1.15,7);city.move(miss,0,0,-18);
  assert(Math.abs(miss.z+11)<.001,'a pole outside the actual bumper clears the car');
  assert.equal(city.hit({x:.35,z:0},.25),true);
}
{
  const city=scene([],[{x:0,z:0,w:20,d:.1,a:.6}]);
  const car=vehicle(0,8);city.move(car,0,0,-18);assert(car.x!==0&&car.z>-8,'rotated guardrails deflect the car');
}
{
  const city=scene([{x:2.2,z:0,w:2,d:15}]),car=vehicle(0,0);
  city.move(car,Math.PI/2,0,0);
  assert(car.a>0&&car.a<.2,'the back corner cannot pivot through a wall');
}
{
  const city=scene([],[],(x,z)=>z<-3?'water':'land'),car=vehicle(0,10);
  city.move(car,0,0,-40);
  assert(Math.abs(car.z-(-3+2.22))<.01,'the bumper stops at the shore');
  const boat=vehicle(4,-9,Math.PI,'boat');city.move(boat,Math.PI,0,20,[],'water');
  assert(Math.abs(boat.z-(-3-2.4))<.01,'the hull stops on the water side');
}
{
  const city=scene(),parked=vehicle(0,0,Math.PI/2,'van'),car=vehicle(-10,0,Math.PI/2);
  const contacts=city.move(car,car.a,50,0,[car,parked]);assert(contacts.some(c=>c.obstacle.actor===parked));
  assert(Math.abs(car.x+2.49+2.22)<.01,'oriented van and coupe bumpers meet');
  const airborne={...parked,y:18,style:'seaplane'},below=vehicle(-10,0,Math.PI/2);
  city.move(below,below.a,50,0,[airborne]);assert(Math.abs(below.x-40)<.001);
}
{
  const roads=[{x1:0,z1:-150,x2:0,z2:150,w:30}];
  const w={bounds,roads,blocks:[],solids:[],places:[],spawn:{x:0,z:0,a:0},ground:()=>'land'};
  function brakeTest(hand,steer=1){
    const g=createGame(w);g.start('free');const v=g.vehicle;g.cars.splice(0,g.cars.length,v);v.speed=20;
    for(let i=0;i<18;i++)g.update(1/60,{handbrake:hand,steer});
    return {slip:Math.abs(v.lateral),roll:v.roll,a:v.a,speed:v.speed};
  }
  const road=brakeTest(false),slide=brakeTest(true);
  assert(slide.slip>road.slip&&slide.speed<road.speed,'handbrake trades rear grip and speed for slide');
  assert(road.roll>0&&road.a>0,'chassis rolls to the outside of a right turn');
}
{
  const world={bounds,roads:[{x1:0,z1:-150,x2:0,z2:150,w:30}],blocks:[],places:[],spawn:{x:0,z:5,a:0},ground:()=>'land'};
  const game=createGame(world);game.start('free');const car=game.vehicle;
  const parked={id:1001,...vehicle(0,-3.4,0,'sedan'),driver:null,damaged:0};
  game.cars.splice(0,game.cars.length,car,parked);car.speed=16;
  for(let i=0;i<36;i++)game.update(1/60,{});
  assert(parked.z<-4,'a rear-end strike transfers momentum to the parked car');
  assert(car.z-parked.z<4.46,'crushed ends close part of the old bumper gap');
  assert(createCollisionWorld(world).canPlace(car,[parked]),'actual deformed collision bodies remain separate during the push');
  assert(car.speed>0&&car.speed<12,'the striking vehicle loses speed from the shared impulse');
}
console.log('Vehicle collision and handling regressions passed.');
