import assert from 'node:assert/strict';
import {test} from 'node:test';
import {buildStateWorld} from '../state-world.js';
import {createGame} from '../sim.js';
import {createCollisionWorld} from '../physics.js';
import {progressSaveKey} from '../save-slots.js';
import {servicePosition,minutesPerSecond} from '../transit.js';
import {rideCamera} from '../transit-board.js';
import {announcement} from '../transit-cues.js';
import {transitDisplays} from '../transit-signs.js';
import {exitTime,portPoint} from '../island-line.js';
import {ferryPeople,traversePacket} from '../island-cabin.js';
import {packet,projectPacket,packetWake,waterSamples} from '../island-fleet.js';
import {waveTile} from '../coastal-light.js';
import {visitQuays,projectQuays,waterfrontLights,lampRotation} from '../quay-art.js';
import {actorGeometry,actorMovement,articulatePoint} from '../actor-model.js';
import {speechKey} from '../neighborhood-script.js';
import takes from '../island-takes.js';

const noop=()=>{};
const w=buildStateWorld({tri:noop,box:noop,cyl:noop,quad:noop});
const l=w.islandLine,[pelican,key,palm]=l.ports;
const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const near=(x,y,tol=1e-7)=>assert.ok(Math.abs(x-y)<=tol,x+' differs from '+y);
const trip=(ride,clock)=>({ride,clock,unit:servicePosition(ride.service,ride.start,clock)});

test('all six single and through tickets follow the same packet across midnight',()=>{
  assert.deepEqual(l.ports.map(p=>p.id),['pelican','lantern','palm-landing']);
  for(const p of l.ports){
    for(const time of [p.minute-15,p.minute-2.5,p.minute-2.499,719.2,1423,1439.9]){
      const routes=l.routes(p.id,time);
      assert.equal(routes.length,2);
      for(const [i,route] of routes.entries()){
        assert.equal(route.price,p===key?0:5);
        assert.equal(route.rides.length,1);
        const ride=route.rides[0],dest=ride.service.calls[i+1];
        near(ride.arrival,ride.start+dest.arrive+exitTime);
        assert.ok(ride.leave>=time+2.5&&ride.leave<time+362.5);
        assert.equal(ride.to,dest.stop);
        for(let t=ride.start;t<route.arrival;t+=.475){
          const u=trip(ride,t).unit,v=l.vessel(t);
          near(distance(u,v),0);
          near(u.speed,v.speed);
          near(Math.cos(u.a-v.a),1);
          near(u.bridge,v.bridge);
          assert.equal(u.here,v.here);
        }
      }
    }
  }
  for(let i=-16;i<360;i+=.125){
    const u=l.vessel(i),v=l.vessel(i+.125);
    assert.ok(distance(u,v)<1.28);
    assert.ok(Math.abs(v.speed-u.speed)<.32);
    assert.ok(Math.cos(u.a-v.a)>.998);
    assert.ok(u.gateOpen>=u.bridge&&u.gateOpen<=1);
    assert.equal(w.terrain(u.x,u.z),'water');
    assert.ok(distance(u,l.ward)>9);
    if(!u.waiting)near(u.bridge,0);
  }
  assert.equal(l.nearby({x:0,z:0},0).length,0);
});

test('every Island Line announcement is recorded, matches its stop and occurs within the trip',()=>{
  const bank=takes['island-line'],heard=new Set();
  for(const port of l.ports)for(const now of [port.minute-16,port.minute+1080-16]){
    const route=l.routes(port.id,now)[1],[ride]=route.rides;
    let previous=-Infinity;
    for(let t=ride.start;t<route.arrival;t+=.0625){
      const j=trip(ride,t),cue=announcement(j);
      if(j.unit.here===ride.to)assert.equal(cue,null);
      if(!cue)continue;
      const k=speechKey(cue.text);
      assert.ok(bank.takes[k]?.[1]>0,cue.text);
      assert.ok(cue.at>=previous&&cue.at<=t+1e-7,cue.text);
      previous=cue.at;
      heard.add(k);
    }
  }
  assert.equal(heard.size,16);
  assert.deepEqual(heard,new Set(Object.keys(bank.takes)));
  const t=pelican.minute-6;
  const stub={table:{stops:[],ports:l.ports,departures:id=>[l.departure(id,t)]},now:t};
  const view=u=>transitDisplays(stub,{...portPoint(pelican,u,0),y:2},[]);
  assert.ok(view(11).some(p=>p.key==='quay/LANTERN KEY/BOARDING'&&p.rects.length));
  assert.ok(view(2).some(p=>p.key==='quay/PELICAN PIER/ISLAND LINE'));
});

