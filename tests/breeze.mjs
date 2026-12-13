import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createGame} from '../sim.js';
import {buildStateWorld} from '../state-world.js';
import {createCollisionWorld} from '../physics.js';
import {progressSaveKey} from '../save-slots.js';
import {minutesPerSecond,servicePosition} from '../transit.js';
import {breezeBoarding,coachPoint,breezeQueue} from '../transit-cabin.js';
import {breezeCalls,breezeBank} from '../breeze-cues.js';
import {breezeLayout,breezeGroups} from '../breeze-model.js';
import {suspension} from '../breeze-suspension.js';
import {coachSurface,coachRig,coachOf} from '../coach-light.js';
import waystation from '../studio-waystation.js';
import {transitDisplays,projectSign} from '../transit-signs.js';
import {announcement} from '../transit-cues.js';
import {rideCamera} from '../transit-board.js';
import audio from '../breeze-takes.js';
import {speechKey} from '../neighborhood-script.js';
import {actorGeometry,actorMovement,articulatePoint} from '../actor-model.js';

const world=buildStateWorld({tri(){},quad(){},box(){},cyl(){},water(){},material(){}});
const collision=createCollisionWorld(world);
const game=createGame(world);
after(()=>game.destroy(true));
const {table}=game.transit,{breeze:n}=table;
const get=code=>n.hubs.find(p=>p.code===code||p.id===code);
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const close=(x,y,e=1e-6)=>assert.ok(Math.abs(x-y)<e,x+' vs '+y);
const sample=(s,t)=>servicePosition(s,500,500+t);

test('every Breeze stop has a clear curb, an aligned door and a working return journey',()=>{
  assert.equal(new Set(n.local.map(p=>p.code)).size,n.local.length);
  assert.ok(n.local.length>=204);
  for(const [i,a] of n.hubs.entries()){
    const b=n.hubs[(i+33)%n.hubs.length];
    assert.equal(table.lookup.get(a.id),a);
    assert.ok(!collision.hitAtHeight(a,.38,world.walkHeightAt(a.x,a.z)+1),a.name);
    for(const [start,end] of [[a,b],[b,a]]){
      const trip=n.plan(start.id,end.id,1439.8);
      assert.equal(trip.stop,end);
      const [r]=trip.rides;
      assert.equal(r.start,n.pickup(start.id,1439.8));
      assert.ok(r.start>=1439.8&&r.start<1454.8);
      close(r.start+1440,n.pickup(start.id,2879.8));
      assert.equal(r.leave,r.start+n.dwell);
      assert.ok(trip.price>=3&&trip.price<=7);
      const s=r.service;
      const t=start===a?0:s.calls[1].arrive;
      const v=sample(s,t+2);
      assert.ok(v.shuttle&&v.open===1&&v.speed===0);
      assert.equal(v.here,a);
      close(Math.sin(v.a),a.dx,.0005);close(-Math.cos(v.a),a.dz,.0005);
      const door=coachPoint(v,0,breezeLayout.door);
      close((a.x-door.x)*a.dx+(a.z-door.z)*a.dz,0,.002);
      assert.ok(gap(door,a)>3&&gap(door,a)<4.1);
      for(let j=-2;j<=2;j++){
        const p=coachPoint(v,0,j*1.27);
        assert.ok(!collision.hitAtHeight(p,1.246,v.y+1.36),a.name);
      }
      assert.equal(sample(s,t).open,0);
      assert.equal(sample(s,t+n.dwell).open,0);
    }
  }
  assert.equal(n.plan('beach','downtown',450),null,'standard fare rules apply at main stations');
  assert.equal(n.plan('lantern',n.local[0].id,55),null,'no road to Lantern Key');
  assert.equal(n.plan(n.local[0].id,n.local[0].id,77),null);
  assert.equal(n.plan(n.local[0].id,'no stop',15),null);
});

