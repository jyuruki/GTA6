import test from 'node:test';
import assert from 'node:assert/strict';
import {buildStateWorld} from '../state-world.js';
import {createGame} from '../sim.js';
import {createCollisionWorld} from '../physics.js';
import {progressSaveKey} from '../save-slots.js';
import {courseStatus,createPacer,crossGate,effort,gateAim,medal,raceTime,standards} from '../swim-race.js';
import {createSwimClub} from '../swim-club.js';

const w=buildStateWorld({box(){},cyl(){},tri(){},quad(){},water(){}});
const stations=w.watch.stations;
const nearby=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function launch(s,events=[]){
  const game=createGame(w,{freePlay:true,event:name=>events.push(name)});
  game.start('free');
  if(game.vehicle)game.act('interact');
  for(let i=0;i<23;i++)game.update(.1);
  Object.assign(game.player,s.counter);
  game.update(.04);
  return game;
}

test('the whole segment between two frames is timed, including turns and a return through a missed gate',()=>{
  for(const s of stations){
    const [gold,silver,bronze]=standards(s);
    assert.deepEqual([gold,silver,bronze,bronze+.1].map(t=>medal(s,t)),[3,2,1,0]);
    for(const [i,g] of s.gates.entries()){
      const local=(u,v)=>({x:g.x+u*Math.cos(g.a)-v*Math.sin(g.a),z:g.z+u*Math.sin(g.a)+v*Math.cos(g.a)});
      assert(Math.abs(crossGate(g,local(-.105,1),local(.065,1))-.105/.17)<1e-9);
      assert.equal(crossGate(g,local(-1,g.r),local(.5,g.r)),undefined);
      assert.equal(crossGate(g,local(.5,0),local(.1,0)),undefined);
      assert.equal(crossGate(g,g,g),undefined);
      const last=s.gates[i-1]||s.apron;
      assert(!courseStatus(s,i,last).missed);
      const a=gateAim(g,last),past={x:g.x+4*(a.x-g.x),z:g.z+4*(a.z-g.z)};
      assert(courseStatus(s,i,past).missed);
      assert(crossGate(g,past,last)>0);
    }
  }
  assert.equal(raceTime(59.996),'1:00.00');
  assert.equal(raceTime(124.51),'2:04.51');
});

test('the other swimmer has a complete, reproducible split list at four refresh rates and after a resume',()=>{
  const hit=createCollisionWorld(w).hit;
  for(const s of stations){
    let reference;
    for(const fps of [15,30,60,120,0]){
      const racer=createPacer(w,s,{},hit);
      if(!fps)racer.update(0,150);
      else for(let n=1;n<fps*150&&!racer.finish;n++)racer.update(1/fps,n/fps);
      assert.equal(racer.next,s.gates.length);
      assert(nearby(racer.actor,s.start)<1.5);
      assert(medal(s,racer.finish)>=2);
      assert(racer.times.every((v,i)=>i===0||v>racer.times[i-1]));
      reference??=racer.times;
      assert.deepEqual(racer.times,reference);
    }
  }
});

test('kick recovery applies only offshore, does not consume energy at rest and rewards pacing',()=>{
  const effortRun=mode=>{
    const b={wind:false,kick:1};
    let distance=0,rest=0;
    for(let i=0;i<60*90;i++){
      const push=mode==='hold'||mode==='pace'&&i%420<217;
      const move=effort(b,1/60,1,push,true);
      distance+=move.factor*(move.sprint?2.61:1.78)/60;
      if(b.wind)rest++;
    }
    return {distance,rest};
  };
  const b={wind:false,kick:1};
  for(let i=0;i<125;i++){
    effort(b,.1,0,true,true);
    effort(b,.1,1,true,false);
  }
  assert.equal(b.kick,1);
  const hold=effortRun('hold'),paced=effortRun('pace');
  assert.equal(paced.rest,0);
  assert(hold.rest>2000);
  assert(paced.distance>hold.distance+10);
  assert(hold.distance>effortRun('cruise').distance);
});

