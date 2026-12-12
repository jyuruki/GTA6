import {after,test} from 'node:test';
import assert from 'node:assert/strict';
import {buildStateWorld} from '../state-world.js';
import {createCollisionWorld} from '../physics.js';
import {createGame} from '../sim.js';
import {progressSaveKey} from '../save-slots.js';
import {boarding,cabinPeople,railQueueSize,coachPoint} from '../transit-cabin.js';
import {installTransit,reserveTransit} from '../transit-sites.js';
import {buildingLevel} from '../building-models.js';
import {coachOf,coachRig} from '../coach-light.js';
import {transitDisplays,projectSign} from '../transit-signs.js';
import {announcement,boundFor,nextStop,changeFor,finalStop} from '../transit-cues.js';
import {createTransitAudio} from '../transit-audio.js';
import bank from '../transit-takes.js';
import {speechKey} from '../neighborhood-script.js';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {servicePosition} from '../transit.js';
import {rideCamera,rideViews} from '../transit-board.js';
import {projectTransit,serviceDetail} from '../transit-art.js';
import {actorGeometry,actorMovement,articulatePoint} from '../actor-model.js';
import {gripSocket,steeringTarget} from '../driving-pose.js';

const w=buildStateWorld({tri(){},box(){},cyl(){},water(){},material(){}});
const game=createGame(w),grid=createCollisionWorld(w),{table}=game.transit;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
after(()=>game.destroy(true));
const passenger={lead:'Lucia',outfit:'berry'};
function car(v,clock,eye=v,who=passenger){
  const people=[];
  cabinPeople(people,[v],eye,clock,table,{unit:v},who,w.walkHeightAt);
  return people;
}
function local(p,v){
  const c=Math.cos(v.a),s=Math.sin(v.a),u=p.x-v.x,t=p.z-v.z;
  return [u*c+t*s,t*c-u*s];
}
function separated(a,b){
  // Separating axes of the two moving body shells. Include the bumpers.
  const dx=a.x-b.x,dz=a.z-b.z;
  if(dx*dx+dz*dz>121)return true;
  const co=Math.abs(Math.cos(a.a-b.a)),si=Math.abs(Math.sin(a.a-b.a));
  for(const q of [a,b]){
    const c=Math.cos(q.a),s=Math.sin(q.a);
    if(Math.abs(dx*c+dz*s)>1.28*(1+co)+4.84*si+.23||
       Math.abs(dz*c-dx*s)>4.84*(1+co)+1.28*si+.23)return true;
  }
  return false;
}

test('all active coaches clear one another through the complete repeating service pattern',()=>{
  const services=table.services.filter(s=>s.kind==='bus');
  assert.ok(services.length===8&&services.every(s=>60%s.interval===0));
  // Include the runs left over from yesterday as well as new departures.
  for(let clock=0;clock<60;clock+=.0625){
    const units=[];
    for(const s of services){
      let start=s.offset+Math.floor((clock-s.offset)/s.interval)*s.interval;
      for(;start>=clock-s.length;start-=s.interval){
        const v=servicePosition(s,start,clock);
        for(const q of units)if(!separated(v,q))assert.fail(v.id+' meets '+q.id+' at '+clock);
        units.push(v);
      }
    }
  }
});

test('queues, seats and both doorways stay clear through every rush hour call',()=>{
  let crossings=0;
  for(const s of table.services)for(const [i,call] of s.calls.entries()){
    const first=i===0,last=i===s.calls.length-1,rail=s.kind==='rail';
    const clock=500,start=clock-call.arrive;
    const previous=new Map(),doors=new Set();
    for(let k=first?0:-145;k<=(last?240:325);k++){
      const t=clock+k/40,v=servicePosition(s,start,t);
      const people=car(v,t);
      for(const [a,p] of people.entries()){
        const [x,z]=local(p,v),tag=p.id||p.lead;
        const before=previous.get(tag);
        if(before){
          const da=p.a-before.a;
          assert.ok(Math.abs(Math.atan2(Math.sin(da),Math.cos(da)))<.17,tag+' spins');
          assert.ok(Math.hypot(x-before.x,z-before.z)<.073,tag+' jumps');
        }
        previous.set(tag,{x,z,a:p.a});
        if(x>=1.08&&x<=1.608){
          const door=rail?Math.sign(z)*3.05:z>0?1.31:-3.65;
          assert.ok(Math.abs(z-door)<.028&&v.open>.89,tag+' misses the open door');
          doors.add(door);crossings++;
        }
        if(!rail&&x>2.15)assert.ok(!grid.hit(p,.283),tag+' at '+call.stop.name);
        for(let b=a+1;b<people.length;b++){
          if(distance(p,people[b])<.585)assert.fail(tag+' overlaps '+people[b].id+' at '+t);
        }
      }
    }
    const expected=rail?[-3.05,3.05]:first?[-3.65]:last?[1.31]:[-3.65,1.31];
    assert.deepEqual([...doors].sort((a,b)=>a-b),expected);
  }
  assert.ok(crossings>960);
});

