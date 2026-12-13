import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import watch from '../studio-watch.js';
import {buildStateWorld} from '../state-world.js';
import {createCollisionWorld} from '../physics.js';
import {actorGeometry,actorMovement,articulatePoint} from '../actor-model.js';
import {loadShoreTeam,team} from '../shore-team.js';
import {createBeachLife,joggingRoute,duty} from '../beach-life.js';
import {coachExchange,coachStage} from '../shore-talk.js';
import {clubLines} from '../shore-lines.js';
import tracks from '../shore-takes.js';

const w=buildStateWorld({box(){},cyl(){},tri(){},quad(){}});
const stations=w.watch.stations;
const {hit}=createCollisionWorld(w);
const gap=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
assert(await loadShoreTeam());
function scene(s=stations[0]){
  const state={player:{...s.counter},protagonist:'Lucia',time:0,day:.49,weather:{rain:0}};
  const club={current:null},life=createBeachLife(w,state,club,hit);
  const tick=(n=1,dt=1/30)=>{
    for(let i=0;i<n;i++){state.time+=dt;life.step(dt)}
    return life.actors();
  };
  return {state,club,life,tick};
}

test('coaches stand on clear decking and turn when approached, even out of season',()=>{
  for(const s of stations){
    const {state,life,tick}=scene(s);
    const list=tick(18);
    const p=list.find(p=>p.role==='coach');
    assert.equal(p,life.coach(s));
    assert(Math.abs(w.walkHeightAt(p.x,p.z)-s.y)<.0001);
    assert(!hit(p,.316));
    assert(p.acting.arms.some(hand=>hand?.power>.9));
    assert(!life.occupied(state.player));
    assert(life.occupied(p));
    Object.assign(state.player,{x:p.x,z:p.z});
    assert(!life.occupied({x:p.x+.16,z:p.z}));
    Object.assign(state.player,s.counter);
    assert(list.some(p=>p.role==='swimmer'));
    assert(list.some(p=>p.recliner));
    assert(new Set(list.map(p=>p.id)).size===list.length);
    state.day=.09;state.weather.rain=.92;
    life.reset();
    assert.deepEqual(tick().map(p=>p.role),['coach']);
    state.player.x=3100;
    assert.equal(tick().length,0);
  }
});

test('all six joggers can run both bends and clear beach furniture on either side of the path',()=>{
  const {length:beachLap,spot}=joggingRoute(w.strand);
  assert(beachLap>1650&&beachLap<1655);
  let last=spot(-.1),heading;
  for(let i=0;i<=beachLap*10;i++){
    const q=spot(i*.1);
    const d=gap(q,last);
    assert(d>.099&&d<.101,d);
    const a=Math.atan2(q.x-last.x,last.z-q.z);
    if(heading!==undefined)assert(Math.abs(Math.atan2(Math.sin(a-heading),Math.cos(a-heading)))<.086);
    heading=a;
    const dx=(last.z-q.z)/d,dz=(q.x-last.x)/d;
    for(const side of [-1.06,0,1.06]){
      const p={x:q.x+side*dx,z:q.z+side*dz};
      assert(!hit(p,.39));
      assert(w.ground(p.x,p.z)!=='water');
    }
    last=q;
  }
  for(const side of [-.73,0,.73]){
    const {state,life,tick}=scene();
    const path=spot(77);
    Object.assign(state.player,{x:path.x+side,z:path.z});
    let min=Infinity,max=0;
    for(let i=0;i<240;i++){
      const runner=tick().find(p=>p.id==='beach-jog-0');
      assert(runner);
      min=Math.min(min,gap(runner,state.player));
      max=Math.max(max,Math.abs(runner.side));
    }
    assert(min>.85&&max>.91);
    life.reset();
  }
});

test('training swimmers return to the sand, rest and go out again, yielding the lane for a race',()=>{
  for(const s of stations){
    const {club,tick}=scene(s);
    let last,wet=false,rests=0,swims=0;
    for(let i=0;i<2800;i++){
      const p=tick(1,.09).find(p=>p.role==='swimmer');
      assert(p);
      if(last)assert(gap(p,last)<.78);
      assert(!hit(p,.29));
      const offshore=p.swim?.afloat>.7;
      if(offshore&&!wet)swims++;
      if(wet&&!offshore)rests++;
      wet=offshore;
      last={...p};
      if(rests>=2)break;
    }
    assert(rests>=2&&swims>=2);
    club.current={station:s};
    assert(!tick().some(p=>p.role==='swimmer'));
    club.current=null;
    assert(tick().some(p=>p.role==='swimmer'));
  }
});

// Distances measured against the sag of each cross-section in BeachSling.
const rows=[[-.887,1.027,.006],[-.62,.513,.049],[-.457,.343,.061],[-.331,.301,.056],
  [.014,.299,.052],[.352,.372,.03],[.683,.304,.019],[.921,.249,.012]];
