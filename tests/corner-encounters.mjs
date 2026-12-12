import sites from '../encounter-spots.js';
import {buildStateWorld} from '../state-world.js';
import {createGame} from '../sim.js';
import {corners} from '../corner-script.js';
import {spot,heading,gap,colorAt,station,home,relayGates,cakeGates} from '../corner-games.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createCollisionWorld} from '../physics.js';
import {createCorners} from '../corners.js';
import {cornerProps,cornerMesh,stageCorner} from '../corner-art.js';
import {useCorner,startCorner,tickCorner,cornerGoal,bagFlight} from '../corner-games.js';
import {terrierMotion,posePoint,terrierStride} from '../terrier-motion.js';
import {sportHand} from '../sport-art.js';
import {voicedLine} from '../dialogue-audio.js';
import {actorFloor,walkwayIndex} from '../walk-surfaces.js';
import takes from '../corner-takes.js';
import models from '../studio-corners.js';

const site=sites[0],cache={};
const world=()=>cache.w??=buildStateWorld({box(){},cyl(){},water(){},tri(){},quad(){},material(){}});
const close=(a,b,e=1e-5)=>assert.ok(Math.abs(a-b)<e,a+' ≠ '+b);

test('all encounter sites have dry, clear walking paths and no steep changes across the course',()=>{
  const w=world(),ground=createCollisionWorld(w);
  assert.ok(sites.length>=80);
  assert.equal(new Set(sites.map(s=>s.id)).size,sites.length);
  for(const q of sites){
    const p=spot(q,8.4),height=w.heightAt(p.x,p.z);
    assert.ok(w.places.find(s=>s.id===q.id),q.id);
    close(Math.hypot(q.dx,q.dz),1);
    for(let i=-15;i<=15;i++)for(const r of [0,.95,-.95]){
      const v=spot(q,8.4+.68*i,r);
      assert.ok(!ground.hit(v,.649),q.id);
      assert.notEqual(w.ground(v.x,v.z),'water',q.id);
      assert.notEqual(w.terrain(v.x,v.z),'water',q.id);
      assert.ok(Math.abs(w.heightAt(v.x,v.z)-height)<.311,q.id);
      const lift=w.walkHeightAt(v.x,v.z)-w.heightAt(v.x,v.z);
      assert.ok(lift>=0&&lift<.21,q.id+' '+lift);
    }
  }
});

test('hotel forecourt, plaza and sidewalk support feet and props without counting stripes twice',()=>{
  const w=world(),{walkHeightAt:walk,heightAt:ground}=w;
  const hotel=w.oceanHotel,block=spot(site,13,-.46);
  close(walk(hotel.guest.x,hotel.guest.z),.12);
  close(walk(hotel.curb.x,hotel.curb.z),.10);
  close(walk(block.x,block.z),.16);
  assert.ok(walk(block.x,block.z)>ground(block.x,block.z));
  close(actorFloor(block,ground,walk),walk(block.x,block.z));
  close(actorFloor({...block,seatFloor:2},ground,walk),2);
  close(actorFloor({...block,y:.23,groundY:.21},ground,walk),ground(block.x,block.z));
  close(actorFloor({...block,swimming:true},ground,walk),0);
  const index=walkwayIndex();
  index.add([0,.1,0],[0,.2,4],[4,.3,4],[4,.2,0]);
  index.add([0,.4,0],[0,.4,4],[.2,.4,4],[.2,.4,0]);
  close(index.height(.1,2,0),.1525);
  close(index.height(2,2,0),.2);
  close(index.height(2,2,.9),.9);
  close(index.height(-1,-1,0),0);
});

test('all 56 street cues resolve by exact subtitle, include separate lead readings and match the hashed audio files',()=>{
  const plan=JSON.parse(execFileSync(process.execPath,['scripts/speech/corners.mjs'],{encoding:'utf8'}));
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
  assert.equal(count,56);
});