test('windows and doors open through the whole Blender hull and leave a usable sill',()=>{
  for(const kind of ['bus','rail'])for(const open of [0,1])for(const detail of [true,'street']){
    const rail=kind==='rail',k=rail?.28:0,faces=[];
    projectTransit({kind,x:0,z:0,a:0,y:0,open},detail,(pts,color,mat)=>faces.push({pts,mat}));
    const glass=faces.filter(f=>f.mat===38);
    assert.ok(glass.length>6);
    for(const d of rail?[-3.05,3.05]:[-3.65,1.31]){
      // Cast through the right flank at two shoulder positions and one
      // low point. A painted rectangle in front of a solid wall fails.
      for(const h of [.711,1.573])for(const z of [d-.129,d+.231]){
        const hit=faces.some(({pts})=>{
          if(!pts.every(p=>p[0]>1.08))return false;
          let inside=false;
          for(let i=0,j=pts.length-1;i<pts.length;j=i++){
            const [,y,a]=pts[i],[,Y,b]=pts[j];
            if((y>h+k)!==(Y>h+k)&&z<a+(b-a)*(h+k-y)/(Y-y))inside=!inside;
          }
          return inside;
        });
        assert.equal(hit,!open,kind+' door at '+d);
      }
      if(!rail){
        const reach=faces.some(({pts})=>pts.some(([x,y,z])=>x>1.75&&y<.21&&Math.abs(z-d)<.61));
        assert.equal(reach,!!open);
      }
    }
  }
});

test('operators reach both controls, passenger cameras exclude their own head and seats retain the chosen clothes',()=>{
  for(const s of table.services){
    const time=s.offset+21,v=servicePosition(s,s.offset,time);
    const people=car(v,time),pilot=people.find(p=>p.rim);
    const match=people.find(p=>p.lead);
    assert.equal(match.outfit,passenger.outfit);
    assert.equal(match.sitProgress,1);
    for(const detail of [true,'mid',false]){
      const mesh=actorGeometry(pilot,detail);
      for(const at of [0,1.25,3.18,4.6]){
        const motion=actorMovement(pilot,at,mesh);
        for(const side of [1,-1]){
          const actual=articulatePoint([...gripSocket(mesh,side),side===1?17:16],motion);
          const wanted=steeringTarget(pilot,side);
          assert.ok(Math.hypot(...actual.map((x,i)=>x-wanted[i]))<.005,s.id+' grip');
        }
      }
    }
    for(const [i] of rideViews.entries()){
      const view=rideCamera({unit:v},i);
      assert.ok([view.x,view.y,view.z,view.tx,view.ty,view.tz,view.fov].every(Number.isFinite));
      const seen=car(v,time,view);
      assert.equal(seen.some(p=>p.lead),i!==3);
      assert.equal(seen.some(p=>p.rim),i!==1);
    }
  }
});

