import test from 'node:test';
import assert from 'node:assert/strict';
import {buildStateWorld} from '../state-world.js';
import {createGame} from '../sim.js';
import {strideSnapshot,stepLength,trackStride} from '../locomotion.js';
import {stepSamples,stepCues,stepFoley,treadAt} from '../step-sound.js';

test('shoe contacts land on the animated heel at every pace and update rate',()=>{
  for(const rate of [15,30,60,120])for(const speed of [1.52,2.85,4.3,8]){
    const p={x:0,z:0,a:.54};
    const dt=1/rate,step=stepLength(speed);
    const events=[];
    function foot(side,x,z,v){
      const pose=strideSnapshot(p),f=pose.feet[side];
      assert(f.contact&&f.lift===0&&f.cycle<speed*dt/(step*2)+1e-8);
      assert.equal(v,speed);
      assert.equal(side,events.length%2);
      const u=(x-p.x)*Math.cos(p.a)+(z-p.z)*Math.sin(p.a);
      assert.equal(Math.sign(u),side?1:-1);
      assert(Math.hypot(x-p.x,z-p.z)<.73);
      events.push(side);
    }
    for(let i=0;i<rate*18;i++){
      p.x+=dt*speed*Math.sin(p.a);
      p.z-=dt*speed*Math.cos(p.a);
      trackStride(p,dt,dt*speed,p.a,null,false,foot);
    }
    const expected=Math.floor(18*speed/step+.5);
    assert.equal(events.length,expected,`${rate} Hz at ${speed} m/s`);
    for(let i=0;i<rate;i++)trackStride(p,dt,0,p.a,null,false,()=>assert.fail('contact at rest'));
  }
});

test('sand, timber, stone, grass, earth, tile and rain have distinct bounded samples',()=>{
  const sounds=new Set();
  for(const surface of ['timber','sand','stone','grass','earth','tile','wet']){
    for(let k=0;k<3;k++){
      const sample=stepSamples(surface,k);
      assert.deepEqual(sample,stepSamples(surface,k));
      const peak=Math.max(...sample.map(Math.abs));
      assert(sample.length>=5150&&sample.length<11000&&peak>.84&&peak<.86);
      assert(!sample.at(-1)&&!sample[0]);
      const id=sample.slice(0,51).join(',');
      assert(!sounds.has(id));sounds.add(id);
    }
    const calls=[];
    stepCues({surface,speed:4,wetness:.72,side:0,serial:4},(...a)=>calls.push(a));
    assert.equal(calls.length,surface==='tile'?1:2);
    assert.equal(calls[0][0],surface);
    for(const [,k,gain,pan,pitch] of calls){
      assert(Number.isInteger(k)&&k>=0&&k<=2);
      assert(gain>.03&&gain<.23&&pan<0&&pitch>.86&&pitch<1.12);
    }
  }
});

test('audio recycles clips and consumes each landing once, including a muted landing',()=>{
  for(const stereo of [true,false]){
    let buffers=0,played=0,released=0;
    const node=()=>({connect(){},disconnect(){released++}});
    const ac={
      currentTime:349.61,
      createBuffer(ch,n,hz){
        assert.equal(ch,1);assert.equal(hz,24000);buffers++;
        return {getChannelData:()=>new Float32Array(n)};
      },
      createGain:()=>({...node(),gain:{}}),
      createBufferSource:()=>({...node(),playbackRate:{},start(t){
        assert.equal(t,349.61);assert(this.playbackRate.value>0);played++;
        this.onended();
      }})
    };
    if(stereo)ac.createStereoPanner=()=>({...node(),pan:{}});
    const play=stepFoley(ac,{}),first={serial:0,side:1,surface:'timber',speed:4,wetness:0};
    play(first,false);play(first,true);
    assert.equal(played,0);
    for(let i=0;i<45;i++){
      const shot={...first,serial:i};
      for(let j=0;j<8;j++)play(shot,true);
    }
    assert.equal(buffers,3);assert.equal(played,45);assert.equal(released,45*(stereo?3:2));
  }
});

test('the feet cross timber, sand and foam on the actual station approach',()=>{
  const w=buildStateWorld({quad(){},tri(){},cyl(){},box(){}});
  const g=createGame(w,{freePlay:true}),station=w.watch.stations[0];
  g.start('free');
  if(g.vehicle){g.act('interact');for(let j=0;j<120;j++)g.update(1/60)}
  const a=Math.PI*.5+station.a;
  Object.assign(g.player,{x:station.counter.x,z:station.counter.z,a});
  const contacts=[];
  let last;
  for(let i=0;i<420;i++){
    g.update(1/60,{moveY:1,sprint:true,viewAngle:a});
    const step=g.footstep;
    if(g.swim)assert.equal(step,null);
    if(step&&step!==last){
      assert.equal(step.surface,treadAt(w,step.x,step.z));
      contacts.push(step.surface);last=step;
    }
  }
  assert.deepEqual(Array.from(new Set(contacts)),['timber','sand']);
  assert(g.swim?.afloat>.95);
  const pier=w.islandLine.ports[2].edge;
  assert.equal(treadAt(w,pier.x,pier.z),'timber');
  for(const trail of w.trails){
    const p=trail.points[Math.floor(trail.points.length/2)];
    const expected=trail.biome==='wetland'?'timber':trail.biome==='coastal'?'sand':'earth';
    assert.equal(treadAt(w,p.x,p.z),expected);
  }
  assert.equal(treadAt(w,station.counter.x,station.counter.z,true),'tile');
});
