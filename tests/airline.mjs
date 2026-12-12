import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildStateWorld} from '../state-world.js';
import {createCollisionWorld} from '../physics.js';
import {createGame} from '../sim.js';
import {schedule} from '../airline.js';
import {flightPath} from '../flight-path.js';
import {flightCamera} from '../flight-board.js';
import {flightSpace,flightJoints,projectFlight} from '../flight-art.js';
import {progressSaveKey} from '../save-slots.js';
import {windowSeats} from '../airport-passengers.js';

const w=buildStateWorld({box(){},cyl(){},tri(){},quad(){},water(){},material(){}});
const path=flightPath(w.runways),physics=createCollisionWorld(w);
const gap=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const airport=w.venues.find(v=>v.id==='airport');
const door={id:'airport',section:'boarding',x:0,z:-3.62,a:0,pitch:-.1,layoutVersion:2};
const atDoor=airport.sectionsById.get('boarding').toWorld(door);

function saveSlot(t,data){
  const previous=globalThis.localStorage;
  const record=new Map([[progressSaveKey,JSON.stringify({v:3,cash:80,health:100,day:.999,...data})]]);
  globalThis.localStorage={getItem:key=>record.get(key)??null,setItem:(k,v)=>record.set(k,v),removeItem:k=>record.delete(k)};
  t.after(()=>globalThis.localStorage=previous);
  return ()=>JSON.parse(record.get(progressSaveKey));
}

test('Coast Air lands across midnight and automatically rebooks the next hourly departure',()=>{
  assert.equal(schedule(15).start,15);assert.equal(schedule(15.01).start,75);
  assert.equal(schedule(45,true).start,45);
  assert.equal(schedule(1437).start,1455);
  assert.equal(schedule(1438,true).finish,1509);
  assert.equal(schedule(1455).id,'LC 482');assert.equal(schedule(1437,true).id,'LC 483');
});

test('all 21.5 m of the wing clear each runway and both approaches in either direction',()=>{
  assert(path.length>13000&&path.duration>185);
  const n=Math.ceil(path.duration*52);
  let previous;
  for(let i=0;i<=n;i++){
    const t=path.duration*i/n,p=path.pose(t),q=path.pose(path.duration-t,true);
    assert(gap(p,q)<1e-6);assert(Math.abs(p.y-q.y)<1e-6);
    assert(Math.cos(p.a-q.a)<-.99999&&Math.abs(p.bank+q.bank)<1e-5);
    assert(p.x>w.bounds.minX+20&&p.x<w.bounds.maxX-20&&p.z<w.bounds.maxZ-20);
    if(previous)assert(gap(p,previous)<1.66&&Math.abs(previous.bank-p.bank)<.017);
    previous=p;
    if(p.y>120&&i%50!==0)continue;
    for(let x=-10.75;x<=10.76;x+=.5375){
      const u={x:p.x+x*Math.cos(p.a),z:p.z+x*Math.sin(p.a)};
      const h=p.y+(Math.abs(x)<1.45?1.06:3.45)-Math.sin(p.bank)*x;
      assert(h>w.heightAt(u.x,u.z));assert(!physics.hitAtHeight(u,.73,h));
      if(p.y===0)assert.notEqual(w.ground(u.x,u.z),'water');
    }
    if(p.y<40)for(const unit of [p,q])for(const view of [0,3]){
      const cam=flightCamera({unit,seat:'5C'},view,i%2?.46:1.85);
      assert(!physics.hitAtHeight(cam,.57,cam.y));
    }
  }
  assert.equal(path.pose(0).speed,0);assert(path.pose(path.duration).speed<.01);
  assert.equal(path.pose(78).gear,0);assert.equal(path.pose(path.duration).gear,1);
  for(const p of Object.values(w.airports))assert(!physics.hit(p,.6));
});