test('both shoes use the actual bus tread while knees, shins and ankles remain joined',()=>{
  const checked=new Set();
  for(const s of table.services.filter(s=>s.kind==='bus')){
    for(const [i,call] of s.calls.entries()){
      const start=500-call.arrive;
      for(let k=0;k<=61;k++){
        const clock=500+k/20,v=servicePosition(s,start,clock);
        for(const p of car(v,clock)){
          if(p.treads?.weight!==1)continue;
          const [u,z]=local(p,v);
          if(u<.7||u>2.39)continue;
          const rig=actorGeometry(p,false),pose=actorMovement(p,clock,rig);
          const a=p.a-v.a,c=Math.cos(a),d=Math.sin(a);
          for(let j=0;j<2;j++){
            const ankle=rig.pivots[34+j];
            const toe=articulatePoint([...ankle,34+j],pose);
            const leg=articulatePoint([...ankle,14+j],pose);
            assert.ok(Math.hypot(...toe.map((x,i)=>x-leg[i]))<.0002);
            const h=p.treads.feet[j][0];
            if(Math.abs(h-v.y-.181)<.001)checked.add(s.id+'/'+i+(z<0?' in':' out'));
          }
          let contact=2;
          for(const q of rig.soles){
            const [x,y,b]=articulatePoint(q,pose),edge=u+c*x-d*b;
            const step=edge<1.216?.326:edge<1.372?.3535:edge<1.814?.182:-.027;
            contact=Math.min(contact,y+p.y-v.y-step);
          }
          assert.ok(contact>=-.001&&contact<.043,p.id+' treads at '+[k,z,contact].join('/'));
        }
      }
    }
  }
  assert.equal(checked.size,table.services.filter(s=>s.kind==='bus').reduce((n,s)=>n+s.legs.length*2,0));
});

test('a saved ticket restores seated riders, doors, operator and camera at the same phase',t=>{
  const old=globalThis.localStorage,at=table.lookup.get('airport');
  const data=new Map([[progressSaveKey,JSON.stringify({v:3,x:at.x,z:at.z,a:0,day:.999,health:100,cash:80})]]);
  globalThis.localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  const game=createGame(w);
  t.after(()=>{game.destroy(true);globalThis.localStorage=old});
  game.start('free');
  // Inspect the same live timetable used by the game and its journey HUD.
  for(const [from,to] of [['airport','beach'],['beach','bayside']]){
    const at=table.lookup.get(from);
    Object.assign(game.player,{x:at.x,z:at.z});
    game.cash=80;game.day=.999;
    const result=game.transit.buy(from,to);
    assert.ok(!result.error,result.error);
    for(const seconds of [1.13,3.66,8.41]){
      game.transit.tick(seconds);
      const {unit,clock}=game.transit.journey;
      const before=car(unit,clock);
      const data=JSON.parse(JSON.stringify(game.transit.snapshot()));
      Object.assign(game.player,{x:at.x,z:at.z});
      game.transit.restore(data);
      const resumed=game.transit.journey;
      assert.equal(resumed.clock,clock);
      assert.deepEqual(car(resumed.unit,resumed.clock),before);
      assert.deepEqual(rideCamera(resumed,2),rideCamera({unit},2));
      assert.equal(game.cash,80-result.paid);
    }
    game.transit.skip();
  }
});

test('both ends of each sleeper clear their neighbours, including across span joins',()=>{
  const sites=[],deck=13.45;
  const world={heightAt:()=>0,siteLights:[],solids:[]};
  const paths=reserveTransit(()=>{});
  installTransit({quad(){},tri(){},box(){},architecture:site=>sites.push(site)},world,paths);
  const ties=sites.filter(s=>s.fitting==='ties');
  assert.ok(ties.length<1900);
  const ends=[];
  for(const s of ties){
    const [x,,z,,c,d,,scale]=s.root;
    assert.equal(buildingLevel(s,x,deck-1,z),3);
    assert.equal(buildingLevel(s,x,deck+1,z),0);
    assert.equal(buildingLevel(s,x+110,deck+1,z),3);
    for(const off of s.design==='Sleeper'?[0]:[1.65,.55,-.55,-1.65]){
      for(const sign of [-1,1]){
        const u=sign*2.923,v=off*scale,t=x+u*c-v*d,h=z+u*d+v*c;
        const prev=ends.at(-2);
        if(prev)assert.ok((t-prev.t)*d-(h-prev.h)*c>.376,'crossed inside the bend');
        ends.push({t,h});
      }
    }
  }
  const count=paths.reduce((n,p,i)=>n+Math.ceil((p.length+(!i||i===paths.length-1?9:0))/4.4),0)*4;
  assert.equal(ends.length,count*2);
  assert.equal(sites.filter(s=>s.design.startsWith('Stop-')).length,table.stops.length);
  assert.equal(sites.filter(s=>s.design==='Breeze').length,10);
  assert.equal(sites.filter(s=>s.design==='Landing').length,10);
});

