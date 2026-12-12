import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createGame} from '../sim.js';
import {voicedLine} from '../dialogue-audio.js';
import {createNeighborhood} from '../neighborhood.js';
import {stageNeighbor} from '../neighborhood-ui.js';
import {neighborStories,smallTalk,crewTalk} from '../neighborhood-script.js';
import {makeResident,tickResident,working,restoreResidents,residentSnapshot} from '../street-life.js';
import {createCameraClip} from '../camera.js';
import takes from '../neighborhood-takes.js';

function unit(job,local=false){
  const tally={visits:2},routes={Lucia:{peak:tally}};
  const world=local?{}:{venues:[{type:'grocery'}],airports:{keys:{}}};
  const s={cash:100,status:'play',player:{x:0,z:0,a:0,speed:1},protagonist:'Lucia',district:'Hill',weather:{rain:0},day:.52,elapsedSeconds:125,
    transit:{table:{services:local?[]:[{}]},trips:3},airline:{flights:4},
    hiking:{trails:local?[]:[{}],snapshot:()=>routes},
    sports:{venues:local?[]:[{kind:'basketball'},{kind:'bowling'}],record:{games:5,bowlingGames:6}},
    city:{record:{food:{cooked:2,spent:22}}}};
  let saves=0,pays=0,enabled=true;
  const p={name:'Morgan Flores',id:'local-A',x:0,z:-1.6,a:2.9,color:'#333333',health:100,pace:1.05,
    life:{key:12,job,index:0,goal:0,points:[{x:0,z:-1.6}],round:1,wait:3,stop:1,pose:'idle'}};
  const io={save(){saves++},reward(){pays++},canCall(){return enabled},notify(){},begin(){},end(){}};
  const n=createNeighborhood(s,world,io);
  function achieve(kind){
    switch(kind){
      case 'cook':s.city.record.food.cooked++;break;
      case 'groceries':s.city.record.food.spent+=5;break;
      case 'basket':s.sports.record.games++;break;
      case 'bowl':s.sports.record.bowlingGames++;break;
      case 'flight':s.airline.flights++;break;
      case 'transit':s.transit.trips++;break;
      case 'hike':tally.visits++;break;
    }
  }
  return {n,p,s,achieve,saves:()=>saves,pays:()=>pays,enable:value=>enabled=value};
}
test('all 400 cues resolve by exact subtitle, include separate lead readings and match the hashed audio files',()=>{
  const plan=JSON.parse(execFileSync(process.execPath,['scripts/speech/neighbors.mjs'],{encoding:'utf8'}));
  let count=0;
  assert.deepEqual(Object.keys(plan).sort(),Object.keys(takes).sort());
  for(const [name,record] of Object.entries(plan)){
    const {clip,takes:marks}=takes[name];
    assert.equal(Object.keys(marks).length,record.lines.length);
    const file=readFileSync(new URL('../audio/'+clip+'.mp3',import.meta.url));
    assert.equal(clip,name+'-'+createHash('sha256').update(file).digest('hex').slice(0,10));
    let end=0;
    for(const [key,text] of record.lines){
      count++;
      const take=voicedLine({voiceBank:name,text});
      assert.deepEqual(take,{clip,take:marks[key]});
      assert.equal(voicedLine({voiceBank:name,text:text+'!'}),null);
      assert.ok(take.take[0]>=end&&take.take[1]>.4);
      end=take.take[0]+take.take[1];
    }
    assert.ok(Math.abs(file.length/8000-end)<.18,clip);
  }
  assert.equal(count,400);
});
test('both advice paths for all twelve jobs survive a reload and return the correct follow-up',()=>{
  for(const [job,d] of neighborStories.entries())for(const answer of [0,1]){
    const {n,p,s,enable}=unit(job);s.protagonist=answer?'Jason':'Lucia';
    assert.ok(n.talk(p));assert.ok(voicedLine(n.scene));assert.equal(s.player.speed,0);
    assert.equal(n.next(),false,'background click must not choose');
    assert.equal(n.choose('yes'),false);
    n.choose('work');assert.equal(n.scene.text,crewTalk.shift);
    n.next();assert.equal(n.scene.text,working(p.life,s.day)?d.shift:d.break);
    assert.ok(voicedLine(n.scene));
    n.choose('story');assert.equal(n.scene.speaker,answer?'Ellis':'Mara');
    n.next();assert.equal(n.scene.text,d.question);assert.equal(n.scene.choices.length,2);
    assert.equal(n.choose('bye'),false);
    n.choose(answer?'b':'a');assert.equal(n.scene.text,d.choices[answer]);assert.ok(voicedLine(n.scene));
    n.next();assert.equal(n.scene.text,d.replies[answer]);n.next(true);
    const snap=JSON.parse(JSON.stringify(n.snapshot()));n.restore(snap);
    assert.equal(n.contacts[0].choice,d.choices[answer]);assert.equal(n.contacts[0].trust,2);
    enable(false);assert.equal(n.call(p.id),false);enable(true);
    n.call(p.id);n.choose('story');n.next();assert.equal(n.scene.text,smallTalk.asked);n.next(true);
    s.elapsedSeconds+=46;assert.equal(n.contacts[0].news,true);
    n.call(p.id);assert.equal(n.scene.text,d.later[answer]);assert.equal(n.scene.call,true);
    assert.equal(n.contacts[0].news,false);assert.equal(n.contacts[0].update,n.scene.text);n.next(true);
  }
});
test('activity requests need a fresh result and pay once after a return call, even across saves and crew changes',()=>{
  for(const [job,d] of neighborStories.entries()){
    const {n,p,s,achieve,pays}=unit(job);
    n.talk(p);n.choose('offer');n.next();assert.equal(n.scene.text,d.request);assert.ok(!n.favor);
    n.choose('no');n.next(true);assert.ok(!n.favor);
    n.call(p.id);n.choose('offer');n.next();n.choose('yes');n.next(true);
    assert.equal(n.favor.kind,d.favor);assert.equal(n.favor.done,false);
    n.call(p.id);n.choose('report');n.next();assert.equal(n.scene.text,smallTalk.waiting);n.next(true);
    n.restore(structuredClone(n.snapshot()));s.protagonist='Jason';achieve(d.favor);
    assert.equal(n.favor.done,true);const pay=n.favor.pay;
    s.status='pause';assert.ok(n.call(p.id));assert.ok(n.choose('report'));
    assert.equal(n.choose('report'),false);n.next();
    assert.equal(n.scene.text,d.thanks);n.next(true);
    assert.equal(n.completed,1);assert.equal(s.cash,100+pay);assert.equal(pays(),1);
    n.restore(JSON.parse(JSON.stringify(n.snapshot())));n.call(p.id);
    assert.equal(n.choose('report'),false);assert.equal(n.choose('offer'),false);
    assert.equal(s.cash,100+pay);n.next(true);
  }
});
test('small maps have a two-neighbor introduction, with distinct contacts and no overlapping or stale commitments',()=>{
  const {n,p}=unit(0,true);n.talk(p);n.choose('offer');n.next();n.choose('yes');n.next(true);
  assert.equal(n.favor.kind,'hello');
  for(const id of ['A','B','B']){n.talk({...p,id:'local-'+id});assert.equal(n.choose('offer'),false);n.next(true)}
  assert.equal(n.favor.done,false);
  n.talk({...p,id:'local-C'});n.next(true);assert.equal(n.favor.done,true);
  assert.equal(n.cancel('local-D'),false);assert.ok(n.cancel(p.id));assert.equal(n.favor,null);
  for(let i=0;i<90;i++){n.talk({...p,id:'local-'+i});n.next(true)}
  assert.equal(n.contacts.length,40);assert.equal(n.contacts[0].id,'local-89');
  n.restore({contacts:[null,{},...n.snapshot().contacts.slice(0,2)],favor:{id:'local-0',kind:'constructor'}});
  assert.equal(n.favor,null);assert.equal(n.contacts.length,2);
  n.restore();assert.equal(n.contacts.length,0);
});
test('the game pauses on choices, resumes play on skip and remembers the speaker through a real slot restore',t=>{
  const old=globalThis.localStorage,store=new Map();
  globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
  const w={kind:'state',spawn:{x:2.5,z:2,a:0},bounds:{minX:-400,maxX:400,minZ:-400,maxZ:400},
    roads:[{x1:0,z1:-260,x2:0,z2:260,w:12},{x1:40,z1:-260,x2:40,z2:260,w:12}],
    places:[],blocks:[],solids:[],ground:()=>'land',terrain:()=>'city'};
  let g;
  t.after(()=>{g?.destroy(true);if(old)globalThis.localStorage=old;else delete globalThis.localStorage});
  g=createGame(w);g.start('free');g.act('interact');
  for(let i=0;i<100&&g.boarding;i++)g.update(.08);
  const p=g.people.find(p=>p.life);
  g.player.x=p.x;g.player.z=p.z+1.3;
  const person=g.nearbyPerson();assert(person);assert.ok(g.talk());
  const first=g.scene,clock=g.time;
  g.update(.5);assert.equal(g.time,clock);g.act('next');assert.equal(g.scene,first);
  g.act('pause');g.act('resume');assert.equal(g.scene,first);assert.equal(first.actorId,person.id);
  g.neighbors.choose('story');g.act('next');g.neighbors.choose('b');
  assert.equal(g.scene.text,neighborStories[person.life.job].choices[1]);
  g.act('skip');assert.equal(g.status,'play');g.destroy();
  g=createGame(w);g.start('free');assert.equal(g.status,'play');
  assert.equal(g.neighbors.contacts[0].id,person.id);
  assert.equal(g.people.filter(q=>q.id===person.id).length,1);
  assert.equal(g.neighbors.contacts[0].choice,neighborStories[person.life.job].choices[1]);
  g.act('pause');assert.ok(g.neighbors.call(person.id));assert.equal(g.status,'scene');g.act('skip');
  g.reset();assert.equal(g.neighbors.contacts.length,0);
});
test('rain redirects pedestrians to a reachable shelter and the original six shifts survive older saves',()=>{
  const p=makeResident({x:4,z:30,a:0},{a:{x:0,z:0},length:60},Math.PI,()=>true,.5);
  const l=p.life;l.address='market';l.addressIndex=0;l.wait=2;
  for(let i=0;i<600;i++)tickResident(p,.08,.5,i*.08,()=>true,[p],.7);
  assert.equal(l.index,0);assert.equal(p.activity,'Waiting out the shower');assert.equal(p.speed,0);
  tickResident(p,.1,.5,49,()=>true,[p],0);assert.ok(!l.shelter);
  const people=[],save=residentSnapshot([p],p,49);delete save[0].life.job;delete save[0].life.names;
  restoreResidents(save,people,p,()=>true,0);
  assert.equal(people[0].occupation,neighborStories[p.life.key%6].job);
  assert.equal(working({job:3,key:0},.96),true);assert.equal(working({job:3,key:0},.32),false);
});
test('pairs take turns and a moving pedestrian can detour around a blocked path without tunneling',()=>{
  const init=i=>({x:i,z:0,a:0,pace:1.5,walk:0,name:'Local '+i,life:{key:i,job:2,index:0,goal:1,
    stop:2,round:0,pose:'idle',points:[{x:i,z:0},{x:i,z:-2.5}],wait:12}});
  const a=init(0),b=init(2);
  const speakers=new Set();
  for(let i=0;i<48;i++){
    for(const p of [a,b])tickResident(p,.1,.55,i*.1,()=>true,[a,b]);
    if(a.life.met&&a.pose!==b.pose)speakers.add(a.pose);
  }
  assert.deepEqual(speakers,new Set(['watch','talk']));
  const c=init(0);c.life.wait=0;
  const clear=p=>Math.hypot(p.x,p.z+1.25)>.45;
  let span=0;
  for(let i=0;i<40&&c.life.index!==1;i++){
    tickResident(c,.1,.55,i*.1,clear,[c]);
    assert.ok(clear(c));span=Math.max(Math.abs(c.x),span);
  }
  assert.ok(span>.45);assert.equal(c.life.index,1);
});
test('conversation camera reverses, clears a corner, and leaves the simulation actors unmodified',()=>{
  const {s,n,p}=unit(2);n.talk(p);
  const lead={...s.player,lead:s.protagonist};
  const cast=[lead,p],before=structuredClone(cast),world={blocks:[],solids:[{x:-.7,z:-.33,r:.22,h:3}]};
  const clip=createCameraClip(world);
  const stage=()=>{
    const frame={people:cast.slice(),cars:[],items:[{}]};
    stageNeighbor(frame,n.scene,s,world,2,clip,.62);
    assert.ok(Math.hypot(frame.cam.x+.7,frame.cam.z+.33)>.32);
    assert.equal(frame.people.filter(p=>p.speaking).length,1);
    assert.deepEqual(cast,before);
    return frame;
  };
  const a=stage();assert.equal(a.people.find(p=>p.speaking).id,p.id);
  n.choose('work');const b=stage();
  assert.equal(b.people.find(p=>p.speaking).lead,s.protagonist);assert.ok(a.cam.z>b.cam.z);
});