test('stop finder accepts codes, place names and activities, and marks both mainland ferry approaches',()=>{
  const stop=get('B198');
  for(const [q,k] of [['basketball',3],['grocery',2],['bowling',3],['train',5]]){
    assert.ok(n.find(stop,q).length>=k,q);
  }
  assert.equal(n.find(null,'b198',world.spawn)[0].p,stop);
  assert.ok(n.find(null,'Palm Court',world.spawn).some(q=>q.p===stop));
  assert.equal(n.find(stop,'B198').length,0);
  for(const p of table.ports.filter(q=>!q.offshore)){
    const stop=n.local.find(q=>q.quay===p.id);
    assert.ok(stop&&gap(stop.road,p.road)<25);
  }
  const sign=transitDisplays(game.transit,{...stop,y:1.66},[]).find(p=>p.key==='breeze/'+stop.code);
  assert.ok(sign?.rects.length>40);
  close((sign.z-stop.shelter.z)*stop.dx-(sign.x-stop.shelter.x)*stop.dz,.503,.0001);
});

test('the Ocean Drive turnaround stays on asphalt with bounded steering, speed and braking',()=>{
  const a=get('B198'),b=get('B197');
  const [{service:s}]=n.plan(a.id,b.id,700).rides;
  const leg=s.legs[0];
  assert.ok(leg.path.length<630&&leg.path.length>gap(a,b));
  let prev=leg.position(0),steer=0,curve=0,stagger=0;
  collision.setCoaches([prev]);
  assert.ok(collision.coachAt(coachPoint(prev,0,3.15),.05));
  assert.ok(!collision.coachAt(coachPoint(prev,0,3.4),.1));
  collision.setCoaches([]);
  for(let i=1;i<=2400;i++){
    const v=leg.position(i/2400);
    const dt=leg.duration/(2400*minutesPerSecond);
    assert.ok(Math.abs(v.speed-prev.speed)<=1.95*dt);
    assert.ok(v.travel+1e-8>=prev.travel);
    const diff=Math.abs(Math.atan2(Math.sin(v.a-prev.a),Math.cos(v.a-prev.a)));
    curve=Math.max(curve,diff/Math.max(.0001,v.travel-prev.travel));
    for(let k=0;k<4;k++)assert.ok(v.roll[k]+1e-8>=prev.roll[k]);
    stagger=Math.max(stagger,Math.abs(v.roll[0]-v.roll[1]));
    breezeGroups(v,true,(key,group,z,x,m)=>{
      if(group<4||group>7)return;
      steer=Math.max(steer,Math.abs(m.turn));
      assert.ok(Math.sign(m.turn||0)===(v.steer?Math.sign(v.steer)*(group<6?1:-1):0));
    });
    assert.equal(world.surface(v.x,v.z),'paved');
    for(let j=-2;j<=2;j++)assert.ok(!collision.hitAtHeight(coachPoint(v,0,j*1.271),1.246,v.y+1.36));
    prev=v;
  }
  assert.ok(steer>.5&&steer<.644);
  assert.ok(curve<.27);
  assert.ok(stagger>5.8);
});