test('a timed race pauses, resumes out at sea, then finishes once and returns the borrowed kit',()=>{
  const storage=new Map(),original=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)
  }});
  try{
    const s=stations[0],events=[];
    let g=launch(s,events),club=g.swimClub;
    const lead=g.protagonist,other=g.otherProtagonist;
    assert.equal(g.actionLabel,'Swim club');
    g.act('interact');
    assert.equal(events.at(-1),'open-swim');
    assert(!club.start(stations[2].id));
    assert(!club.start(s.id,true,'bad'));
    assert(g.wear('linen'));
    g.act('pause');
    assert(club.start(s.id,true,'breaker',true));
    assert(!club.start(s.id));
    assert.equal(g.outfit(),'linen');
    assert(!g.wear('gala'));
    assert.equal(g.people.find(p=>p.lead===lead).outfit,'breaker');
    assert.equal(g.people.filter(p=>p.lead===other).length,1);
    assert.equal(g.people.find(p=>p.lead===other).outfit,'tide');
    g.act('resume');
    assert(!g.canSwitchCharacter);
    const input={moveY:1,sprint:true,viewAngle:-Math.PI*.5};
    for(let i=0;i<30;i++)g.update(.1,input);
    assert.equal(club.current.elapsed,0);
    assert.equal(club.current.countdown,0);
    assert.deepEqual(events.filter(e=>e.startsWith('swim-')),['swim-start','swim-three','swim-two','swim-one','swim-go']);
    for(let i=0;i<54;i++)g.update(.1,input);
    assert.equal(g.swim.afloat,1);
    assert.equal(club.current.next,2);
    const before=club.snapshot(),rival=club.current.rival.actor;
    g.act('pause');g.update(.11,input);
    assert.deepEqual(club.snapshot(),before);
    g.destroy();
    g=createGame(w,{freePlay:true,event:e=>events.push(e)});
    g.start('free');club=g.swimClub;
    assert.deepEqual(club.snapshot(),before);
    assert.equal(club.current.countdown,3);
    assert.equal(g.swim.afloat,1);
    assert(nearby(club.current.rival.actor,rival)<1e-7);
    assert.equal(g.people.find(p=>p.lead===lead).outfit,'breaker');
    let wet=0;
    for(let i=0;i<400&&!club.current.result;i++){
      const m=club.current;
      g.update(.1,{...input,sprint:m.kick>.26||m.next===s.gates.length-1});
      if(g.swim?.afloat>.97)wet++;
    }
    const m=club.current;
    assert(wet>100);
    assert(m.result.won);assert(m.result.best);
    assert.equal(m.result.place,3);
    assert.equal(club.stats(s).best,m.result.time);
    assert.equal(club.stats(s).wins,1);
    assert.equal(club.snapshot().heat,null);
    const record=club.snapshot().record;
    g.update(.07,input);
    assert.equal(club.stats(s).swims,1);
    assert.equal(events.filter(e=>e==='swim-finish').length,1);
    assert.equal(events.filter(e=>e==='swim-result').length,1);
    assert(club.retry());
    assert.equal(club.current.elapsed,0);
    club.leave();
    assert.equal(g.people.find(p=>p.lead===lead).outfit,'linen');
    assert(g.canSwitchCharacter);
    assert.equal(g.actionLabel,'Swim club');
    g.act('switch');
    assert.equal(club.stats(s).best,null);
    g.act('switch');g.destroy();
    assert.deepEqual(JSON.parse(storage.get(progressSaveKey)).swimClub,{heat:null,record});
    g=createGame(w,{freePlay:true});g.start('free');
    assert.deepEqual(g.swimClub.snapshot(),{heat:null,record});
    g.reset();
    assert.deepEqual(g.swimClub.snapshot(),{heat:null,record:{}});
    g.destroy(true);
  }finally{
    if(original)Object.defineProperty(globalThis,'localStorage',original);else delete globalThis.localStorage;
  }
});

test('three unassisted solo finishes earn the First Shift uniform for just one lead, also after reload',t=>{
  const data=new Map(),old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  t.after(()=>{if(old)Object.defineProperty(globalThis,'localStorage',old);else delete globalThis.localStorage});
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)
  }});
  const g=launch(stations[1]),club=g.swimClub;
  assert(!club.member);
  assert.equal(club.counter,stations[1]);
  assert(!club.start(stations[1].id,false,'relay'));
  for(const s of stations){
    assert(!g.wear('relay'));
    assert(!g.wear('dock~tide~relay~Shades'));
    Object.assign(g.player,s.apron);g.update(.01);
    assert.equal(club.counter,null);
    assert(club.start(s.id));
    const m=club.current;
    for(let i=0;i<1250&&!m.result;i++){
      const q=gateAim(s.gates[m.next],s.gates[m.next-1]||s.apron);
      const a=Math.atan2(q.x-g.player.x,g.player.z-q.z);
      g.update(.1,{moveY:1,viewAngle:a,sprint:m.elapsed%7<3.7||m.guide.remaining<7});
      assert(club.active);
    }
    assert(m.result);
    assert(!m.result.won);
    assert.equal(m.times.length,s.gates.length);
    assert(m.result.place>=2);
    assert(!m.rival);
    assert.equal(club.stamps,s.number);
    assert.equal(m.result.joined,s.number===3);
    club.leave();
  }
  assert(club.member);
  assert(g.wear('relay'));
  assert(g.wear('dock~tide~relay~Shades'));
  assert(club.start(stations[2].id,true,'relay',true));
  assert.equal(g.people.find(p=>p.lead===g.protagonist).outfit,'relay');
  g.destroy();
  const reload=createGame(w,{freePlay:true});reload.start('free');
  assert(reload.swimClub.member);
  assert.equal(reload.swimClub.current.suit,'relay');
  reload.swimClub.leave();
  assert.equal(reload.outfit(),'dock~tide~relay~Shades');
  reload.act('switch');
  assert.equal(reload.swimClub.stamps,0);
  assert(!reload.swimClub.member);
  assert(!reload.wear('relay'));
  reload.act('switch');
  assert(reload.wear('relay'));
  reload.destroy();
  const broken=JSON.parse(data.get(progressSaveKey));
  broken.swimClub={};
  data.set(progressSaveKey,JSON.stringify(broken));
  const other=createGame(w,{freePlay:true});other.start('free');
  assert(!other.swimClub.member);
  assert.equal(other.outfit(),'coast');
  other.destroy(true);
});