test('a real walk through each encounter, with mid-action loads and exactly one reward',async t=>{
  const w=world(),prior=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  let state='',g;
  t.after(()=>{
    g?.destroy(true);
    if(prior)Object.defineProperty(globalThis,'localStorage',prior);
    else delete globalThis.localStorage;
  });
  const storage={
    getItem:k=>k==='leonida-drive.world.1'?state:null,
    setItem:(k,v)=>{if(k==='leonida-drive.world.1')state=v}
  };
  Object.defineProperty(globalThis,'localStorage',{value:storage,configurable:true});
  function tick(t){
    while(t>1e-5){const dt=Math.min(.041,t);g.update(dt);t-=dt}
  }
  function act(){g.act('interact')}
  function load(){
    g?.destroy(true);g=createGame(w);g.start('free');tick(.02);
  }
  function walk(p,run=false){
    for(let i=0;i<210;i++){
      if(gap(g.player,p)<.25)return;
      g.update(.069,{moveY:1,viewAngle:heading(g.player,p),sprint:run});
      if(g.status!=='play'||!g.encounters.visible)break;
    }
    assert.fail('Could not walk to '+JSON.stringify(p));
  }
  const current=()=>g.encounters.current;
  for(const c of corners)await t.test(c.title,()=>{
    state=JSON.stringify({v:3,day:.461,cash:100,health:100,...spot(site,.03,-.655),a:heading(site,spot(site,1)),
      encounters:{current:{id:c.id,mode:'offer',site:site.id,seed:5}}});
    load();
    assert.equal(g.actionLabel,c.invite);
    act();
    assert.equal(g.scene.text,c.intro);
    g.encounters.choose('accept');g.act('next');
    assert.equal(g.scene.text,c.help);
    g.act('next');assert.equal(g.status,'play');
    assert.equal(g.canSwitchCharacter,false);
    g.save();
    if(c.id==='pebble'){
      walk(spot(site,12,-.28));tick(1.78);assert.equal(current().step,1);g.save();load();
      walk(home(current()));tick(.8);
    }
    if(c.id==='prints')for(let i=0;i<3;i++){walk(g.encounters.task().target);act();if(!i)load()}
    if(c.id==='drums'){
      act();g.save();for(let i=0;i<6;i++){tick(.889);act();if(i===2)load()}tick(.12);
    }
    if(c.id==='baggage'){
      const i=[0,1,2].find(i=>colorAt(current(),i)===current().seed%3);walk(station(current(),i));act();
    }
    if(c.id==='lights'){
      for(let j=0;j<3;j++){
        const n=(5+j)%3,i=[0,1,2].find(i=>colorAt(current(),i)===n);
        walk(station(current(),i));act();if(j===0){g.save();load()}
      }
    }
    if(c.id==='relay'){
      act();for(const t of relayGates){walk(spot(site,t,-.43),true);if(t===15.8)load()}
    }
    if(c.id==='icing'){
      walk(g.encounters.task().target);act();tick(.19);g.save();load();
      for(const [i,t] of cakeGates.entries())walk(spot(site,t,i%2?.74:-.74));
      walk(home(current()));
    }
    if(c.id==='toss'){
      for(let i=0;i<3;i++){
        let tries=0;
        while(Math.abs(g.encounters.task().meter-g.encounters.task().mark)>.016&&tries++<280)tick(.01);
        act();tick(.34);if(i===1){g.save();load()}
        tick(1.02);
      }
    }

    assert.equal(current().mode,'return');
    assert.equal(current().perfect,true);
    g.save();walk(home(current()));act();
    assert.equal(g.scene?.corner,true);
    assert.equal(g.scene.text,c.perfect);
    const before=JSON.parse(state);
    assert.equal(before.encounters.current,null);
    assert.equal(before.encounters.records[c.id].wins,1);
    g.act('skip');
    assert.equal(g.encounters.records[c.id].wins,1);
    assert.equal(g.cash,100+2*c.pay);
    load();
    assert.equal(g.cash,100+2*c.pay);
    assert.equal(g.encounters.current,null);
  });
});

function session(){
  const player={...spot(site,0,-.4),speed:0,a:heading(site,spot(site,1))};
  const s={status:'play',day:.55,cash:0,weather:{rain:.8,wind:.55},player,protagonist:'Lucia',
    transit:{},airline:{},sports:{}};
  let available=true,open=true,blocked=false;
  const alerts=[],sounds=[];
  const io={clear:()=>!blocked,available:()=>available,line:()=>open,save(){},started(){},greet(){},
    resume(){},sound:k=>sounds.push(k),notify:m=>alerts.push(m)};
  const e=s.encounters=createCorners(s,world(),io,sites);
  function offer(id,mode='offer',data={}){
    e.restore({current:{id,mode,site:site.id,seed:13,...data}});
    return e.current;
  }
  return {e,s,io,offer,player,sounds,alerts,setGate(v){available=v},line(v){open=v},block(v){blocked=v}};
}
test('weather-weighted selection and cooldown resume deterministically and respect occupied blocks',()=>{
  const a=session(),b=session();
  a.e.restore({seed:500,cooldown:0});b.e.restore(a.e.snapshot());
  a.block(true);a.e.tick(.04);assert.equal(a.e.current,null);
  a.block(false);
  for(let i=0;i<12;i++){
    const x=a.e,y=b.e;
    assert.equal(x.find(true),true);assert.equal(y.find(true),true);
    const recent=x.snapshot().history.slice(-2);
    assert.ok(!recent.some(h=>h.id===x.current.id||h.site===x.current.site.id));
    assert.deepEqual(x.snapshot(),y.snapshot());
    x.cancel();y.cancel();
    assert.equal(x.snapshot().cooldown,36);
    y.restore(JSON.parse(JSON.stringify(x.snapshot())));
  }
  a.e.tick(1);assert.equal(a.e.current,null);
  a.setGate(false);assert.equal(a.e.find(true),false);
  a.setGate(true);a.e.restore({seed:1354,cooldown:0});
  Object.assign(a.player,spot(site,-12));
  a.e.tick(.02);assert.equal(a.e.current.tracked,false);
  const near=a.e.current;
  a.setGate(false);a.e.tick(200);assert.equal(near.age,0);
  a.setGate(true);Object.assign(a.player,spot(site,-221));a.e.tick(.1);
  assert.equal(a.e.current,null);
});