test('the hero, the incoming traveller and the queue use separate time slots on the bridge',()=>{
  for(const route of l.routes(pelican.id,-16)){
    const [ride]=route.rides;
    let last;
    for(let i=0;i<(ride.arrival-ride.start)*30;i++){
      const t=ride.start+i/30,j=trip(ride,t),subjects=[];
      ferryPeople(subjects,l,j.unit,t,j,{lead:'Lucia'});
      assert.equal(new Set(subjects.map(q=>q.id)).size,subjects.length);
      const rider=subjects.find(p=>p.lead);
      assert.ok(rider);
      if(last)assert.ok(distance(rider,last)<.37);
      last=rider;
      for(const [i,p] of subjects.entries()){
        if(p.carrier?.x>2.3&&p.carrier.x<3.12){
          near(j.unit.gateOpen,1);
          near(j.unit.bridge,1);
        }
        for(const q of subjects.slice(0,i)){
          assert.ok(Math.hypot(p.x-q.x,p.z-q.z,p.groundY-q.groundY)>.55);
        }
      }
      if(i%39===0)for(const mode of [0,1,2,3]){
        for(const aspect of [.5,16/9]){
          const {x,y,z,tx,ty,tz,fov}=rideCamera(j,mode,false,aspect);
          assert.ok([x,y,z,tx,ty,tz,fov].every(Number.isFinite));
          assert.ok(y>1&&ty>0&&fov>=50&&fov<100);
        }
      }
    }
    assert.ok(distance(last,route.stop)<.05);
  }
});

test('both lead rigs and a visitor step over the plate and eleven risers in either direction',()=>{
  const deck={x:0,y:0,z:0,a:0,speed:0,gateOpen:1,bridge:1};
  const passengers=[{lead:'Lucia'},{lead:'Jason'},{id:'island/visitor/pelican'}];
  for(const q of passengers)for(const exit of [false,true]){
    let lowest=Infinity;
    for(let k=0;k<=610;k++){
      const t=k/40,p=traversePacket(deck,q,pelican,q.lead?10:9,t,exit);
      const mesh=actorGeometry(p,true),m=actorMovement(p,t/minutesPerSecond,mesh);
      const c=Math.cos(p.a),s=Math.sin(p.a),pos=p.carrier;
      for(const sole of mesh.soles){
        const [u,v,w]=articulatePoint(sole,m),x=u*c-w*s+pos.x,y=v+pos.y,z=u*s+w*c+pos.z;
        let h=x>2.338?.66:packet.deck;
        if(z>4.357&&z<5.398&&x>2.188&&x<3.2)h=x<2.33?.7:.741;
        if(z<3.923)h=packet.sundeck;
        else if(Math.abs(x)<.541){
          for(const [v0,z0] of packet.stairs)if(Math.abs(z0-z)<.1108)h=Math.max(h,v0+.005);
        }
        lowest=Math.min(lowest,y-h);
      }
    }
    assert.ok(lowest>-.001&&lowest<.043,'sole clearance '+lowest);
  }
});

test('all piers and the complete 72-step spiral have dry ground, clear paths and a stable camera floor',()=>{
  const b=createCollisionWorld(w);
  function inspect(points){
    let steps=0,last=w.walkHeightAt(points[0].x,points[0].z);
    for(let i=1;i<points.length;i++){
      const p=points[i-1],q=points[i],n=Math.ceil(distance(p,q)/.048);
      for(let j=1;j<=n;j++){
        const pos={x:p.x+(q.x-p.x)*j/n,z:p.z+(q.z-p.z)*j/n};
        const {x,z}=pos,level=w.walkHeightAt(x,z);
        assert.equal(w.ground(x,z),'land');
        assert.ok(!b.hit(pos,.438));
        if(Math.abs(level-last)>.123)steps++;
        assert.ok(Math.abs(level-last)<.18);
        if(distance(pos,w.lantern)<14&&j%3===0){
          const h=w.heightAt(x,z);
          for(let t=0;t<6.28;t+=.785){
            const boom=w.lantern.cameraFloor(pos,h,x+5*Math.sin(t),z-5*Math.cos(t));
            assert.ok(Math.abs(h-boom)<.471);
          }
        }
        last=level;
      }
    }
    return steps;
  }
  for(const p of l.ports)inspect([p,portPoint(p,p.inland+(p.road?15:0),0)]);
  assert.equal(inspect([key,...w.lantern.path]),72);
  assert.equal(w.lantern.stair.count,72);
  near(w.walkHeightAt(w.lantern.viewer.x,w.lantern.viewer.z),w.lantern.stair.rim);
});