test('all three road arrivals and all six routes between flags clear the scenery underfoot',()=>{
  const g=launch(stations[0]),hit=createCollisionWorld(w).hit;
  let count=0,samples=0;
  for(const s of stations){
    const road=g.snapToRoad(w.strand.crossing(s.path,0));
    for(const start of [road,...stations.filter(q=>q!==s).map(q=>q.start)]){
      Object.assign(g.player,{x:start.x,z:start.z});
      const points=g.swimClub.routeTo(s.id,road);
      assert(nearby(start,points[0])<1e-6);
      assert(nearby(points.at(-1),s.start)<1e-6);
      let length=0;
      for(let i=1;i<points.length;i++){
        const a=points[i-1],b=points[i],d=nearby(a,b),n=Math.ceil(d*10);
        length+=d;
        for(let k=1;k<=n;k++){
          const x=a.x+(b.x-a.x)*k/n,z=a.z+(b.z-a.z)*k/n;
          assert(!hit({x,z},.43),s.name+' at '+x+'/'+z);
          assert.notEqual(w.ground(x,z),'water');
          samples++;
        }
      }
      assert(length<nearby(start,s.start)+95);
      count++;
    }
  }
  assert.equal(count,9);assert(samples>30000);
  g.destroy(true);
});

test('missed gates count only on returning, incomplete results cancel cleanly and invalid saves do not resume',()=>{
  const s=stations[0],sounds=[];
  const state={status:'play',protagonist:'a',otherProtagonist:'b',player:{...s.apron}};
  const io={available:()=>true,blocked:()=>false,enter:p=>p&&Object.assign(state.player,p),sound:x=>sounds.push(x),
    save(){},leave(){},notify(){},finished(){assert.fail('empty race')}}
  const club=createSwimClub(w,state,io);
  assert(club.start(s.id));
  const checkpoint=club.snapshot();
  const tick=p=>club.step(.05,{},()=>{if(p)Object.assign(state.player,p)});
  for(let i=0;i<60;i++)tick();
  tick({z:s.start.z+7});
  tick({x:s.start.x+2});
  tick({x:s.start.x+3});
  assert(club.current.guide.missed);
  assert.equal(club.current.next,0);
  assert.equal(sounds.filter(s=>s==='swim-return').length,1);
  tick({z:s.start.z});tick({x:s.start.x-1});
  assert.equal(club.current.next,1);
  assert(!club.current.guide.missed);
  tick({x:s.start.x+110});
  assert(!club.active);
  assert.equal(club.stats(s).swims,0);
  Object.assign(state.player,s.apron);
  const bad=[{times:[1,2,3]},{elapsed:Infinity},{elapsed:1e10},{x:null},{z:-45},{suit:'absent'},
    {assist:'false'},{lead:'b'},{id:'unknown'},{kick:-1},{wind:'0'},{times:null},{times:Array(989).fill(0)}];
  for(const changes of bad){
    club.restore({heat:{...checkpoint.heat,...changes}});
    assert(!club.resume(),JSON.stringify(changes));
  }
  club.restore(checkpoint);
  assert(club.resume());
  assert.equal(club.current.next,0);
  club.leave();
  const record={[s.id+'-a']:{best:22.11,swims:2,wins:1e9,splits:['bad']}};
  club.restore({record});
  assert.deepEqual(club.stats(s),{best:22.11,swims:2,wins:2,splits:[]});
});