test('offers, refusal, skipping, walking away and invalid saves leave no stale action or reward',()=>{
  const {e,s,player,offer,line}=session();
  const d=offer('pebble');
  line(false);assert.equal(e.label,'');assert.equal(e.interact(),false);
  line(true);assert.equal(e.interact(),true);
  assert.equal(e.advance(false),false);
  assert.equal(e.choose('unknown'),false);
  assert.equal(e.choose('decline'),true);assert.equal(e.scene.text,d.spec.decline);
  e.advance();assert.equal(e.current,null);assert.equal(s.cash,0);
  offer('drums');e.interact();e.advance(true);
  assert.equal(e.current,null);assert.equal(s.status,'play');
  offer('relay');e.interact();e.choose('accept');e.advance(true);
  assert.equal(e.live,true);
  Object.assign(player,spot(site,121));e.tick(.06);
  assert.equal(e.current,null);assert.deepEqual(e.records,{});
  assert.equal(offer('no-such-activity'),null);
  assert.equal(offer('prints','live',{marks:[0,1,2]}),null);
  assert.equal(offer('toss','live',{step:88}),null);
  const task=offer('pebble','live',{dog:{x:'1',z:null},step:2,trust:Infinity});
  assert.equal(task.step,1);assert.equal(task.trust,0);
  close(gap(task.dog,spot(site,13.3,-.46)),0);
  const bad=offer('toss','live',{bags:[null,{x:'bad',z:0}],throw:{from:[],to:null}});
  assert.equal(bad.throw,undefined);assert.equal(bad.bags.length,0);
});
test('wrong guesses lose the bonus without preventing completion or changing the order',()=>{
  const {e,s,player,offer}=session();
  const d=offer('lights','live');
  function touch(color){
    const idx=[0,1,2].find(i=>colorAt(d,i)===color);
    Object.assign(player,station(d,idx));
    assert.ok(e.interact());
  }
  touch(0);assert.equal(d.miss,1);assert.deepEqual(d.marks,[]);
  touch(1);touch(2);touch(0);
  assert.equal(d.perfect,false);
  Object.assign(player,home(d));assert.equal(e.interact(),true);
  assert.equal(e.interact(),false);assert.equal(s.cash,d.spec.pay);
  const saved=e.snapshot();assert.equal(saved.current,null);
  e.advance();e.restore(saved);
  assert.equal(e.interact(),false);assert.equal(e.records.lights.stars,0);
  assert.equal(e.records.lights.wins,1);
});
test('the drum tolerates retries, counts a hit only once and plays independent cues',()=>{
  const {e,offer,sounds}=session(),d=offer('drums','live');
  e.interact();e.tick(.89);e.interact();e.interact();
  assert.equal(d.hits,1);assert.equal(d.streak,1);
  e.tick(.65);e.interact();assert.equal(d.streak,0);
  for(let i=0;i<6&&e.current.mode==='live';i++){
    for(let f=0;f<24;f++)e.tick(.037);
    if(e.current.mode==='live')e.interact();
  }
  assert.ok(d.miss>0);assert.ok(sounds.includes('corner-click'));
  assert.ok(sounds.includes('corner-deep')&&sounds.includes('corner-rim'));
  assert.equal(sounds.filter(x=>x==='corner-deep').length,d.hits);
});

