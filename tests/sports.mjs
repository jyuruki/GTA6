import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createGame} from '../sim.js';
import {buildStateWorld} from '../state-world.js';
import {progressSaveKey} from '../save-slots.js';
import {createBowling} from '../bowling.js';
import {scoreSheet,throwBall,freshPins} from '../bowling-physics.js';
import {createBasketball} from '../basketball.js';
import {hoop,ballStep,jumpShot,pointsAt,releaseWindow} from '../court-physics.js';
import {sportHand,visitSportItems} from '../sport-art.js';

const site={x:1,z:-3,a:.803,baseY:.39};
const io={athlete:i=>({lead:i%2?'Jason':'Lucia'}),sound(){},finish(){}};
const repeat=(n,value)=>Array(n).fill(value);
const run=(g,n,input={},dt=.01)=>{for(let i=0;i<n;i++)g.update(dt,input)};

test('bowling marks, pending bonuses, gutter spares and the special tenth frame',()=>{
  assert.equal(scoreSheet(repeat(12,10)).total,300);
  assert.equal(scoreSheet(repeat(21,5)).total,150);
  assert.equal(scoreSheet(repeat(20,0)).total,0);
  const mixed=[10,7,3,9,0,10,0,8,8,2,0,6,10,10,10,8,1];
  assert.deepEqual(scoreSheet(mixed).frames.map(f=>f.total),[20,39,48,66,74,84,90,120,148,167]);
  assert.equal(scoreSheet([10,8]).frames[0].total,null);
  assert.equal(scoreSheet([10,8,1]).total,28);
  assert.equal(scoreSheet([0,10]).frames[0].symbols.at(-1),'/');
  const nine=repeat(9,10);
  assert.equal(scoreSheet([...nine,10,8]).standing,2);
  assert.equal(scoreSheet([...nine,10,10]).standing,10);
  assert.equal(scoreSheet([...nine,7,3]).delivery,3);
  for(const [last,marks] of [[[10,0,10],'X–/'],[[10,10,10],'XXX'],[[0,10,10],'–/X'],[[10,7,3],'X7/']]){
    const frame=scoreSheet([...nine,...last]).frames.at(-1);
    assert.equal(frame.symbols.join(''),marks);assert(frame.done);
  }
  for(const r of [[0,-1],[7,4],[.5],[11],['7'],[...nine,10,9,2],[...nine,0,0,8],repeat(13,10)])
    assert.throws(()=>scoreSheet(r),RangeError);
});

test('lane simulation resolves pocket hits, gutters, curve and pin-on-pin contact at a fixed step',()=>{
  function roll(opts,dt){
    const sounds=[],pins=freshPins(),r=throwBall(pins,opts,s=>sounds.push(s));
    for(let i=0;i<8/dt&&r.result===null;i++)r.update(dt);
    assert.notEqual(r.result,null);
    assert.equal(pins.filter(p=>p.down).length,r.result);
    assert(pins.every(p=>[p.x,p.z,p.angle,p.tilt,p.vx,p.vz].every(Number.isFinite)));
    return {pins,sounds,total:r.result};
  }
  const exact={start:.058,power:.84};
  const strike=roll(exact,1/25);
  assert.deepEqual(strike,roll(exact,1/120));assert.equal(strike.total,10);
  assert(strike.sounds.includes('pins'));
  const miss=roll({aim:.052},.05);
  assert.equal(miss.total,0);assert.deepEqual(miss.sounds,['gutter']);
  const straight=roll({power:.80},1/60);
  assert.equal(straight.total,6);
  assert.notDeepEqual(roll({hook:.66},1/60).pins,straight.pins);
});

test('a bowler keeps the same standing pins and score on reload, even if another ball was rolling',()=>{
  const g=createBowling(site,'solo',io);
  g.press('primary');run(g,94,{},.008);g.release('primary');
  for(let i=0;i<92&&g.phase!=='aim';i++)g.update(.1);
  assert.equal(g.phase,'aim');
  const cp=g.snapshot();
  assert.equal(cp.rolls[0].length,1);
  assert.equal(cp.pins.length,10-cp.rolls[0][0]);
  assert(cp.pins.length>0);
  g.press('primary');g.release('primary');run(g,14,{},.1);
  assert.equal(g.phase,'roll');
  assert.deepEqual(g.snapshot(),cp);
  assert.deepEqual(createBowling(site,'solo',{...io,checkpoint:cp}).snapshot(),cp);
  for(const invalid of [{...cp,rolls:[[11]]},{...cp,pins:cp.pins.map(p=>({...p,x:Infinity}))},{...cp,index:7},null]){
    const repaired=createBowling(site,'solo',{...io,checkpoint:invalid});
    assert.deepEqual(repaired.snapshot().rolls,[[]]);
  }
});

