import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../sim.js';
import {buildStateWorld} from '../state-world.js';
import {createCollisionWorld} from '../physics.js';
import {shoreFrame,swimGlide,shelf,swimmerHeight,advanceSwim,swimPace,swimView} from '../swimming.js';
import {waterSamples,waterRhythm} from '../swim-sound.js';
import {createSwimWake} from '../swim-wake.js';
import {canvasSwimmer,drawSwimmer} from '../swim-light.js';
import {actorFloor} from '../walk-surfaces.js';
import {actorElevation,actorGeometry,actorMovement,articulatePoint} from '../actor-model.js';
import {jointIndex} from '../actor-skin.js';

const sea=-.62,tau=Math.PI*2;
const near=(x,y,e=1e-6)=>assert(Math.abs(x-y)<e,x+' vs '+y);
const both=['Lucia','Jason'],ocean={ground:()=>'water'};
const world=buildStateWorld({box(){},cyl(){},tri(){},quad(){},water(){}});
const {strand,heightAt,walkHeightAt}=world;

test('the beach, both end caps and the side steps ease into water at their own levels',()=>{
  const spatial=createCollisionWorld(world);
  const palm=world.islandLine.ports[2].edge;
  for(const z0 of [strand.top,306,palm.z,strand.bottom]){
    const last=[];
    for(let j=-186;j<=186;j++){
      const z=z0+j*.04;
      let previous;
      for(let i=-2;i<229;i+=2){
        const x=strand.waterline(z)+i*.04;
        if(z0===palm.z&&spatial.hit({x,z},.36)){previous=last[i]=undefined;continue}
        const y=world.ground(x,z)==='land'?walkHeightAt(x,z):sea-shelf(world,x,z).depth;
        assert(Number.isFinite(y)&&y>=sea-1.601);
        if(previous!=null)near(previous,y,.108);
        if(last[i]!=null)near(last[i],y,.061);
        previous=last[i]=y;
      }
    }
  }
  const p={x:strand.waterline(306),z:306};
  for(let i=1;i<90;i++){
    p.x+=.1;advanceSwim(p,world,.1,.1);
    const w=p.swim;
    if(w.depth<.584)near(swimmerHeight(p,0),sea-w.depth);
    if(w.depth>=1.216)assert.equal(w.afloat,1);
    const view=swimView(w);
    assert(view.head>sea&&view.focus>sea&&view.height>view.focus&&view.back>=3.46);
    assert(swimPace(p,false,true)<swimPace(p,false,false)&&swimPace(p,false,false)<swimPace(p,true,false));
  }
});

function transform(m,b,v){
  const start=16*jointIndex[b];
  return [0,1,2].map(j=>m[start+j]*v[0]+m[start+j+4]*v[1]+m[start+j+8]*v[2]);
}
function point(rig,pose,id,parent=id){
  return articulatePoint([...rig.pivots[id],parent],pose);
}
test('the recovery, entry and pull stay connected to both fitted shoulder and wrist chains',()=>{
  for(const lead of both){
    const p={x:0,z:0,lead,y:0};
    const mesh=actorGeometry(p,true);
    const w=advanceSwim(p,ocean,1/60,1.78/60);
    const n=144,hands=[0,0],feet=[0,0];
    for(let k=0;k<n;k++){
      w.stroke=w.scull=tau*k/n;
      const pose=actorMovement(p,k/n,mesh),height=actorElevation(p,k/n)-sea;
      assert.equal(actorFloor(p,()=>17,()=>17),0);
      assert(height<-.98&&height>-1.081);
      for(let j=0;j<2;j++){
        for(const [id,parent] of [[12+j,33],[16+j,12+j],[39+j,16+j],[41+j,39+j],[43+j,41+j],[45+j,39+j]]){
          const q=point(mesh,pose,id),r=point(mesh,pose,id,parent);
          assert(Math.hypot(...q.map((v,i)=>v-r[i]))<.000003);
        }
        if(point(mesh,pose,41+j)[1]+height>0)hands[j]++;
        const [a,b,c]=mesh.pivots[34+j];
        if(articulatePoint([a,b,c-.154,34+j],pose)[1]+height>0)feet[j]++;
        assert(point(mesh,pose,47+j)[1]+height>.034);
        const palm=transform(pose.matrices,39+j,mesh.handFrames[j].x.map(v=>v*(j?-1:1)));
        const phase=(k+j*n/2)%n;
        if(phase===0)assert(palm[1]<-.91);
        if(phase===5*n/16)assert(palm[2]>.88);
      }
    }
    for(let i=0;i<2;i++){
      assert(hands[i]/n>.24&&hands[i]/n<.47);
      assert(feet[i]>1&&feet[i]/n<.16);
    }
  }
});

