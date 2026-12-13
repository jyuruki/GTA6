import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {schedule} from '../airline.js';
import {airportCampus} from '../airport-campus.js';
import {geometry} from '../interior.js';
import {airLines} from '../flight-lines.js';
import recordings from '../flight-takes.js';
import {speechKey} from '../neighborhood-script.js';
import {createFlightCalls} from '../flight-announcements.js';
import {createFlightAudio} from '../flight-audio.js';

const rooms=new Map(airportCampus().sections.map(({id,build})=>[id,build(geometry(false,true),()=>({}))]));
function visitor(section='entry',step='new',bag='none'){
  const pass={step,bag},state={time:0,day:.49,status:'play',interior:{id:'airport',section,x:0,z:0}};
  const calls=createFlightCalls(state,()=>pass,schedule);
  function ask(action,zone){
    const scene=rooms.get(state.interior.section),n=scene.nodes.find(n=>n.action===action&&(!zone||n.zone===zone));
    assert(n,action);
    Object.assign(state.interior,{x:n.x,z:n.z});
    calls.address(n,scene);
    return calls.current(null);
  }
  return {state,calls,pass,ask};
}

test('every Coast Air caption indexes a unique recording in the shipped bank',()=>{
  assert.equal(Object.keys(recordings).length,9);
  let count=0;
  for(const [role,lines] of Object.entries(airLines)){
    const bank=recordings['coast-air-'+role];
    const mp3=readFileSync(new URL('../audio/'+bank.clip+'.mp3',import.meta.url));
    const hash=createHash('sha256').update(mp3).digest('hex').slice(0,10);
    assert.equal(bank.clip,'coast-air-'+role+'-'+hash);
    let end=0;
    assert.equal(Object.keys(bank.takes).length,Object.keys(lines).length);
    for(const text of Object.values(lines)){
      const [start,length]=bank.takes[speechKey(text)];
      assert(start>=end&&length>2&&length<8);
      end=start+length;count++;
    }
  }
  assert.equal(count,42);
});

test('both flights pass the sights in route order with time between announcements',()=>{
  const {calls}=visitor();
  for(const returning of [false,true]){
    const journey={returning,elapsed:0},timeline=[];
    for(let i=0;i<2000;i++){
      journey.elapsed=i/10;
      const call=calls.current(journey);
      if(!call)continue;
      const {cue,age}=call;
      assert.equal(age,journey.elapsed-cue.at);
      assert.equal(cue.speaker,null);
      if(timeline.at(-1)===cue)continue;
      if(timeline.length)assert(timeline.at(-1).end+2<cue.at);
      timeline.push(cue);
    }
    assert.deepEqual(timeline.map(c=>c.key),returning?
      ['home','inland','key','water','mainland','city','seat','arrival']:
      ['welcome','climbing','marsh','water','islands','down','seat','island']);
    assert(timeline.at(-1).end<199);
    const restored=visitor().calls.current({returning,elapsed:timeline[2].at+1.6});
    assert.equal(restored.cue,timeline[2]);assert(Math.abs(restored.age-1.6)<1e-7);
  }
});

test('airport PA waits for arrival, follows walking direction and calls an upcoming departure only once',()=>{
  const {state,calls}=visitor();
  function walk(section,expected){
    state.interior.section=section;state.time+=25;
    assert.equal(calls.current(null),null);
    state.time+=1.4;
    assert.equal(calls.current(null)?.cue.key,expected);
  }
  walk('entry','entry');
  state.time+=6.7;assert.equal(calls.current(null),null);
  walk('checkpoint','checkpoint');walk('concourse-a','schedule');
  walk('transfer','tunnel');
  state.day=59/1440;walk('concourse-b','schedule');
  state.time+=20;state.day=65/1440;assert.equal(calls.current(null).cue.key,'boarding');
  state.time+=20;assert.equal(calls.current(null),null);
  walk('transfer','transfer');walk('concourse-b','boarding');walk('boarding','bridge');
  const returning=visitor('entry','boarded');
  returning.calls.current(null);returning.state.time=1.5;
  assert.equal(returning.calls.current(null).cue.key,'claim');
});