test('both leads step on the extended tread, clear the sill and settle before the doors close',()=>{
  for(const a of ['airport','B030','B031','B108','B113','B198','B199','B200','B201','B202','B203','B204'].map(get)){
    const service=n.plan(a.id,get('B006').id,480).rides[0].service;
    const v=sample(service,2);
    for(const lead of ['Lucia','Jason'])for(const exit of [false,true]){
      const pose=age=>breezeBoarding(v,{lead},a,age,exit,world.walkHeightAt);
      assert.ok(gap(pose(0),a)<.002);
      const seat=coachPoint(v,...breezeLayout.seats[0]);
      assert.ok(gap(pose(8.8),seat)<.0001);
      const sites=new Set();
      for(let i=0;i<=120;i++){
        const p=pose(1.28+i*.038);
        if(p.treads?.weight!==1)continue;
        const mesh=actorGeometry(p,true),motion=actorMovement(p,5+i*.038,mesh);
        const u=(p.x-v.x)*Math.cos(v.a)+(p.z-v.z)*Math.sin(v.a);
        if(u<.33||u>2.3)continue;
        const s=exit?1:-1;
        let lowest=Infinity;
        for(const q of mesh.soles){
          const [x,h,z]=articulatePoint(q,motion),edge=u-s*z;
          if(edge>1.596)continue;
          const surface=edge<1.073?.335:edge<1.122?.167:.231;
          const clearance=p.groundY+h-v.y-surface;
          lowest=Math.min(lowest,clearance);
          if(clearance<.026)sites.add(surface);
        }
        assert.ok(lowest>-.001,a.name+' shoe clipping step at '+i);
      }
      assert.ok(sites.has(.231)&&sites.has(.335));
    }
  }
});

test('direct trips survive a save at either curb and on the move without a second charge',t=>{
  const old=globalThis.localStorage,a=get('B198'),b=get('B197');
  const values=new Map([[progressSaveKey,JSON.stringify({v:3,x:a.x,z:a.z,a:0,day:.999,cash:15,health:100})]]);
  globalThis.localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
  let g;
  function launch(){g=createGame(world);g.start('free')}
  t.after(()=>{g?.destroy(true);globalThis.localStorage=old});
  launch();
  assert.equal(g.actionLabel,'Transit');
  assert.equal(g.transit.here().id,a.id);
  const result=g.transit.buy(a.id,b.id);
  assert.equal(result.paid,3);
  assert.ok(g.transit.buy(a.id,b.id).error);
  const j=g.transit.journey,s=j.ride.service;
  assert.ok(j.route.arrival>1440);
  for(const age of [3.717,s.length*.46,s.length-3.211]){
    const elapsed=j.ride.start+age-g.transit.now;
    g.transit.tick(elapsed/minutesPerSecond);
    const snapshot=()=>{
      const t=g.transit,{unit:v}=t.journey;
      const units=t.nearby(v);
      const camera=rideCamera(t.journey,0);
      const actors=t.riders(camera,units,{lead:g.protagonist});
      assert.equal(units.filter(u=>u.shuttle).length,1);
      assert.ok(actors.some(p=>p.rim&&coachOf(p)?.shuttle));
      assert.ok(actors.some(p=>p.lead===g.protagonist));
      assert.ok(!t.nearby({x:v.x+1e4,z:v.z},100).some(u=>u.shuttle));
      return [t.now,v.x,v.y,v.z,v.a,v.open,...v.roll,g.cash,camera,actors.map(p=>[p.id,p.x,p.z,p.pose])];
    };
    const first=snapshot();
    g.destroy();launch();
    assert.equal(g.cash,12);
    assert.deepEqual(snapshot(),first);
  }
  g.transit.skip();g.transit.skip();
  assert.equal(g.transit.trips,1);
  assert.equal(g.transit.here().id,b.id);
  assert.equal(g.transit.last.id,b.id);
  assert.equal(g.cash,12);
  g.destroy();launch();
  assert.equal(g.transit.active,false);
  assert.equal(g.transit.trips,1);
});

test('captions at departure and arrival have a destination recording, including the transfers',()=>{
  for(const bank of Object.values(audio)){
    const bytes=readFileSync(new URL('../audio/'+bank.clip+'.mp3',import.meta.url));
    const code=createHash('sha256').update(bytes).digest('hex').slice(0,10);
    assert.ok(bank.clip.endsWith('-'+code));
  }
  for(const to of n.hubs){
    const bank=audio[breezeBank(to)],calls=breezeCalls(to);
    for(const line of Object.values(calls)){
      const take=bank.takes[speechKey(line)];
      assert.ok(take&&take[1]>1&&take[1]<6,line);
    }
  }
  const ride=n.plan(get('B001').id,'airport',456).rides[0];
  const cue=t=>announcement({clock:ride.start+t,ride,unit:sample(ride.service,t)});
  assert.equal(cue(0),null);
  assert.equal(cue(1).text,breezeCalls(ride.to).welcome);
  assert.equal(cue(12),null);
  assert.equal(cue(ride.service.calls[1].arrive).text,breezeCalls(ride.to).arrive);
});