test('commuters come from the recessed lift, stagger their turns and clear the central landing',()=>{
  const s=table.services[0],p=s.calls[0].stop,v=servicePosition(s,0,0);
  for(const leave of [90,496,856,1080]){
    const entered=new Set(),prev=new Map();
    for(let k=1000;k>=240;k--){
      const wait=k/40,group=[];
      for(let i=0;i<railQueueSize(p,leave,leave-wait);i++){
        const q=boarding(v,p,s,i,wait,leave);
        if(!q)continue;
        const [x,z]=local(q,v);
        if(!entered.has(i)){
          assert.ok(x>4.62&&Math.abs(z)<.44);
          entered.add(i);
        }
        if(x>=3.37)assert.ok(Math.abs(z)<.675);
        if(x<3.37)assert.ok(x>=2.52);
        if(prev.has(i))assert.ok(distance(q,prev.get(i))<.059);
        for(const a of group)assert.ok(distance(a,q)>.595,'passengers too close at '+wait);
        group.push(q);prev.set(i,q);
      }
    }
    assert.equal(entered.size,leave===496||leave===1080?3:2);
  }
});

test('in-car, curbside and destination signs match live departures and face the viewer',()=>{
  for(const p of table.stops){
    const time=table.departures(p.id,480)[0].leave-3;
    const transit={now:time,table};
    const board=transitDisplays(transit,{...p.road,y:1.7},[])[0];
    assert.equal(coachOf(board),null);
    assert.ok(board?.key.startsWith('stop/')&&board.key.includes('NOW'),p.id);
    const back={x:p.x-p.dz*2,y:1.8,z:p.z+p.dx*2};
    assert.equal(transitDisplays(transit,back,[]).length,0);
    let n=0;
    projectSign(board,(points,col,mat)=>{
      assert.equal(mat,4);
      assert.ok(points.flat().every(Number.isFinite));
      if(col==='#84ffc2')n++;
    });
    assert.ok(n>20);
  }
  for(const s of table.services){
    for(const clock of [2,16]){
      const v=servicePosition(s,0,clock);
      const eye=(x,z)=>({...coachPoint(v,x,z),y:v.y+1.61});
      const cab=transitDisplays({table,now:clock},eye(0,0),[v]);
      assert.ok(cab.some(q=>q.key.startsWith(clock===2?'AT ':'NEXT ')),s.id);
      const street=transitDisplays({table,now:clock},eye(0,-14),[v]);
      assert.ok(street.some(q=>q.key.startsWith(s.line+'  ')),s.id);
      for(const q of [...cab,...street])assert.equal(coachOf(q),q.key.startsWith('stop/')?null:coachRig(v));
    }
    const v=servicePosition(s,0,4);
    function count(d){
      const detail=serviceDetail(v,v.x+d,v.y+1.6,v.z);
      let n=0;
      projectTransit(v,detail,pts=>n+=pts.length-2);
      return n;
    }
    assert.ok(count(21)<count(2)*.6&&count(105)<count(21)*.1);
  }
});

function phase(ride,route,clock){
  return {ride,route,clock,unit:servicePosition(ride.service,ride.start,clock)};
}

