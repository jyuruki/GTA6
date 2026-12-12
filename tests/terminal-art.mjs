import test from 'node:test';
import assert from 'node:assert/strict';
import {airportCampus} from '../airport-campus.js';
import {geometry} from '../interior.js';
import {ellipse,traveller} from '../terminal-art.js';
import {attendVisitor,reader} from '../desk-work.js';
import {departure,flightArt} from '../terminal-signs.js';
import {fittingBuffers,fittingBounds} from '../room-fittings.js';
import {actorGeometry,actorMovement,articulatePoint} from '../actor-model.js';
import {stepLength} from '../locomotion.js';
import {caseGrip} from '../hotel-luggage.js';

const atlas=(width,height)=>({width,height});
const portraits=['Yvette','Sora','Paloma','Lin','Andre','Gil','Victor','Emil'];
const tau=2*Math.PI;
const at=(mesh,m,n)=>articulatePoint([...mesh.pivots[n],n],m);
const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));

test('gate clocks and boarding status roll over together and only repaint on changes',()=>{
  const asDay=(h,m)=>((60*h)+m)/1440;
  assert.deepEqual(departure(asDay(11,0)),{time:'11:15',boarding:false});
  assert.deepEqual(departure(asDay(11,7)),{time:'11:15',boarding:true});
  assert.equal(departure(asDay(23,15)).time,'23:15');
  assert.equal(departure(asDay(23,15.2)).time,'00:15');
  assert.deepEqual(departure(asDay(0,3)),{time:'00:15',boarding:true});
  const paints=[],anim=[];
  const k={g:{liveActors:[]},anim,atlas:()=>({getContext:()=>({save(){},restore(){}})})};
  const clock=flightArt(k,80,32,true,(_,w,h,status)=>paints.push(status));
  for(const m of [1,2,4,5,6,15,15.1,18,39,56])anim[0](0,{}, {day:asDay(17,m)});
  assert.equal(clock.artVersion,3);
  assert.deepEqual(paints.map(q=>[q.time,q.boarding]),[['17:15',false],['17:15',true],['18:15',false]]);
});

test('baggage and passengers travel by measured arc length, through both turns and the loop seam',()=>{
  const track=ellipse(3.765,1.715),step=.016;
  const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  for(let i=-12;i<=1900;i++){
    const a=track.at(i*step),b=track.at((i+1)*step);
    assert(Math.abs(gap(a,b)-step)<.00015);
    assert(Math.cos(a.angle-b.angle)>.9996);
    assert(gap(a,track.at(i*step+track.length))<1e-11);
  }
  const route=traveller(4,1,1.14,5.92,1.18,.37);
  for(let i=0;i<192;i++){
    const a=route(i/9),b=route(i/9+.034);
    const advance=(b.walk-a.walk+tau)%tau;
    assert(Math.abs(advance*stepLength(a.speed)/Math.PI-a.speed*.034)<1e-10);
    assert(Math.abs(gap(a,b)-.034*a.speed)<.0006);
    assert((b.x-a.x)*Math.sin(a.a)-(b.z-a.z)*Math.cos(a.a)>.038);
  }
});

test('room buffers share seat shells, preserve transformed bounds and skip GPU uploads on the belt',()=>{
  let moving=0,placements=0,bytes=0;
  for(const room of airportCampus().sections){
    const scene=room.build(geometry(false,true),atlas),items=scene.fittings;
    const plan=room.build(geometry(false),atlas);
    assert.deepEqual(plan.obstacles,scene.obstacles);
    assert.equal(plan.fittings,undefined);
    if(room.id.startsWith('concourse'))assert(new Set(items.map(e=>e.shape)).size<items.length*.2);
    placements+=items.length;
    const groups=Array.from(fittingBuffers(items));
    for(const {vertices,indices,count,bounds,motion} of groups){
      const xyz=new Float32Array(vertices.buffer);
      assert.equal(indices.length,count);assert.equal(vertices.length%20,0);
      bytes+=vertices.length+indices.byteLength;
      if(motion)moving++;
      for(const j of indices){
        let x=xyz[5*j],y=xyz[5*j+1],z=xyz[5*j+2];
        if(motion)[x,z]=[x*motion.c-z*motion.s+motion.x,x*motion.s+z*motion.c+motion.z];
        assert(x>=bounds[0]-2e-6&&x<=bounds[3]+2e-6);
        assert(y>=bounds[1]-2e-6&&y<=bounds[4]+2e-6);
        assert(z>=bounds[2]-2e-6&&z<=bounds[5]+2e-6);
      }
    }
    if(room.id!=='entry')continue;
    const game={protagonist:'Lucia',city:{record:{airport:{Lucia:{bag:'found'},Jason:{bag:'search'}}}}};
    const cases=items.filter(q=>q.movable);
    scene.animate(5,null,game);
    assert.equal(cases.filter(q=>q.hidden).length,1);
    game.protagonist='Jason';scene.animate(14,null,game);
    assert(cases.every(q=>!q.hidden));
    const next=Array.from(fittingBuffers(items));
    groups.forEach((g,i)=>{
      assert.deepEqual(g.vertices,next[i].vertices);
      assert.deepEqual(g.indices,next[i].indices);
      if(g.motion)assert.notDeepEqual(g.bounds,fittingBounds(g.motion));
    });
  }
  assert.equal(moving,6);assert(placements>=300);assert(bytes<4*1024*1024);
});