test('Blender propellers turn about fixed hubs, seats have distinct sightlines and the cabin renders on CPU',()=>{
  const unit=path.pose(62),space=flightSpace(unit),m=flightJoints(unit);
  for(const [i,x] of [[0,-3.68],[16,3.68]]){
    assert(Math.abs(x*m[i]+3*m[i+4]+m[i+12]-x)<.00001);
    assert(Math.abs(x*m[i+1]+3*m[i+5]+m[i+13]-3)<.00001);
  }
  const views=windowSeats.map(seat=>flightCamera({unit,seat},1));
  for(let i=0;i<views.length;i++)for(const v of views.slice(i+1))assert(gap(views[i],v)>1.3);
  const center=space([0,2.53,0]);assert(Math.abs(center[1]-unit.y-2.53)<1e-6);
  let outside=0,inside=0;
  projectFlight(unit,()=>outside++);
  projectFlight(unit,(points,color)=>{
    assert(points.flat().every(Number.isFinite));assert.match(color,/^#[a-f0-9]{6}$/i);inside++;
  },true);
  assert(outside>1200&&inside>outside+1000);
});

test('a scanned pass is required at the bridge, one charge persists through reload and a return trip works',t=>{
  const read=saveSlot(t,{...atDoor,interior:door});
  const events=[];
  let g=createGame(w,{event:n=>events.push(n)});
  t.after(()=>g.destroy(true));
  g.start('free');
  assert.match(g.airline.board().error,/pass/);assert.equal(g.cash,80);
  for(const action of ['checkin','screen','gate-B8'])g.city.use('airport-'+action,airport);
  g.airline.select('8C');g.airline.select('99J');
  assert.equal(g.airline.pass.seat,'8C');
  g.cash=29;assert(g.airline.board().error);assert.equal(g.cash,29);g.cash=80;
  g.act('pause');assert.equal(g.airline.board().paid,35);assert(events.includes('flight-start'));
  assert(!g.interior&&g.airline.active);assert(!g.canSwitchCharacter);
  assert(g.airline.board().error);g.act('resume');
  for(let i=0;i<373;i++)g.update(.16);
  const {unit,clock}=g.airline.journey;
  assert(clock>1440&&unit.y>200);
  assert.equal(g.cash,45);g.act('pause');g.update(.16);assert.equal(g.airline.journey.clock,clock);
  g.destroy();assert.equal(read().interior,null);
  g=createGame(w);g.start('free');
  assert(g.airline.active);assert(gap(g.player,unit)<1e-5);assert.equal(g.cash,45);
  assert.equal(g.airline.journey.clock,clock);assert.equal(g.airline.journey.seat,'8C');
  g.act('skip');g.act('skip');
  assert.equal(g.airline.flights,1);assert.equal(g.actionLabel,'Coast Air');
  assert.equal(g.player.worldY,undefined);assert.equal(read().airline.ticket,null);
  assert(!g.vehicle&&gap(w.airports.keys,g.player)<1.6);
  assert.equal(g.airline.board(true).paid,35);
  for(let i=0;i<1260;i++)g.update(.16);
  assert.equal(g.cash,10);assert.equal(g.airline.active,false);assert.equal(read().airline.flights,2);
  assert(gap(g.player,w.airports.international)<2);
});

test('a free-play return needs the physical island counter, rejects a corrupt save and charges no cash',t=>{
  const read=saveSlot(t,{...w.airports.keys,airline:{ticket:{elapsed:5000,booked:4,seat:'2A',returning:true}}});
  const g=createGame(w,{freePlay:true});t.after(()=>g.destroy(true));
  g.start('free');
  assert(!g.airline.active);assert.equal(g.airline.board(true).paid,0);g.act('skip');
  assert(g.airline.board(true).error);assert.equal(read().cash,80);
});

test('runway paint partitions the strip without overlapping or leaving seams',async()=>{
  const {layRunway}=await import('../runway-art.js');
  for(const [i,r] of w.runways.entries()){
    const l=Math.hypot(r.x2-r.x1,r.z2-r.z1),areas=[];
    const g={tri(){},quad(a,b,c,d,color,tag){
      const project=([x,y,z])=>{
        assert(y>0&&y<.022);x-=r.x1;z-=r.z1;
        return [(x*(r.x2-r.x1)+z*(r.z2-r.z1))/l,(z*(r.x2-r.x1)-x*(r.z2-r.z1))/l];
      };
      const [start,hi]=project(a),[stop,lo]=project(c);
      assert(start<stop&&lo<hi&&hi<r.w/2+.0001&&lo> -r.w/2-.0001);
      for(const p of areas)assert(Math.min(p.stop,stop)-Math.max(p.start,start)<.00001||
        Math.min(p.hi,hi)-Math.max(p.lo,lo)<.00001);
      areas.push({start,stop,lo,hi});
    }};
    layRunway(g,r,()=> 'land',i);
    assert(Math.abs(areas.reduce((n,p)=>n+(p.stop-p.start)*(p.hi-p.lo),0)-l*r.w)<.001);
  }
});