test('beanbags follow the wrist, score against the displayed zone and settle on the deck',()=>{
  const {io,player,offer}=session();
  for(const error of [-.098,-.076,0,.042,.096]){
    const d=offer('toss','live');
    const goal=cornerGoal(d,player);
    d.run=Math.acos(1-2*(goal.mark+error))/2.37;
    useCorner(d,player,goal,io);
    const shot=d.throw;
    assert.equal(shot.on,Math.abs(error)<goal.zone);
    const hero={...player,lead:'Lucia'};
    d.run+=.159;
    const item=cornerProps(d,player,hero,.8,()=>0,null).find(p=>p.name==='Beanbag');
    const palm=sportHand(hero,.8);
    close(gap(item,palm),0);close(item.y,palm.y);
    const release=bagFlight(d);assert.ok(gap(item,release)<.055);
    assert.ok(Math.abs(item.y-release.y)<.06);
    d.run=shot.at+.6;
    const high=bagFlight(d);assert.ok(high.y>1.47);
    d.run=shot.at+1.08;
    const end=bagFlight(d);
    close(gap(end,shot.to),0);
    close(end.y,shot.ring?.046:shot.on?.24-.164*shot.offset:.042);
    tickCorner(d,player,.01,io);
    assert.equal(d.points,!shot.on?0:shot.ring?3:1);
    assert.equal(d.bags.length,shot.ring?0:1);
  }
});

test('the two terrier meshes share a rig, diagonal paws stay planted, and no joint breaks through the stride',()=>{
  const meta=models.Pebble.meta;
  assert.deepEqual(models.PebbleLo.meta,meta);
  const joint=meta.pivots;
  assert.equal(joint.length,18);
  for(let step=0;step<100;step++){
    const phase=step/100;
    const pose=terrierMotion(meta,{phase,gait:1,attention:.76},phase*.33);
    for(let i=0;i<4;i++){
      const angle=(phase+(i===1||i===2?.5:0))%1;
      const ankle=posePoint(pose[i+14],joint[i+14]);
      const shinEnd=posePoint(pose[i+9],joint[i+14]);
      assert.ok(Math.hypot(...ankle.map((k,j)=>k-shinEnd[j]))<.012);
      if(angle<.36){
        close(ankle[1],joint[i+14][1]);
        close(ankle[2]-angle*terrierStride,joint[i+14][2]-.18*terrierStride);
      }else assert.ok(ankle[1]>=joint[i+14][1]);
    }
  }
  const {s,player,offer,io}=session();
  const d=offer('pebble','live');
  Object.assign(player,spot(site,12.3,-.46));
  const initial=gap(player,d.dog);
  for(let i=0;i<25;i++)tickCorner(d,player,.04,io);
  assert.ok(gap(player,d.dog)>initial);close(gap(player,d.dog),1.03);
  for(const lead of ['Lucia','Jason']){
    s.protagonist=lead;
    const hero={...player,lead},frame={people:[hero],items:[],time:2,cam:{x:0,y:0,z:0,tx:0,ty:0,tz:0}};
    stageCorner(frame,s,world(),null);
    const kneel=frame.people[0];
    assert.equal(kneel.dogPat,1);
    const hand=sportHand(kneel,frame.time);
    assert.ok(hand.y>.34&&hand.y<.48);
    assert.ok(gap(hand,d.dog)<.5);
    assert.equal(hero.dogPat,undefined);
  }
});
test('all Blender encounter props emit finite indexed triangles in both detail levels',()=>{
  const seen=new Set(),{player,offer}=session();
  for(const spec of corners){
    const d=offer(spec.id,'live');
    startCorner(d);
    for(const item of cornerProps(d,player,{...player,lead:'Lucia'},1.2,world().walkHeightAt,cornerGoal(d,player))){
      if(seen.has(item.name)||item.name==='Ring')continue;
      seen.add(item.name);
      const totals=[];
      for(const low of [true,false]){
        let faces=0;
        cornerMesh(item,(a,b,c,color,material)=>{
          assert.ok([...a,...b,...c].every(Number.isFinite),item.name);
          assert.match(color,/^#[0-9a-f]{6}$/i);
          assert.ok([0,1,4].includes(material));faces++;
        },low);
        assert.ok(faces>10,item.name);
        totals.push(faces);
      }
      if(item.name==='Pebble')assert.ok(totals[0]<totals[1]*.35);
    }
  }
  assert.deepEqual([...seen].sort(),Object.keys(models).filter(n=>n!=='PebbleLo').sort());
});
test('the tray follows both hands and rests on the finished table once delivered',()=>{
  const {player,offer}=session(),d=offer('icing','live');
  const hero={...player,lead:'Jason'};
  d.holding=true;
  const items=cornerProps(d,player,hero,3,()=>0);
  const cake=items.find(p=>p.name==='Cake');
  const hands=[sportHand(hero,3,1),sportHand(hero,3,-1)];
  for(const axis of ['x','y','z']){
    close(cake[axis]-(axis==='y'?.023:0),(hands[0][axis]+hands[1][axis])/2);
  }
  d.holding=false;d.mode='return';
  const end=cornerProps(d,player,null,3,world().walkHeightAt);
  const display=end.find(p=>p.name==='GardenTable'),plate=end.find(p=>p.name==='Cake');
  close(gap(plate,display),0);close(plate.y,.784);close(display.floor,plate.floor);
});