test('desk replies follow the actual pass, bag, scanner and nearby staff',()=>{
  for(const [section,action,byStep] of [
    ['entry','checkin',{new:'checkin',boarded:'checkin',ticket:'again'}],
    ['entry','bag',{new:'before',ticket:'dropped',baggage:'allset'}],
    ['checkpoint','screen',{new:'desk',ticket:'screen',baggage:'screen',screened:'cleared'}],
    ['concourse-b','gate-B8',{new:'noTicket',ticket:'screenFirst',baggage:'screenFirst',screened:'gate','at-gate':'bridge'}],
    ['concourse-b','gate-B7',{ticket:'wrong',new:'noTicket'}],
    ['concourse-a','gate-A1',{screened:'wrong',new:'noTicket'}],
    ['boarding','board',{'at-gate':'seat'}]
  ]){
    for(const [step,key] of Object.entries(byStep)){
      const {ask,pass,state,calls}=visitor(section,step);
      const {cue}=ask('airport-'+action);
      assert.equal(cue.key,key);
      assert(cue.speaker.startsWith('airport/'+section+'/room-gateAgent-'));
      pass.step='boarded';state.status='pause';
      assert.equal(calls.current(null).cue,cue);
      state.status='play';state.interior.x-=18;assert.equal(calls.current(null),null);
    }
  }
  for(const [bag,key] of Object.entries({none:'ask',search:'waiting',found:'found',returned:'reunited'})){
    assert.equal(visitor('entry','new',bag).ask('airport-lost').cue.key,key);
  }
  assert.equal(visitor().ask('airport-checkin','Self check-in'),null);
  assert.equal(visitor('concourse-b').ask('airport-gate-B6'),null);
  const {calls,state,ask}=visitor();calls.current(null);state.time=2;
  assert.equal(calls.current(null).cue.role,'station');
  assert.equal(ask('airport-checkin').cue.role,'ticket');
  state.interior=null;assert.equal(calls.current(null),null);
});

function rack(t){
  const doc=globalThis.document;globalThis.document={hidden:false};
  t.after(()=>{if(doc===undefined)delete globalThis.document;else globalThis.document=doc});
  const param=()=>({value:0,setTargetAtTime(v){this.value=v}});
  const starts=[],stops=[],tones=[],noises=[];
  const node=()=>({gain:param(),pan:param(),frequency:param(),Q:param(),playbackRate:param(),
    connect(){},disconnect(){},start(...a){starts.push(a)},stop(){stops.push(this)}});
  const ac={state:'running',currentTime:0,createBufferSource:node,createGain:node,
    createOscillator:node,createBiquadFilter:node,createStereoPanner:node};
  let done;
  const pending=new Promise(ok=>{done=ok});
  const pcm=Float32Array.from({length:240000},(_,i)=>.2*Math.sin(i/19));
  const audio=createFlightAudio(ac,{},{},{get:()=>pending},(...a)=>tones.push(a),(...a)=>noises.push(a),{});
  const play=()=>{done({getChannelData:()=>pcm,sampleRate:24000});return pending};
  return {audio,ac,starts,stops,tones,noises,play};
}
test('late decoding cannot revive an interrupted clerk, and an opening word survives a slow frame',async t=>{
  const {audio,ac,starts,stops,play}=rack(t),v=visitor(),call=v.ask('airport-checkin');
  audio.update(call);audio.release();await play();
  assert.equal(starts.length,0);assert.equal(audio.mouth(),null);
  audio.update({...call,age:.29});audio.update({...call,age:.31});
  await play();
  assert.deepEqual(starts,[[0,...call.cue.take]]);
  ac.currentTime=.42;
  assert.equal(audio.mouth().id,call.cue.speaker);assert(audio.mouth().open>.25);
  audio.update({...call,age:.75,distance:6.8});
  audio.update(null);
  assert.equal(starts.length,1);assert.equal(stops.length,1);assert.equal(audio.mouth(),null);
  audio.update({...call,age:1.8});await play();
  assert.equal(starts[1][1],call.cue.take[0]+1.8);
  assert.equal(starts[1][2],call.cue.take[1]-1.8);
  audio.release();
  audio.update({...call,age:call.cue.take[1]-.05});await play();
  assert.equal(starts.length,2);audio.release();
});
test('intercom playback uses no actor and a skipped flight disconnects both motors and the slipstream',async t=>{
  const {audio,starts,stops,tones,noises,play}=rack(t);
  const {calls}=visitor(),unit={phase:'Takeoff',gear:1,speed:42},j={returning:false,elapsed:1.2,unit};
  audio.update(calls.current(j),j,true);
  audio.update(calls.current(j),j,false);await play();
  assert.equal(starts.length,6);
  assert.equal(tones.length,2);assert.equal(audio.mouth(),null);
  assert.equal(starts[5][0],calls.current(j).cue.lead);
  unit.phase='Cruise';unit.gear=0;
  audio.update(null,j,true);
  assert.equal(stops.length,1);
  unit.phase='Landing';unit.gear=1;
  audio.update(null,j);audio.update(null,j);
  assert.equal(noises.length,4);
  audio.update(null,null);assert.equal(stops.length,6);assert.equal(new Set(stops).size,6);
  audio.release();assert.equal(stops.length,6);
});