test('the tilting cabin has one rigid basis, and all four wheels follow the grade',()=>{
  const {track,axles,radius}=breezeLayout;
  for(const grade of [-.37,-.16,.11,.24,.38])for(const cross of [-.098,.12]){
    for(const angle of [-2.83,-.791,0,1.06,2.79]){
      const v={x:-2906.1234,z:1504.678,a:angle,kind:'bus',shuttle:true};
      const c=Math.cos(v.a),s=Math.sin(v.a);
      const height=(x,z)=>27+grade*((x-v.x)*s-(z-v.z)*c)+cross*((x-v.x)*c+(z-v.z)*s);
      suspension(v,height);
      const cabin=coachRig(v);
      const matrix=v.tilt;
      assert.ok(matrix&&matrix.every(Number.isFinite));
      for(let i=0;i<3;i++)for(let j=0;j<3;j++){
        let dot=0;
        for(let k=0;k<3;k++)dot+=matrix[3*i+k]*matrix[3*j+k];
        close(dot,i===j?1:0);
      }
      for(const [k,x] of [-track,track,-track,track].entries()){
        const point=coachPoint(v,x,axles[k>>1]);
        const [u,y,w]=coachSurface(cabin,[point.x,v.y+v.hubs[k]-radius,point.z]);
        close(y,height(u,w)+.039,.000001);
      }
      const eye=rideCamera({unit:v},1);
      const expected=coachPoint(v,-.552,-2.133);
      const [x,y,z]=coachSurface(cabin,[expected.x,v.y+1.783,expected.z]);
      close(eye.x,x);close(eye.y,y);close(eye.z,z);
    }
  }
});