test('run in, float, change character, scull, sprint and return without losing the floor or popping',()=>{
  const game=createGame(world),z=306,x=strand.waterline(z);
  game.start('free');
  for(const lead of both){
    if(game.protagonist!==lead)game.act('switch');
    if(game.vehicle){
      game.act('interact');
      for(let i=0;i<120;i++)game.update(1/60);
    }
    Object.assign(game.player,{x:x-3.88,z,a:Math.PI/2});
    let last=0,low=2,peak=0,lastWet=false,changes=0;
    const mesh=actorGeometry({lead},true),labels=new Set();
    for(let i=0;i<1290;i++){
      game.update(1/60,{moveY:i<427||i>=542?1:0,viewAngle:(i>=695?-1:1)*Math.PI/2,
        sprint:(i>=650&&i<742)||(i>=770&&i<865),stroll:i>=542&&i<610});
      labels.add(game.vehicleLabel);
      const p=game.people.find(p=>p.lead===lead);
      const pose=actorMovement(p,game.time,mesh,walkHeightAt);
      const y=actorFloor(p,heightAt,walkHeightAt)+actorElevation(p,game.time)-sea;
      const eye=y+Math.min(point(mesh,pose,47)[1],point(mesh,pose,48)[1]);
      low=Math.min(low,eye);
      if(i)peak=Math.max(peak,Math.abs(eye-last));
      if(!!game.swim!==lastWet){near(eye,last,.016);changes++}
      last=eye;lastWet=!!game.swim;
      if(i===420){
        const clock=game.swim;
        assert.equal(clock.afloat,1);
        game.act('switch');
        assert.notEqual(game.protagonist,lead);
        assert.equal(game.people.find(a=>a.lead===lead).swim,clock);
        game.act('switch');
        assert.equal(game.swim,clock);
      }
      if(i===421)near(game.player.speed,1.78);
      if(i===539)assert.equal(game.swim.drive,0);
    }
    assert.equal(changes,2);
    assert.deepEqual([...labels],['On foot','Wading','Swimming']);
    assert(!game.swim&&game.player.x<x-2);
    assert(peak<.034&&low>.032,JSON.stringify({lead,peak,low}));
  }
});

test('water depth bends with the ray and transmitted colour fades without leaking a depth or blend state',()=>{
  const cam={x:0,y:sea+2,z:0};
  const camera={cam,w:200,h:100,lens:110,right:[1,0,0],up:[0,0,1],forward:[0,-1,0]};
  const {bend,polish}=canvasSwimmer(camera,sea,1,1);
  const above=[.15,sea+.15,.184];
  assert.equal(bend(above),above);
  near(bend([0,sea-1,0])[1],sea-.75);
  assert(bend([3,sea-1,0])[1]>sea-.75);
  const c=0xffd7d7d7;
  assert.equal(polish(100,50,1/1.97,c),c);
  let alpha=255;
  for(const d of [.01,.09,.22,.47,.81,1.32]){
    const col=polish(100,50,1/(2+.75*d),c);
    assert((col>>>24)<alpha);
    assert((col>>>16&255)>(col&255));
    alpha=col>>>24;
  }
  assert.equal(canvasSwimmer({...camera,cam:{...cam,y:sea}},sea,0,1),null);
  const calls=[];
  const gl={LESS:'front',LEQUAL:'both',BLEND:'mix'};
  for(const k of ['uniform2f','colorMask','depthFunc','enable','disable','blendFunc'])
    gl[k]=(...args)=>calls.push([k,...args]);
  drawSwimmer(gl,{uSwim:7},-2,13,()=>calls.push('draw'));
  assert.deepEqual(calls.slice(0,4),[['uniform2f',7,-2,13],['colorMask',false,false,false,false],'draw',
    ['colorMask',true,true,true,true]]);
  assert.deepEqual(calls.slice(-4),['draw',['disable','mix'],['depthFunc','front'],['uniform2f',7,0,0]]);
});

test('water contact history stays bounded at three frame rates, freezes on pause and clears on teleport',()=>{
  for(const rate of [20,60,120]){
    const wake=createSwimWake(),p={lead:'Jason',x:0,z:0,a:0},mesh=actorGeometry(p,true);
    let peak=0,drops=0,crests=0,falling=0;
    function sample(frame){
      const records=[];
      const pose=actorMovement(p,frame.time,mesh);
      wake.begin();wake.watch(p,mesh,pose,swimmerHeight(p,frame.time),frame,4);
      wake.draw((...args)=>records.push(args),[1,0,0],[0,1,0],1);
      return records;
    }
    let frame,saved;
    for(let i=1;i<=4*rate;i++){
      advanceSwim(p,ocean,1/rate,1.78/rate);p.z-=1.78/rate;
      frame={time:i/rate};
      const particles=saved=sample(frame);
      peak=Math.max(peak,particles.length);
      for(const q of particles){
        assert(q.slice(0,9).every(Number.isFinite)&&q[10]>0&&q[10]<=1);
        if(q[11]===1){
          drops++;
          assert(q[1]>sea&&q[1]<sea+.48);
          if(q[7]<.013)falling++;
        }
        if(q[11]<-4.5)crests++;
      }
    }
    assert(drops>rate*2&&falling>1&&crests>rate);
    assert(peak>40&&peak<=268);
    assert.deepEqual(sample(frame),saved);
    p.x+=20;
    assert(sample({...frame,time:4.04}).length<4);
    assert.deepEqual(sample({...frame,reducedMotion:true}),[]);
    assert.equal(wake.active,false);
  }
});