function sling(x,y,u){
  if(Math.abs(x)>.339)return Infinity;
  for(let i=1;i<rows.length;i++){
    const [a,b,c]=rows[i-1],[j,k,l]=rows[i];
    if(u<a||u>j)continue;
    const f=Math.cos(Math.PI*x/.679),lo=b-c*f,hi=k-l*f;
    return (y-lo-(u-a)/(j-a)*(hi-lo))*(j-a)/Math.hypot(j-a,hi-lo);
  }
  return Infinity;
}
test('the full seated cast fits the sling, pillow, footrest and moving head pose',()=>{
  const {state,tick}=scene(),seats=new Set();
  const [cz,cy,r,half]=watch.BeachSling.meta.roll;
  assert.ok(r>=.03&&half>=.23);
  for(const s of stations){
    Object.assign(state.player,s.counter);
    for(const p of tick().filter(p=>p.recliner)){
      if(seats.has(p.shoreKit))continue;
      seats.add(p.shoreKit);
      const mesh=actorGeometry(p);
      for(const turn of [0,-1,1]){
        let cloth=Infinity,head=Infinity,feet=Infinity,body=Infinity;
        const rest={...p,recliner:{...p.recliner,turn,look:Math.abs(turn)}};
        const m=actorMovement(rest,2.491+turn,mesh);
        for(const v of mesh.vertices){
          const [x,y,z]=articulatePoint(v,m);
          const distance=sling(x,y,-z);
          cloth=Math.min(cloth,distance);
          if(v[3]===34||v[3]===35)feet=Math.min(feet,distance);
          const axis=Math.max(-half,Math.min(half,x));
          const pad=Math.hypot(cz-z,y-cy,x-axis)-r;
          body=Math.min(body,pad);
          if(v[3]===32)head=Math.min(head,pad);
        }
        assert(cloth>=-.001&&cloth<.006,p.shoreKit+' cloth '+cloth);
        assert(feet>=-.001&&feet<.012,p.shoreKit+' feet '+feet);
        assert(body>=0,p.shoreKit+' pillow clearance '+body);
        assert(head>=0&&head<.053,p.shoreKit+' head '+head);
      }
    }
  }
  assert.equal(seats.size,6);
});

test('all 48 spoken lines have clips, captions, facial cues and a camera on the correct side of the deck',()=>{
  assert.equal(Object.keys(team).length,15);
  const seen=new Set();
  for(const {clip,takes} of Object.values(tracks)){
    const file=readFileSync(new URL('../audio/'+clip+'.mp3',import.meta.url));
    assert(clip.endsWith(createHash('sha256').update(file).digest('hex').slice(0,10)));
    let time=0;
    for(const [start,len] of Object.values(takes)){
      assert(start>=time&&len>.7&&len<9);
      time=start+len;
    }
  }
  for(const s of stations)for(const protagonist of ['Lucia','Jason']){
    const guard=duty(s),saved=structuredClone(guard);
    let swims=0;
    const club={stats:()=>({swims}),member:false};
    const game={swimClub:club,day:.44,protagonist,outfit:()=> 'tide'};
    const stage=coachStage(s,guard,game);
    const ask=topic=>coachExchange(game,s,guard.shoreKit,topic);
    const scenario=[ask(),ask('course'),ask('pace'),ask('memory'),ask('kit')];
    swims++;scenario.push(ask());
    club.member=true;scenario.push(ask(),ask('kit'));
    game.day=.32;club.member=false;swims=0;scenario.push(ask());
    game.day=.82+.01;scenario.push(ask());
    game.weather={rain:.63};scenario.push(ask());
    for(const list of scenario)for(const line of list){
      assert(line.take?.[1]&&typeof line.text==='string');
      seen.add(line.text);
      const frame={people:[guard,{lead:protagonist},{id:'spectator'}]};
      stage.dress(frame,line,.58,line.take[1],{open:.36,round:.47,stress:.21},74.51);
      assert.equal(frame.people.length,3);
      const actor=frame.people.find(a=>a.speaking);
      assert(actor.acting&&actor.eyeContact.distance>1.38&&actor.lips===.36);
      assert.equal(!!actor.lead,line.visitor);
      assert(!hit(actor,.3));
      for(const narrow of [false,true]){
        const c=stage.camera(line.visitor,narrow);
        assert(gap({x:c.tx,z:c.tz},actor)<.37);
        assert(gap(c,actor)>1.75&&gap(c,actor)<3.25);
      }
    }
    assert.deepEqual(guard,saved);
  }
  const lines=Object.values(clubLines).flatMap(p=>Object.values(p.lines));
  assert.equal(lines.length,48);assert.deepEqual(seen,new Set(lines));
});
