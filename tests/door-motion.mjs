import test from 'node:test';
import assert from 'node:assert/strict';
import {actorGeometry,actorMovement,articulatePoint} from '../actor-model.js';
import {gripSocket} from '../driving-pose.js';
import {createGame} from '../sim.js';
import {motorCatalog,roadSpec} from '../motor-catalog.js';
import {animatePassage,beginPassage} from '../vehicle-boarding.js';
import {localToStreet} from '../vehicle-cabin.js';

const shells=new Map([...motorCatalog.map(({name,style})=>({model:name,style})),
  {style:'van',livery:'ambulance'}].map(v=>[roadSpec(v).shell,v]));
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));

test('both leads hold each moving door pull on level and banked roads',()=>{
  assert.equal(shells.size,20);
  for(const [shell,body] of shells)for(const grade of [-.09,0,.09]){
    const world={heightAt:(x,z)=>4+grade*x+.062*z};
    const car={...body,x:8,z:11,a:0};
    for(const lead of ['Lucia','Jason'])for(const side of [-1,1]){
      const p={lead},state=beginPassage(car,'exit',p,null,()=>true);
      state.primary.side=state.primary.seatSide=side;
      for(const t of [.20,.27,.33,1.66,1.73,1.80]){
        state.elapsed=t*1.48/2.03;animatePassage(car,state,p,null,0,world);
        const mesh=actorGeometry(p,true),motion=actorMovement(p,4+t,mesh);
        const grip=articulatePoint([...gripSocket(mesh,side),side<0?39:40],motion);
        assert.equal(p.doorContact.weight,1);
        assert.equal(p.doorContact.inside,t<1);
        assert.ok(distance(grip,p.doorContact.point)<.001,[shell,lead,side,grade,t].join(' '));
      }
    }
  }
});

test('the planted shoe stays fixed as the body turns and neither sole sinks through the street',()=>{
  for(const slot of [2,16,28])for(const side of [-1,1]){
    const {name,style}=motorCatalog[slot],v={x:8,z:-3,a:1.07,style,model:name};
    const p={lead:side<0?'Lucia':'Jason'},world={heightAt:(x,z)=>.075*x-.045*z};
    const state=beginPassage(v,'exit',p,null,()=>true);
    state.primary.side=state.primary.seatSide=side;
    const anchors=new Map();
    for(let i=10;i<200;i+=2){
      state.elapsed=i/100*1.48/2.03;animatePassage(v,state,p,null,0,world);
      const mesh=actorGeometry(p,true),motion=actorMovement(p,2+state.elapsed,mesh);
      for(const bone of [34,35]){
        const shoe=mesh.soles.filter(v=>v[3]===bone);
        const points=shoe.map(v=>{
          const [a,h,b]=articulatePoint(v,motion),{x,z}=localToStreet(p,a,b);
          return [x,world.heightAt(p.x,p.z)+p.y+h-world.heightAt(x,z),z];
        });
        const floor=Math.min(...points.map(a=>a[1]));
        assert.ok(floor>-.001);
        const first=(bone===34)===(side===-1);
        const plant=first?(i>=86&&i<=120?1:i>=158&&i<=192?2:0):i>=122&&i<=192?3:0;
        if(plant){
          if(!anchors.has(plant))anchors.set(plant,points[0]);
          assert.ok(distance(anchors.get(plant),points[0])<.001);
          assert.ok(Math.abs(floor-.018)<.001);
        }
      }
    }
    assert.equal(anchors.size,3);
  }
});

test('both occupants take turns through a shared door and return to separate seats',()=>{
  const car={x:0,z:0,a:0,style:'suv'},p={lead:'Lucia'},q={lead:'Jason'};
  for(const mode of ['exit','enter']){
    const state=beginPassage(car,mode,p,q,pos=>pos.x<0);
    assert.equal(state.primary.side,-1);
    assert.equal(state.passenger.side,-1);
    let done=false;
    for(let step=0;step<420&&!done;step++){
      const x=p.x,z=p.z;
      done=animatePassage(car,state,p,q,1/60);
      if(step)assert.ok(Math.hypot(x-p.x,z-p.z)<.1);
      assert.equal(state.rightDoorAngle,0);
      assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>.52);
    }
    assert.ok(done);
  }
  assert.ok(p.x<0&&q.x>0);
});

test('oncoming traffic slows before the crew steps out into its lane',()=>{
  const world={spawn:{x:0,z:0,a:0},bounds:{minX:-140,maxX:140,minZ:-140,maxZ:140},
    roads:[{x1:0,z1:-120,x2:0,z2:120,w:12}],places:[],blocks:[],ground:()=>'land'};
  const game=createGame(world);
  try{
    game.start('free');
    const car=game.cars.find(c=>c.driver==='traffic'&&c.x<0&&c.z<0&&c.z>-35);
    assert.ok(car);
    const speed=car.speed;
    game.act('interact');
    assert.ok(game.boarding);
    for(let i=0;i<23;i++)game.update(.1);
    assert.ok(!game.boarding&&!game.vehicle);
    assert.ok(car.speed<speed*.6);
    assert.ok(car.z<game.player.z-4);
  }finally{game.destroy()}
});