test('the on-demand audio bank covers every departure, destination, transfer and stop caption',()=>{
  const recording=bank['bayline-pa'];
  const bytes=readFileSync(new URL('../audio/'+recording.clip+'.mp3',import.meta.url));
  assert.ok(recording.clip.endsWith(createHash('sha256').update(bytes).digest('hex').slice(0,10)));
  const needed=new Set();
  for(const s of table.services){
    needed.add(boundFor(s.line,s.headsign));
    needed.add(changeFor(s.line));
  }
  for(const p of table.stops){
    needed.add(nextStop(p.name));needed.add(finalStop(p.name));
  }
  assert.equal(needed.size,39);
  const times=[...needed].map(text=>{
    const take=recording.takes[speechKey(text)];
    assert.ok(take,text);
    return take;
  }).sort((a,b)=>a[0]-b[0]);
  let end=0;
  for(const [at,length] of times){
    assert.ok(at>=end&&length>1&&length<3.71);
    end=at+length;
  }
  assert.equal(announcement(null),null);
  for(const start of table.stops)for(const route of table.routes(start.id,1436)){
    for(const [i,r] of route.rides.entries()){
      const at=t=>announcement(phase(r,route,t))?.text;
      const next=route.rides[i+1];
      assert.equal(at(r.leave-4),boundFor(r.service.line,r.service.headsign));
      assert.equal(at(r.leave-.21),undefined);
      assert.equal(at(r.leave+2),nextStop(r.service.calls[r.i+1].stop.name));
      assert.equal(at(r.arrival-2),next?changeFor(next.service.line):finalStop(r.to.name));
      assert.ok(needed.has(at(r.arrival-2)));
    }
  }
});

test('a late MP3 decode cannot start audio after skipping, and repeated updates play a cue once',async t=>{
  const real=globalThis.document;
  globalThis.document={hidden:false};
  t.after(()=>{if(real===undefined)delete globalThis.document;else globalThis.document=real});
  const route=table.routes('beach',1436).find(r=>r.stop.id==='bayside'),ride=route.rides[0];
  const boarding=phase(ride,route,ride.leave-5);
  const starts=[],stops=[];
  const control=()=>({value:0,setTargetAtTime(){}});
  const node=()=>({gain:control(),frequency:control(),Q:control(),connect(){},disconnect(){},start(){},stop(){}});
  const ac={state:'running',currentTime:0,createOscillator:node,createBiquadFilter:node,createGain:node,
    createBufferSource:()=>({...node(),start(...args){starts.push(args)},stop(){stops.push(true)}})};
  let done;
  const pending=new Promise(resolve=>{done=resolve});
  const audio=createTransitAudio(ac,{}, {get:id=>{
    assert.equal(id,bank['bayline-pa'].clip);return pending;
  }},()=>{},()=>{});
  audio.update(boarding);audio.update(null);done({});
  await pending;
  assert.equal(starts.length,0);
  audio.update(boarding);audio.update(boarding);
  await pending;
  assert.deepEqual(starts[0].slice(1),bank['bayline-pa'].takes[speechKey(announcement(boarding).text)]);
  assert.equal(starts.length,1);
  audio.update(phase(ride,route,ride.arrival-6.5));await pending;
  assert.equal(starts.length,2);assert.equal(stops.length,1);
  audio.release();assert.equal(stops.length,2);
  // On reload the caption may be nearly over. Do not restart it.
  audio.update(phase(ride,route,ride.arrival-1));await pending;
  assert.equal(starts.length,2);audio.release();
});

test('a legacy cross-bay ticket arriving 70 minutes earlier finishes once and preserves the fare',t=>{
  const at=table.lookup.get('bayside'),last=table.lookup.get('washington'),old=globalThis.localStorage;
  const ticket={from:at.id,to:last.id,booked:37,clock:584.5,paid:4};
  const save={v:3,x:at.x,z:at.z,a:0,day:ticket.clock/1440,health:100,cash:76,transit:{trips:3,ticket}};
  const data=new Map([[progressSaveKey,JSON.stringify(save)]]);
  globalThis.localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  const g=createGame(w);
  t.after(()=>{g.destroy(true);globalThis.localStorage=old});
  g.start('free');
  assert.ok(g.transit.active);
  assert.equal(g.transit.journey.route.arrival,515);
  assert.equal(g.transit.journey.paid,4);
  g.transit.tick(.02);g.transit.tick(1);g.transit.skip();
  assert.equal(g.transit.trips,4);assert.equal(g.transit.last.id,last.id);
  assert.ok(distance(g.player,last)<=1.61);
  assert.equal(g.cash,76);
  Object.assign(g.player,{x:at.x,z:at.z});
  for(const schedule of [2,3]){
    g.transit.restore({trips:4,ticket:{...ticket,schedule}});
    assert.equal(g.transit.active,false);
  }
});
