import assert from 'node:assert/strict';
import {test,after} from 'node:test';
import {buildStateWorld} from '../state-world.js';
import {createGame} from '../sim.js';
import {createCollisionWorld} from '../physics.js';
import {servicePosition,transitClock} from '../transit.js';
import {travelPath,railHeight} from '../transit-path.js';
import {visitTransitGroups,projectTransit} from '../transit-art.js';
import {progressSaveKey} from '../save-slots.js';

const w=buildStateWorld({tri(){},box(){},cyl(){},water(){},material(){}});
const game=createGame(w);
after(()=>game.destroy(true));
const {table}=game.transit;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

test('station pads are walkable, stand clear of lanes and connect to a full return service',()=>{
  const obstacles=createCollisionWorld(w);
  assert.equal(table.stops.length,12);
  assert.equal(table.services.length,10);
  for(const p of table.stops){
    assert.equal(!!obstacles.hit(p,.68),false,p.name);
    assert.notEqual(w.terrain(p.x,p.z),'water');
    assert(dist(p,p.road)>5);
    for(const t of [0,290,912,1439.9]){
      assert.equal(table.routes(p.id,t).length,table.stops.length-1,p.name);
    }
  }
  assert.equal(w.railTracks.length,4);
  for(const path of w.railTracks){
    for(let m=0;m<=path.length;m+=.52){
      const q=path.pose(m);
      assert(w.heightAt(q.x,q.z)+7<railHeight);
      // hitAtHeight takes a sphere. One sphere as wide as the whole track
      // would extend through the bridge into its own support columns.
      for(let side=-3;side<=3;side+=.6){
        const p=path.pose(m,side,.61);
        assert(!obstacles.hitAtHeight(p,.41,railHeight+.5),[p.x,p.z].join(','));
      }
    }
  }
});

test('vehicles follow both directions at the advertised time and slow down at the platforms',()=>{
  assert.equal(travelPath([]),null);
  for(const service of table.services){
    assert.equal(1440%service.interval,0);
    const base=1400+service.offset;
    assert.equal(servicePosition(service,base,base-1),null);
    for(const [i,c] of service.calls.entries()){
      const at=t=>servicePosition(service,base,base+t);
      const stopped=at(c.arrive+2);
      assert.equal(stopped.here,c.stop);
      assert.equal(stopped.open,1);
      assert.equal(stopped.speed,0);
      assert(dist(stopped,c.stop.road)<7,c.stop.name);
      assert.equal(at(c.leave).open,0);
      if(i===service.legs.length)continue;
      const next=service.calls[i+1];
      const moving=at((c.leave+next.arrive)*.5);
      assert.equal(moving.next,next.stop);
      assert.equal(moving.open,0);assert(moving.speed>0);
      assert(dist(at(c.leave),at(c.leave+.01))<.05);
      assert(dist(at(next.arrive-.01),at(next.arrive))<.05);
      assert.equal(moving.due,base+next.arrive);
    }
  }
});

test('published departures include boarding windows and night connections without restarting the line',()=>{
  assert.equal(transitClock(1439.92),'23:59');
  assert.equal(transitClock(1473),'00:33');
  const before=table.departures('beach',1439.9),after=table.departures('beach',0);
  assert(before.every((r,i)=>after[i].leave===r.leave-1440));
  for(const {service:s,i,leave} of after){
    const next=t=>table.departures(s.calls[i].stop.id,t).find(r=>r.service===s);
    assert(next(leave-1).boarding);
    assert(!next(leave-7).boarding);
    assert.equal(next(leave).leave,leave+s.interval);
  }
  const trip=table.routes('airport',1437.4).find(r=>r.stop.id==='vice');
  assert(trip.rides.length>=3);
  assert.equal(trip.price,trip.rides.reduce((sum,r)=>sum+r.service.fare,0));
  for(let i=1;i<trip.rides.length;i++){
    const prev=trip.rides[i-1],next=trip.rides[i];
    assert.equal(prev.to,next.from);
    assert(next.leave>=prev.arrival+3);
  }
});

test('a ticket survives a mid-ride reload and a missed or repeated input cannot double charge',t=>{
  const prev=globalThis.localStorage;
  const beach=table.lookup.get('beach'),cash=63;
  const saved=new Map([[progressSaveKey,JSON.stringify({v:3,x:beach.x,z:beach.z,a:0,day:.999,health:100,cash})]]);
  globalThis.localStorage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)};
  t.after(()=>globalThis.localStorage=prev);
  const events=[];
  let g=createGame(w,{event:e=>events.push(e)});
  t.after(()=>g.destroy(true));
  g.start('free');
  assert.equal(g.actionLabel,'Transit');
  g.act('interact');assert(events.includes('open-transit'));
  assert(g.transit.buy('bayside','vice').error);
  assert(g.transit.buy('beach','bogus').error);
  g.cash=1;
  assert(g.transit.buy('beach','bayside').error);
  assert.equal(g.cash,1);
  g.cash=cash;
  assert.equal(g.transit.buy('beach','bayside').paid,4);
  assert.equal(g.cash,cash-4);
  assert(g.transit.buy('beach','bayside').error);
  assert.equal(g.canSwitchCharacter,false);
  for(let n=0;n<91;n++)g.update(.125);
  const time=g.transit.now,vehicle=g.transit.journey.unit;
  assert(g.transit.active&&time>1440);
  assert(g.transit.nearby(g.player).some(p=>dist(p,vehicle)<.01));
  g.act('pause');g.update(.16);assert.equal(g.transit.now,time);
  g.destroy();
  g=createGame(w);g.start('free');
  assert.equal(g.transit.now,time);
  assert(dist(g.transit.journey.unit,vehicle)<.02);
  assert.equal(g.cash,cash-4);
  g.act('skip');g.act('skip');
  assert.equal(g.transit.trips,1);assert.equal(g.transit.last.id,'bayside');
  assert.equal(g.transit.active,false);assert(!g.vehicle);
  assert(dist(g.player,table.lookup.get('bayside'))<=1.61);
  assert.equal(g.cash,cash-4);
  const profile=JSON.parse(saved.get(progressSaveKey));
  assert.equal(profile.transit.ticket,null);assert.equal(profile.transit.trips,1);
});