test('solo and competitive games rotate only at the end of each frame and report a single result',()=>{
  for(const mode of ['solo','versus']){
    const outcomes=[];
    const g=createBowling(site,mode,{...io,finish:o=>outcomes.push(o)});
    for(let n=0;n<9300&&g.phase!=='final';n++){
      const h=g.hud();
      if(h.phase==='aim'&&h.canAim){g.press('right');g.press('primary')}
      if(h.active&&h.power>.81)g.release('primary');
      g.update(.05);
    }
    assert.equal(g.phase,'final');
    assert.equal(outcomes.length,1);
    assert.deepEqual(outcomes[0],g.result);
    const {players}=g.hud();
    assert.equal(players.length,mode==='solo'?1:2);
    for(const p of players){
      assert(p.score.complete);
      assert.equal(p.score.total,scoreSheet(p.rolls).total);
      assert(p.score.total>0);
    }
    assert.equal(g.result.score,players[0].score.total);
    assert.equal(g.result.opponent,players[1]?.score.total);
    g.press('primary');run(g,40,{},.19);assert.equal(outcomes.length,1);
  }
});

test('half-court shots have a gravity arc, a hoop crossing, a net, a backboard, and floor restitution',()=>{
  assert.equal(pointsAt({x:0,z:hoop.z-6.75}),2);
  assert.equal(pointsAt({x:0,z:hoop.z-6.76}),3);
  assert.equal(pointsAt({x:6.65,z:hoop.z}),3);
  const width=([a,b])=>b-a;
  assert(width(releaseWindow(2,0,1))>width(releaseWindow(7,1,.2)));
  for(const d of [1,2.4,5.7,8,11,13]){
    const b=jumpShot({x:0,y:2.24,z:hoop.z-d},{x:0,z:0},.72+.071*d,0,d>6.75?3:2);
    const sounds=[];
    for(let i=0;i<300;i++)ballStep(b,1/120,k=>sounds.push(k));
    assert(b.scored,d+'m');assert.equal(sounds.filter(k=>k==='net').length,1);
    assert(sounds.includes('bounce'));
  }
  const bank=jumpShot({x:.53,y:3.28,z:13.8},{x:.53,z:1.2},.19,1,2);
  ballStep(bank,1/60,()=>{});assert(bank.bank&&bank.vz<0);
});

test('pickup supports passes, changes of possession, the shot clock, steals and a mandatory clear',()=>{
  const g=createBasketball(site,'doubles',io);
  g.press('pass');assert.equal(g.ball.kind,'pass');run(g,78);
  assert.equal(g.carrier,2);
  g.press('move');assert.equal(g.ball.receiver,0);run(g,80);
  assert.equal(g.carrier,0);
  const duel=createBasketball(site,'duel',io);
  run(duel,1401);
  assert.equal(duel.phase,'check');assert.match(duel.hud().hint,/Shot clock/);
  run(duel,148);assert.equal(duel.carrier,1);
  const [me,rival]=duel.players;
  rival.z=8;me.z=8.88;me.x=rival.x;rival.dribble=.5;rival.burst=0;
  duel.press('move');assert.equal(duel.carrier,0);
  assert.equal(duel.snapshot().records.steals,1);
  assert(duel.clearRequired);
  duel.press('primary');assert(!duel.hud().active);
  run(duel,110,{moveX:1,moveY:-1,sprint:true});
  assert(!duel.clearRequired);
  duel.press('primary');assert(duel.hud().active);
});