test('both hands stay on the short edges of the same rigid pass while walking',()=>{
  for(const portrait of portraits)for(const detail of [true,'mid',false]){
    const p={id:portrait,role:'local',pose:'readPass',portrait};
    const g=actorGeometry(p,detail);
    assert(g.faces.some(f=>f.bone===36));
    for(let i=0;i<36;i++){
      p.walk=i*tau/36;p.speed=i?1.18:0;
      const m=actorMovement(p,i*.034,g);
      for(let s=0;s<2;s++){
        const edge=articulatePoint([s?.101:-.101,-.014,-.014,36],m);
        assert(dist(edge,at(g,m,41+s))<.00001);
      }
    }
  }
});

test('each spinner rolls on the floor and clears the moving legs at all three distances',()=>{
  for(const portrait of portraits)for(const detail of [true,'mid',false]){
    const p={id:portrait,role:'local',pose:'luggage',portrait};
    const g=actorGeometry(p,detail);
    const shell=g.vertices.filter(v=>v[3]===36),wheels=shell.filter(v=>v[1]<.085);
    assert(wheels.length>=32);
    const leg=g.vertices.filter(v=>v[0]>0&&v[1]<.86&&v[3]!==36&&v[3]!==17&&v[3]<38);
    for(let i=0;i<60;i++){
      p.walk=i*tau/60;p.speed=i<30?1.2:1.54;
      const m=actorMovement(p,i*.039,g),caseAt=pt=>articulatePoint([...pt,36],m);
      const h=caseAt(caseGrip);
      assert(Math.abs(dist(h,at(g,m,42))-.016)<1e-6);
      const floor=Math.min(...wheels.map(v=>articulatePoint(v,m)[1]));
      assert(floor>=0&&floor<.005);
      // Inverse-project the leg into the case's local axes. Testing the
      // full box also covers the recessed zipper and rounded corners.
      const c=caseAt([0,.365,0]),x=caseAt([1,.365,0]),y=caseAt([0,1.365,0]),z=caseAt([0,.365,1]);
      const span=(v,a)=>Math.abs((v[0]-c[0])*(a[0]-c[0])+(v[1]-c[1])*(a[1]-c[1])+(v[2]-c[2])*(a[2]-c[2]));
      for(const q of leg){
        const v=articulatePoint(q,m);
        assert(Math.max(span(v,x)-.24,span(v,y)-.292,span(v,z)-.15)>.015);
      }
    }
  }
});

test('the attendant reaches the keyboard, looks up and releases attention behind the desk',()=>{
  for(const portrait of portraits){
    const p={id:portrait,portrait,role:'gateAgent',pose:'counter',color:'#457379',
      x:0,z:0,a:Math.PI,actionT:0};
    const g=actorGeometry(p,true);
    const arms=g.vertices.filter(v=>[12,13,16,17,39,40,41,42,43,44,45,46].includes(v[3]));
    const gap=[1,1],up=[-1,-1],rows=new Set();
    for(let i=0;i<120;i++){
      const m=actorMovement(p,.044*i,g),finger=[1,1];
      for(const q of arms){
        const [u,y,v]=articulatePoint(q,m);
        const x=reader.agentX-u-reader.keyX,z=reader.agentZ-v-reader.keyZ;
        if(z>-.204&&Math.abs(x)<.42)assert(y>reader.top+.012);
        if(q[3]!==43&&q[3]!==44)continue;
        const s=q[3]-43;
        finger[s]=Math.min(finger[s],y-reader.keyHeight);
        if(y-reader.keyHeight<.005){
          assert(Math.abs(x)<.172&&Math.abs(z)<.049);
          rows.add(Math.round(z/.036));
        }
      }
      for(const s of [0,1]){gap[s]=Math.min(gap[s],finger[s]);up[s]=Math.max(up[s],finger[s])}
    }
    assert(gap.every(h=>h>-.005&&h<.002));
    assert(up.every(h=>h>.012));assert(rows.size>=2);
    attendVisitor(p,{x:.2,z:1.85});assert.equal(p.actionT,1);assert(p.eyeContact.yaw<0);
    attendVisitor(p,{x:0,z:-1});assert.equal(p.actionT,0);assert.equal(p.eyeContact,null);
  }
});
