import {progressSaveKey} from '../save-slots.js';
import {finishVehicleTransition} from './helpers/vehicle-transition.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../sim.js';
import {getSoftwareVehicleGeometry} from '../render.js';
import {cabinDimensions,driverIdentity,hasSeatedDriver,rotateDoor,seatedActors} from '../vehicle-cabin.js';

const surface={height:0,pitch:0,bank:0};
const world={roads:[{x1:0,z1:-180,x2:0,z2:180,w:12}],bounds:{minX:-190,minZ:-190,maxX:190,maxZ:190},ground:()=>'land',spawn:{x:0,z:0,a:0},places:[],blocks:[]};
test('all seven road bodies have glazing, a hinged front door and an aligned seat',()=>{
  for(const style of ['sedan','coupe','sport','taxi','police','suv','van']){
    const v={id:91,driver:style==='police'?'police':'traffic',style,x:1,z:2,a:.7,color:'#aa7755'};
    const raw=getSoftwareVehicleGeometry(style,v.color),tags=new Set();
    for(let i=9;i<raw.length;i+=10)tags.add(raw[i]);
    for(const material of [34,38,39])assert(tags.has(material),style+' missing material '+material);
    const seat=seatedActors(v,[10,2,6],surface);
    assert.equal(seat.length,1);assert.equal(seat[0].pose,'drive');assert.equal(seat[0].color,driverIdentity(v).color);
    const d=cabinDimensions(style);
    const [x,z]=rotateDoor(d.hingeX,d.hingeZ+1,d,1.1);
    assert(x<d.hingeX-.8&&z<d.hingeZ+.55);
    v.driver=null;assert(!hasSeatedDriver(v));v.waitingDriver=true;assert(hasSeatedDriver(v));
    v.occupied=true;v.waitingDriver=false;v.crewLead='Jason';v.companion='Lucia';
    assert.deepEqual(seatedActors(v,[10,2,6],surface).map(p=>p.lead),['Jason','Lucia']);
    const front=seatedActors(v,[10,2,6],surface)[0];
    assert(!seatedActors(v,[front.x,front.y+1.3,front.z],surface).some(p=>p.lead==='Jason'));
  }
});
test('an occupied car releases its one driver, who falls, gets up and walks after the player boards',()=>{
  const game=createGame(world);
  try{
    game.start('free');const personal=game.vehicle;
    game.cars.splice(0,game.cars.length,personal);game.act('interact');finishVehicleTransition(game);
    Object.assign(personal,{x:-20,z:20});
    const v={style:'sedan',id:432,x:game.player.x+1.83,z:game.player.z,a:0,speed:0,damaged:0,waitingDriver:true};
    game.cars.push(v);game.update(.016);game.act('interact');assert(game.boarding);
    const see=new Set();let highestDoor=0,driver;
    for(let i=0;i<420;i++){
      game.update(1/60,{throttle:0,moveY:1});
      if(i===28){game.act('interact');assert(game.boarding)}
      if(v.boarding){
        highestDoor=Math.max(highestDoor,v.boarding.doorAngle);
        const inside=seatedActors(v,[10,2,6],surface);
        const outside=game.people.filter(p=>p.id==='driver-432');
        assert.equal(inside.length+outside.length,1,'exactly one original driver at frame '+i);
      }
      driver=game.people.find(p=>p.id==='driver-432');
      if(driver)see.add(driver.pose||'walking');
    }
    assert.equal(game.vehicle,v);assert(highestDoor>1);assert.deepEqual([...see],['eject','down','rise','walking']);
    assert.equal(driver.color,driverIdentity(v).color);assert.ok(driver.path);assert(!v.waitingDriver);
    assert(seatedActors(v,[10,2,6],surface).some(p=>p.lead===game.protagonist));
  }finally{game.destroy()}
});
test('a mid-takeover save resumes the door and both actors without charging the crime again',()=>{
  const memory=new Map(),prior=globalThis.localStorage;
  globalThis.localStorage={getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
  const state={...world,kind:'state'};let first,second;
  try{
    first=createGame(state);first.start('free');const personal=first.vehicle;
    first.cars.splice(0,first.cars.length,personal);first.act('interact');finishVehicleTransition(first);Object.assign(personal,{x:22,z:-20});
    const v={style:'suv',id:77,x:first.player.x+1.9,z:first.player.z,a:0,speed:0,damaged:0,waitingDriver:true};
    first.cars.push(v);first.update(.016);first.act('interact');
    for(let i=0;i<65;i++)first.update(1/60);
    const angle=v.boarding.doorAngle,t=v.boarding.elapsed;
    assert(angle>.95&&!v.boarding.inSeat);first.save();
    const before=JSON.parse(memory.get(progressSaveKey));first.destroy();first=null;
    second=createGame(state);second.start('free');
    const restored=second.cars.find(c=>c.boarding);
    assert(restored);assert(Math.abs(restored.boarding.elapsed-t)<1e-6);
    assert.equal(restored.boarding.doorAngle,angle);
    assert(second.people.some(p=>p.pose==='eject'));assert.equal(second.heat,before.heat);
    for(let i=0;i<165;i++)second.update(1/60);
    assert.equal(second.vehicle,restored);assert(!second.boarding);
  }finally{first?.destroy();second?.destroy();globalThis.localStorage=prior}
});
test('a rolling car brakes to a physical stop before the hinged door opens',()=>{
  const game=createGame(world);
  try{
    game.start('free');const personal=game.vehicle;
    game.cars.splice(0,game.cars.length,personal);game.act('interact');finishVehicleTransition(game);Object.assign(personal,{x:-24,z:30});
    const startZ=game.player.z,v={id:900,style:'coupe',color:'#33465a',x:game.player.x+1.9,z:startZ,
      a:0,driver:'traffic',speed:4,cruise:0,damaged:0};
    game.cars.push(v);game.update(.016);game.act('interact');assert(game.boarding);
    const start=v.z,remaining=v.speed;
    game.update(.12);assert(v.speed>0&&v.speed<remaining&&v.z<start);assert.equal(v.boarding.doorAngle,0);
    for(let i=0;i<240;i++)game.update(1/60);
    assert.equal(game.vehicle,v);assert(v.z<start-.24);assert.equal(v.speed,0);
  }finally{game.destroy()}
});

test('a shared story outing moves both crew members through their doors and pauses in place',()=>{
  const previous=globalThis.localStorage,memory=new Map(),events=[];
  globalThis.localStorage={getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
  let g;
  try{
    const state={...world,places:[{id:'bayside',name:'Bayside',x:0,z:120}]};
    g=createGame(state,{event:e=>events.push(e)});g.start('story');g.act('skip');
    const v=g.vehicle;g.cars.splice(0,g.cars.length,v);
    for(const mode of ['exit','enter']){
      g.act('interact');assert(g.boarding);
      const movingCar=g.cars.find(v=>v.boarding),b=movingCar.boarding;assert.equal(b.mode,mode);
      assert.equal(g.heat,0);const start={...g.player};
      for(let n=0;n<45;n++)g.update(1/60,{moveY:1,sprint:true});
      assert(b.doorAngle>.95&&b.rightDoorAngle>.95);
      assert(Math.hypot(start.x-g.player.x,start.z-g.player.z)>.15);
      assert.equal(g.people.filter(p=>p.lead&&p.pose==='unboard').length,2);
      assert.equal(seatedActors(movingCar,[15,2,6],surface).length,0);
      g.act('pause');const paused=b.elapsed;g.update(.12);assert.equal(b.elapsed,paused);
      g.destroy();g=createGame(state,{event:e=>events.push(e)});g.resume();
      const resumed=g.cars.find(v=>v.boarding);assert(resumed);assert.equal(resumed.boarding.elapsed,paused);
      assert.equal(resumed.boarding.doorAngle,b.doorAngle);
      finishVehicleTransition(g);
      assert.equal(!!g.vehicle,mode==='enter');assert.equal(g.cars.filter(v=>v.style===resumed.style&&Math.hypot(v.x-resumed.x,v.z-resumed.z)<.9).length,1);
      if(mode==='exit')assert.equal(g.heat,0);
    }
    assert(events.includes('door-open')&&events.includes('enter')&&events.includes('exit'));
  }finally{g?.destroy();globalThis.localStorage=previous}
});

test('a driver can climb across to the passenger door if the driver side is blocked',()=>{
  const state={...world,kind:'state',blocks:[{x:-2.16,z:0,w:1.20,d:9,h:2}]};
  const g=createGame(state);
  try{
    g.start('free');const v=g.vehicle;g.cars.splice(0,g.cars.length,v);
    Object.assign(v,{x:0,z:0,a:0});Object.assign(g.player,{x:0,z:0,a:0});
    g.act('interact');assert.equal(v.boarding.primary.side,1);
    let opened=false;
    while(g.boarding){g.update(.08);if(v.boarding){assert.equal(v.boarding.doorAngle,0);opened||=v.boarding.rightDoorAngle>.95}}
    assert(opened);assert(g.player.x>1.5);assert.equal(g.vehicle,null);
  }finally{g.destroy()}
});
