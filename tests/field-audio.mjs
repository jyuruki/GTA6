import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fieldTakes,createFieldMonitor} from '../field-audio.js';
import {supperStories} from '../supper-stories.js';

test('field takes match both branches of Room Tone and fit in a single 18 second bank',()=>{
  const {steps}=supperStories.find(s=>s.key==='roomtone');
  const expected=steps.flatMap(st=>[st,st.when?.step]).filter(Boolean);
  assert.equal(expected.length,Object.keys(fieldTakes).length);
  let end=0;
  for(const st of expected){
    const [start,seconds]=fieldTakes[st.sample];
    assert.equal(seconds,st.seconds);
    assert.ok(start>=end);end=start+seconds;
  }
  assert.ok(end<=18);
  const bytes=readFileSync(new URL('../audio/supper-live.mp3',import.meta.url));
  assert.ok(bytes.length>=18*16000&&bytes.length<19*16000);
});
function equipment(){
  const starts=[],calls=[],pending=[],bus={},buffer={};
  const ac={currentTime:2,createBufferSource:()=>({
    connect(target){assert.equal(bus,target)},
    start(...args){assert.equal(this.buffer,buffer);starts.push(args)},
    stop(){calls.push('stop');this.onended()},
    disconnect(){calls.push('disconnect')}
  })};
  const monitor=createFieldMonitor(ac,bus,{get(key){
    calls.push(key);return new Promise((resolve,reject)=>pending.push({resolve,reject}));
  }});
  return {monitor,starts,calls,ac,async ready(ok=true){
    const request=pending.shift();
    if(ok)request.resolve(buffer);else request.reject(Error('offline'));
    await Promise.resolve();await Promise.resolve();
  }};
}
test('late audio starts in sync, without new requests each frame, and resumes after pause',async()=>{
  const {monitor,starts,calls,ac,ready}=equipment();
  const sample=elapsed=>({name:'Junior orchestra',elapsed});
  monitor.update(null);
  monitor.update({name:'Harbor bell',elapsed:0});
  assert.deepEqual(calls,[]);
  monitor.update(sample(.1));monitor.update(sample(.4));
  assert.deepEqual(calls,['supper-live']);
  await ready();
  assert.deepEqual(starts,[[2,9,4.6]]);
  ac.currentTime+=2;
  monitor.update(sample(2.4));monitor.update(null);
  assert.deepEqual(calls,['supper-live','stop','disconnect']);
  ac.currentTime+=10;
  monitor.update(sample(2.5));
  await ready();
  assert.deepEqual(starts.at(-1),[14,11.1,2.5]);
  monitor.stop();monitor.stop();
  assert.equal(calls.length,6);
});
test('an interrupted take cannot play over a new recording, and network failure is silent',async()=>{
  const {monitor,starts,calls,ready}=equipment();
  monitor.update({name:'Little Cuba',elapsed:1});
  monitor.update(null);
  monitor.update({name:'Ticket punch',elapsed:0});
  await ready();
  assert.deepEqual(starts,[]);
  await ready();
  assert.deepEqual(starts,[[2,0,3]]);
  monitor.update({name:'Dock chorus',elapsed:0});await ready(false);
  monitor.update({name:'Dock chorus',elapsed:.12});
  assert.deepEqual(calls,['supper-live','supper-live','stop','disconnect','supper-live']);
  assert.equal(starts.length,1);
});