test('both new Blender models have a low-detail version and separately moving doors',()=>{
  for(const kind of ['rail','bus']){
    const v={x:4,y:1,z:3,a:.6,kind,open:1},groups=[];
    visitTransitGroups(v,true,(name,group,dz,dx=0)=>groups.push([dz,dx]));
    assert.deepEqual(groups.slice(0,3),[[0,0],[-.59,0],[.59,0]]);
    assert.deepEqual(groups.slice(3),kind==='bus'?[[0,.64]]:[]);
    const count=detail=>{
      let n=0;
      projectTransit(v,detail,(pts,col)=>{
        assert.match(col,/^#[a-f0-9]{6}$/i);
        assert(pts.flat().every(Number.isFinite));
        n+=pts.length-2;
      });
      return n;
    };
    assert(count(false)<count(true)*.10);
  }
});

test('a scheduled street coach blocks a crossing car and a walking character only while present',()=>{
  const testWorld={blocks:[],solids:[],bounds:{minX:-60,maxX:60,minZ:-60,maxZ:60},ground:()=>'land'};
  const physics=createCollisionWorld(testWorld);
  const bus={id:'1+',start:190,x:0,z:0,a:Math.PI/2};
  physics.setCoaches([bus]);
  assert(physics.coachAt({x:3.9,z:.81},.32));
  assert(!physics.coachAt({x:1,z:2},.32));
  const v={x:1,z:12,style:'sedan',a:0};
  const blocked=physics.move(v,0,0,-20,[],'land');
  assert(blocked.length&&v.z>3);
  assert.equal(blocked[0].obstacle.service,bus);
  physics.setCoaches([{...bus,x:28}]);
  assert(!physics.coachAt({x:1,z:0},.32));
  assert(!physics.move(v,0,0,-10,[],'land').length);
  physics.setCoaches([]);
  assert(!physics.coachAt({x:28,z:0},.32));
});

test('offscreen paths are culled and passengers follow their actual platforms',()=>{
  const g=createGame(w);
  try{
    for(const id of ['beach','airport','downtown','hearts','cuba']){
      const p=table.lookup.get(id);
      const r=table.departures(id,485).find(d=>d.service.kind==='rail');
      g.day=(r.leave-4.4)/1440;
      const visible=g.transit.nearby(p,40);
      const train=visible.find(v=>v.id===r.service.id&&v.here.id===id&&v.waiting);
      assert(train&&train.open===1);
      const people=g.transit.riders(p).filter(a=>a.id.startsWith('platform/'+id+'/'+train.id+'/'));
      assert(people.length>0);
      assert(people.every(a=>a.y>railHeight&&dist(a,p.road)>3.24));
      assert(g.transit.nearby(p,40,true).every(v=>v.kind==='bus'));
    }
    assert.deepEqual(g.transit.nearby({x:-1900,z:-9000},240),[]);
  }finally{g.destroy(true)}
});

test('a courier favor follows a real ticket across a transfer, phone call and reload without double payment',t=>{
  const prev=globalThis.localStorage,beach=table.lookup.get('beach'),cash=90;
  const storage=new Map([[progressSaveKey,JSON.stringify({v:3,x:beach.x,z:beach.z,a:0,day:.53,health:100,cash})]]);
  globalThis.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
  let g=createGame(w);t.after(()=>{g.destroy(true);globalThis.localStorage=prev});g.start('free');
  const local=g.people.find(p=>p.life);assert.ok(local);
  const start={x:g.player.x,z:g.player.z};
  Object.assign(g.player,{x:local.x,z:local.z+1.24});
  const speaker=g.nearbyPerson();assert.ok(speaker);speaker.life.job=0;
  assert.ok(g.talk());g.neighbors.choose('offer');g.act('next');g.neighbors.choose('yes');g.act('skip');
  const req=g.neighbors.favor;assert.equal(req.kind,'transit');assert.equal(req.done,false);
  Object.assign(g.player,start);const {paid}=g.transit.buy('beach','bayside');
  assert.equal(paid,4);assert.equal(g.neighbors.favor.done,false);assert.equal(g.neighbors.call(req.id),false);
  g.destroy();g=createGame(w);g.start('free');assert.ok(g.transit.active);
  g.act('skip');assert.ok(g.neighbors.favor.done);g.act('pause');
  assert.ok(g.neighbors.call(req.id));assert.ok(g.neighbors.choose('report'));
  assert.equal(g.cash,cash-paid+req.pay);
  g.destroy();g=createGame(w);g.start('free');assert.equal(g.neighbors.favor,null);
  assert.equal(g.neighbors.completed,1);assert.equal(g.cash,cash-paid+req.pay);
  assert.ok(g.neighbors.call(req.id));assert.equal(g.neighbors.choose('report'),false);
});