test('water audio follows alternating entries at any frame rate and reuses nine bounded variations',()=>{
  const signatures=new Set();
  for(const kind of ['wade','entry','sweep'])for(let j=0;j<3;j++){
    const samples=waterSamples(kind,j);
    assert(samples.length>=12000&&samples.length<=16500);
    assert(samples.every(v=>Number.isFinite(v)&&Math.abs(v)<.86));
    near(samples.at(-1),0);
    signatures.add(samples[953]);
  }
  assert.equal(signatures.size,9);
  for(const rate of [16,30,60,120]){
    const calls=[],listen=waterRhythm((...args)=>calls.push(args));
    const w={scull:0,stroke:0,afloat:1,drive:1,power:0};
    for(let k=0;k<=4*rate;k++){
      w.stroke=tau*(k%rate)/rate;listen(w);listen(w);
    }
    assert.equal(calls.length,8);
    for(const [i,[name,,gain,pan]] of calls.entries()){
      assert.equal(name,'entry');assert(gain>0&&gain<1);assert.equal(Math.sign(pan),i%2?-1:1);
    }
    listen(null);w.stroke=tau*.46;listen(w);
    assert.equal(calls.length,8);
  }
});

test('the focus target, boom and head pass through surf in both directions without jumping to chart zero',()=>{
  const z=306,edge=strand.waterline(z);
  for(const side of [-1,1])for(const heading of [-1,1]){
    let before;
    for(let i=-218;i<=282;i++){
      const d=i*.029*side,x=edge+d;
      const p={x,z};
      let frame;
      if(world.ground(x,z)==='water'){
        const {height,focus}=swimView(advanceSwim(p,world,1/60,.029));
        frame={y:height,ty:focus};
      }else{
        const bx=x-heading*5.1,tx=x+heading*1.1;
        frame={x:bx,z,tx,tz:z,y:heightAt(bx,z)+2.5,ty:heightAt(tx,z)+1.2};
        shoreFrame(world,p,heightAt(x,z),frame);
      }
      if(before){
        near(frame.y,before.y,.016);
        near(frame.ty,before.ty,.016);
      }
      before=frame;
    }
  }
});

test('a deep-water reversal brakes into an arc and never slides backwards',()=>{
  const positions=[];
  for(const fps of [60,90,120,240]){
    const p={a:0,speed:2.61,x:0,z:0};
    let slow=3,peak=0;
    for(let i=0;i<fps*2;i++){
      const demand=i<fps?2.61:0;
      const next=swimGlide(p,{afloat:1},1/fps,Math.PI,demand);
      near(next.facing,next.travel,1e-8);
      assert(next.speed>=0&&next.speed<=2.61);
      near(next.speed,p.speed,8/fps);
      peak=Math.max(peak,Math.abs(next.facing-p.a)*fps);
      p.a=next.facing;p.speed=next.speed;
      p.x+=Math.sin(p.a)*p.speed/fps;p.z-=Math.cos(p.a)*p.speed/fps;
      if(demand)slow=Math.min(slow,p.speed);
      if(i===fps-1){
        near(p.a,Math.PI,.007);
        assert(p.speed>2.6);
      }
    }
    assert(slow<.58&&peak<5.33);
    assert.equal(p.speed,0);
    assert(p.x>.31&&p.x<.5);
    for(const other of positions)assert(Math.hypot(p.x-other.x,p.z-other.z)<.057);
    positions.push(p);
  }
});

test('the mouth opens for air on the high side of the stroke and seals before immersion',()=>{
  for(const [lead,outfit] of [['Lucia','tide'],['Jason','breaker']]){
    const p={lead,outfit,x:0,z:0,a:0};
    const mesh=actorGeometry(p,true);
    const jaw=[0,1.568,-.13,38];
    let open=0,deep=0,high=0;
    for(let i=0;i<720;i++){
      const fast=i>=360;
      const w=advanceSwim(p,ocean,1/120,(fast?2.61:1.78)/120,fast);
      const pose=actorMovement(p,i/120,mesh);
      const y=articulatePoint(jaw,pose)[1]+actorElevation(p,i/120)-sea;
      if(y<0){
        deep++;
        assert.equal(pose.expression,null);
      }
      if(w.breath>0){
        open++;
        near(pose.expression[4],.47*w.breath);
        assert(y>.009);
        if(w.breath>.96)high++;
      }
    }
    assert(deep>93&&open>120&&open<218&&high>50);
  }
});