test('home and away finish pickup games by two, with points and records restored at check ball',()=>{
  for(const mode of ['duel','doubles'])for(const active of [false,true]){
    const finishes=[];
    const g=createBasketball(site,mode,{...io,finish:r=>finishes.push(r)});
    for(let n=0;n<10000&&g.phase!=='final';n++){
      const h=g.hud();
      if(active&&g.carrier===0&&!g.clearRequired){
        if(!h.active)g.press('primary');
        else if(h.power>=(h.band[0]+h.band[1])/2)g.release('primary');
      }
      g.update(.05,{moveY:g.clearRequired?-1:0});
      if(n%161===0){
        const v=g.view(.5);
        for(const p of [...v.actors,...v.items])assert([p.x,p.y,p.z].every(Number.isFinite));
      }
    }
    assert.equal(g.phase,'final');assert.equal(finishes.length,1);
    const {score,opponent,twos,threes}=g.result;
    assert(Math.max(score,opponent)>=11&&Math.abs(score-opponent)>=2);
    assert.equal(score,2*twos+3*threes);
    assert.equal(score>opponent,active);
  }
  const cp={scores:[10,9],records:{attempts:5,rebounds:3},team:1};
  const saved=createBasketball(site,'doubles',{...io,checkpoint:cp});
  assert.deepEqual(saved.hud().score,[10,9]);assert.equal(saved.carrier,1);
  assert.equal(saved.snapshot().records.rebounds,3);
  assert.deepEqual(createBasketball(site,'duel',{...io,checkpoint:{scores:[18,3]}}).hud().score,[0,0]);
});

test('the shooting hand switches with an animated crossover, with finite, lower-cost pin geometry in fallback mode',()=>{
  for(const side of [-1,1]){
    const actor={...io.athlete(0),pose:'layup',hand:side,actionT:.61,a:0,x:0,y:.15,z:0};
    assert(sportHand(actor,0,side).y>sportHand(actor,0,-side).y+.14);
  }
  const items=createBowling(site,'solo',io).view(1.5).items;
  assert.equal(items.filter(p=>p.name==='Pin').length,10);
  const cost=compact=>{
    let n=0;
    visitSportItems(items,(a,b,c,col)=>{assert([...a,...b,...c].every(Number.isFinite));assert.match(col,/^#[0-9a-f]{6}$/i);n++},compact);
    return n;
  };
  assert(cost(true)<cost(false)*.6);
});

test('walk-up games save, suspend, resume, leave, replay and award a result only once',t=>{
  const w=buildStateWorld({tri(){},box(){},cyl(){},water(){},material(){}});
  const prev=globalThis.localStorage,saved=new Map();
  globalThis.localStorage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)};
  t.after(()=>globalThis.localStorage=prev);
  for(const [kind,mode] of [['basketball','duel'],['bowling','solo']]){
    const venues=w.recreationSites.filter(p=>p.kind===kind);
    assert.equal(venues.length,3);
    saved.clear();
    saved.set(progressSaveKey,JSON.stringify({v:3,...venues[0].point,a:0,day:.48,health:95,cash:65}));
    const events=[];
    let g=createGame(w,{event:e=>events.push(e)});
    try{
      g.start('free');g.act('interact');assert(events.includes('open-sport'));
      assert(!g.sports.start(mode==='duel'?'versus':'duel'));assert(g.sports.start(mode));
      assert(!g.canSwitchCharacter);
      g.sports.press('primary');run(g,6,{},.1);g.sports.release('primary');
      run(g,60,{},.1);
      g.act('pause');const before=g.sports.current.hud();
      g.update(.1);assert.deepEqual(g.sports.current.hud(),before);
      g.destroy();
      g=createGame(w);g.start('free');
      assert(g.sports.active);assert.equal(g.sports.current.mode,mode);
      assert.deepEqual(g.sports.current.hud().score,before.score);
      if(kind==='bowling')assert.deepEqual(g.sports.current.hud().players[0].rolls,before.players[0].rolls);
      for(let turn=0;turn<22&&g.sports.current.phase==='aim';turn++){
        g.sports.press('primary');g.sports.release('primary');run(g.sports.current,75,{},.1);
      }
      if(kind==='basketball')run(g.sports.current,4600,{},.1);
      const key=kind==='bowling'?'bowlingGames':'games';
      assert.equal(g.sports.record[key],1);
      assert.equal(JSON.parse(saved.get(progressSaveKey)).sports.match,null);
      assert(g.sports.replay());assert.equal(g.sports.record[key],1);
      g.sports.leave();assert(!g.sports.active);
      assert.equal(g.cash,65);
    }finally{g.destroy(true)}
  }
});