test('six shelter charts follow the surveyed trails and point towards the correct side of the case',()=>{
  const routes=n.find(null,'hiking');
  assert.equal(routes.length,6);
  const {chart:[x,y,z],floor,places}=waystation.Waystation.meta;
  for(const t of world.trails){
    const p=routes.find(q=>q.p.trail===t)?.p;
    assert.ok(p&&p.trail&&p.local);
    assert.equal(n.find(null,t.name)[0].p,p);
    assert.ok(gap(p,t.trailhead)<5);
    const s=p.shelter,chart=n.chart(p);
    assert.equal(n.chart(p),chart,'one survey per map');
    assert.equal(world.trailAt(s.x,s.z,2.3),null,'clear of trail');
    const o=coachPoint({...s,a:p.a},x,z);
    const sign=transitDisplays(game.transit,{...p,y:s.y+1.6},[]).find(q=>q.key==='trail/'+p.code);
    assert.ok(sign&&sign.chart===chart);
    close(s.y+y,sign.y);close(o.x,sign.x);close(o.z,sign.z);
    const tip=t.trailhead;
    assert.ok(chart.direction*((tip.x-p.x)*Math.cos(sign.a)+(tip.z-p.z)*Math.sin(sign.a))>2);
    for(const [point,[u,v]] of [[tip,chart.line[0]],[t.lookout,chart.line.at(-1)]]){
      close(chart.x0+u/chart.scale,point.x);
      close(chart.z0-v/chart.scale,point.z);
    }
    const bottom=[];
    let count=0;
    projectSign(sign,(vertices,col,material)=>{
      assert.equal(material,4);
      assert.match(col,/^#[a-f0-9]{6}$/);
      const [[a,b],[d,e],[g,h]]=vertices.map(([X,Y,Z])=>{
        const u=(X-o.x)*Math.cos(sign.a)+(Z-o.z)*Math.sin(sign.a);
        const v=Y-sign.y;
        assert.ok(Math.abs(u)<.472&&Math.abs(v)<.661,p.name);
        if(v<-.54&&v>-.63)bottom.push(u);
        return [u,v];
      });
      assert.ok((d-a)*(h-b)>(e-b)*(g-a),p.name+' reversed ink');
      count++;
    });
    assert.equal(count,chart.faces.length);
    assert.ok(count>800&&count<2200,p.code+' has '+count+' faces');
    // Two gutters separate length, ascent and the Start arrow.
    assert.ok(bottom.length>200);
    assert.ok(!bottom.some(u=>u>-.2&&u<-.17||u>.115&&u<.131));
    const {corners,length}=p.access;
    assert.equal(corners.at(-1),tip);
    assert.ok(length>=gap(p,tip)&&length<6.4);
    for(let j=1;j<corners.length;j++)for(let i=0;i<=32;i++){
      const a=corners[j-1],b=corners[j];
      const q={x:a.x+(b.x-a.x)*i/32,z:a.z+(b.z-a.z)*i/32};
      assert.ok(!collision.hitAtHeight(q,.456,world.walkHeightAt(q.x,q.z)+1),p.name);
    }
    let group;
    for(let clock=350;clock<1400;clock+=44){
      group=[];breezeQueue(group,n,p,clock);
      if(group.length===2)break;
    }
    assert.equal(group.length,2);
    for(const v of group){
      close(v.seatFloor,s.y+floor);
      const z=-(v.x-s.x)*p.dx-(v.z-s.z)*p.dz;
      assert.ok(places.some(n=>Math.abs(n-z)<1e-5));
    }
    close(gap(...group),places[1]-places[0]);
  }
});

test('both the shuttle and trail guide work on the walk from every shelter, with manual takeover',t=>{
  const old=globalThis.localStorage,home=get('B198');
  const slot={v:3,x:home.x,z:home.z,a:0,day:.45,cash:250,health:100};
  globalThis.localStorage={getItem:k=>k===progressSaveKey?JSON.stringify(slot):null,setItem(){},removeItem(){}};
  const sim=createGame(world);
  t.after(()=>{sim.destroy(true);globalThis.localStorage=old});
  sim.start('free');
  const {transit,hiking}=sim;
  for(const trail of world.trails){
    const to=transit.table.breeze.local.find(p=>p.trail===trail);
    assert.ok(!transit.buy(transit.here().id,to.id).error);
    assert.ok(!hiking.atShelter(trail)&&!hiking.begin(trail));
    transit.skip();
    assert.equal(transit.last,to);
    assert.equal(transit.here(),to);
    assert.ok(hiking.atShelter(trail));
    assert.ok(!hiking.begin(trail,true));
    assert.ok(hiking.begin(trail));
    sim.update(.12,{moveX:.7});
    assert.equal(hiking.guide,null);
    assert.ok(hiking.begin(trail));
    for(let i=0;i<91;i++)sim.update(.11,{});
    assert.equal(hiking.guide?.trail.id,trail.id,to.name);
    assert.ok(hiking.record(trail).furthest>9,to.name);
    assert.equal(hiking.record(trail).visits,0);
    hiking.stop();
    assert.ok(hiking.begin(trail,true));
    for(let i=0;i<155&&hiking.guide;i++)sim.update(.12,{});
    assert.equal(hiking.guide,null);
    assert.ok(gap(sim.player,trail.trailhead)<.61,to.name);
    // Cover a real manual walk back to the departure point.
    for(const q of to.access.corners.slice(0,-1).reverse()){
      for(let i=0;i<34&&gap(sim.player,q)>.33;i++){
        const a=Math.atan2(q.x-sim.player.x,sim.player.z-q.z);
        sim.update(.07,{moveY:.68,viewAngle:a});
      }
    }
    assert.equal(transit.here(),to);
  }
});