test('bounded wave field, two-sided wake and local reflection pass support a CPU fallback',()=>{
  const w0=waveTile();
  assert.equal(w0,waveTile());
  assert.equal(w0.data.length,128*128*4);
  for(let k=0;k<2;k++){
    let avg=0;
    for(let i=k;i<w0.data.length;i+=4)avg+=w0.data[i];
    near(avg/128**2,127.5,.14);
  }
  let wakes=0;
  packetWake(l.vessel(-3),()=>assert.fail('foam at rest'));
  packetWake(l.vessel(79),(a,b,c,d,strength)=>{
    assert.ok([a,b,c,d].flat().every(Number.isFinite));
    assert.ok(strength>0&&strength<1);wakes++;
  });
  assert.ok(wakes>60&&wakes<=4*waterSamples);
  assert.equal(lampRotation({time:18.244,reducedMotion:true}),0);
  assert.notEqual(lampRotation({time:1}),lampRotation({time:2}));
  for(const pos of [pelican,key,palm,w.lantern.viewer]){
    const eye=[pos.x,3,pos.z],v=l.vessel((pos.minute||135)-9);
    const frame={cam:{...pos,y:3},time:37,ferries:[v]};
    let faces=0,glows=0;
    const draw=(pts,col)=>{
      assert.ok(pts.flat().every(Number.isFinite));
      assert.ok(col);faces++;
    };
    projectPacket(v,frame,eye,draw);
    assert.ok(faces>100);
    faces=0;projectQuays(w,frame,eye,()=>true,draw);
    assert.ok(faces>500);
    for(const canvas of [true,false]){
      waterfrontLights(w,frame,[1,0,0],[0,1,0],.13,(...args)=>{
        assert.ok(args.flat().every(Number.isFinite));glows++;
      },canvas);
    }
    assert.ok(glows>1);
  }
  for(const p of [palm,pelican]){
    const x=p.road.x;
    visitQuays(w,{time:1},[x,3,p.z],()=>true,()=>assert.fail('dry land reflected'),'mirror');
  }
});

test('the last $5 covers a crossing, a saved climb and a ride home on the next service',()=>{
  const old=globalThis.localStorage;
  const data=new Map([[progressSaveKey,JSON.stringify({
    v:3,x:pelican.x,z:pelican.z,a:0,cash:5,health:100,day:1423/1440
  })]]);
  globalThis.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  let g;
  function reload(){
    g?.destroy(true);
    g=createGame(w);g.start('free');
    assert.equal(g.status,'play');
  }
  function walk(points){
    let h=w.walkHeightAt(g.player.x,g.player.z);
    for(const p of points){
      for(let j=0;;j++){
        const {x,z}=g.player,d=distance(p,g.player);
        if(d<.088)break;
        assert.ok(j<970,'stalled at '+x+', '+z);
        g.update(1/30,{viewAngle:Math.atan2(p.x-x,z-p.z),moveY:Math.min(1,d*6),stroll:true});
        const level=w.walkHeightAt(g.player.x,g.player.z);
        assert.ok(Math.abs(level-h)<.18);
        assert.equal(w.ground(g.player.x,g.player.z),'land');
        h=level;
      }
    }
    return h;
  }
  try{
    reload();assert.equal(g.actionLabel,'Transit');
    assert.equal(g.transit.buy('pelican','lantern').paid,5);
    for(let i=0;i<810;i++)g.update(1/30,{});
    const clock=g.transit.now,pos={...g.player};
    assert.ok(clock>1440&&g.day<.1);
    assert.equal(g.transit.journey.unit.waiting,false);
    g.save();reload();
    near(g.transit.now,clock);near(distance(g.player,pos),0);
    assert.equal(g.cash,0);
    assert.equal(g.transit.journey.unit.next,key);
    g.act('skip');
    assert.equal(g.transit.here(),key);
    assert.equal(g.transit.trips,1);
    near(walk(w.lantern.path),w.lantern.stair.rim);
    g.update(1/30,{});g.save();reload();
    assert.ok(distance(g.player,w.lantern.viewer)<.09);
    near(walk([...w.lantern.path].reverse().concat(key)),.66);
    assert.equal(g.transit.buy('lantern','palm-landing').paid,0);
    g.save();reload();g.act('skip');
    assert.equal(g.cash,0);assert.equal(g.transit.trips,2);
    assert.equal(g.transit.here(),palm);
    assert.match(g.transit.buy('palm-landing','pelican').error,/cash/);
  }finally{
    g?.destroy(true);
    if(old===undefined)delete globalThis.localStorage;else globalThis.localStorage=old;
  }
});
