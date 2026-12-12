import test from 'node:test';
import assert from 'node:assert/strict';
import {actorGeometry,actorMovement,articulatePoint} from '../actor-model.js';
import {stepLength,stridePhase,trackStride,stridePose,resetStride} from '../locomotion.js';
import {createGame} from '../sim.js';
import {finishVehicleTransition} from './helpers/vehicle-transition.js';

const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
function soles(p,mesh,pose,ground){
  const c=Math.cos(p.a),s=Math.sin(p.a),base=ground(p.x,p.z);
  return [34,35].map(bone=>{
    const points=mesh.soles.filter(v=>v[3]===bone).map(v=>{
      const [x,y,z]=articulatePoint(v,pose);
      const u=p.x+c*x-s*z,w=p.z+s*x+c*z;
      return [u,y+base-ground(u,w),w];
    });
    const low=Math.min(...points.map(q=>q[1]));
    return {points,low,index:points.findIndex(q=>q[1]===low)};
  });
}

test('distance sets the stride length and one cycle returns to the same pose at every update rate',()=>{
  for(const speed of [.45,1.52,2.12,2.7,3.8,5.7,8]){
    const cycle=stepLength(speed)*2;
    assert.ok(cycle>0&&cycle<4.2);
    for(const n of [7,30,60,120,191]){
      let phase=.025;
      for(let i=0;i<n;i++)phase=stridePhase(phase,cycle/n,speed);
      assert.ok(Math.abs(phase-.025)<1e-9);
    }
  }
});

test('the lead walks heel to toe, runs with flight, and never changes bone lengths',()=>{
  const g=()=>0;
  for(const lead of ['Lucia','Jason'])for(const speed of [1.52,2.12,3.8,5.7,8]){
    const p={lead,speed,x:0,a:0,z:0},mesh=actorGeometry(p,true),j=mesh.pivots;
    const count=240,period=stepLength(speed)*2/speed;
    let flight=0,heel=false,toe=false,last=null;
    for(let i=0;i<=count;i++){
      const t=i/count;
      p.walk=(.25+t)*Math.PI*2;p.z=-speed*period*t;
      const m=actorMovement(p,period*t,mesh);
      const point=(k,b=k)=>articulatePoint([...j[k],b],m);
      for(const side of [0,1]){
        const hip=10+side,knee=14+side,foot=34+side;
        for(const [a,b] of [[0,hip],[hip,knee],[knee,foot]]){
          assert.ok(dist(point(b,a),point(b))<.00001,'joined at '+b);
          assert.ok(Math.abs(dist(j[a],j[b])-dist(point(a),point(b)))<.00001);
        }
      }
      const feet=soles(p,mesh,m,g);
      const clearance=Math.min(...feet.map(f=>f.low));
      assert.ok(clearance>.02399);
      if(clearance>.029)flight++;
      const x=feet[0].points[feet[0].index];
      if(feet[0].low<.025){
        heel||=x[2]-point(34)[2]-p.z>.08;
        toe||=x[2]-point(34)[2]-p.z<-.095;
      }
      if(last)assert.ok(dist(last,point(32))*count/period<1.35,'head velocity at '+speed);
      last=point(32);
    }
    assert.ok(heel&&toe);
    if(speed<2.2)assert.equal(flight,0);
    else assert.ok(flight>count*.12&&flight<count*.65);
  }
});

test('support soles stay put in a turn and clear ramps, a kerb and repeated steps',()=>{
  const dt=1/120;
  for(const [i,ground] of [
    ()=>0,(x,z)=>.173*x-.085*z,(x,z)=>.4*z,
    (x,z)=>.092*Math.floor(-z/.6),(x,z)=>z< -6?.17:0
  ].entries())for(const speed of [1.52,5.7,8]){
    const p={lead:'Lucia',x:0,z:0,a:0},mesh=actorGeometry(p,true);
    let last,slip=0,contacts=0;
    for(let k=0;k<600;k++){
      p.a+=dt*(k<300?.46:k<450?2:0);
      p.x+=dt*speed*Math.sin(p.a);p.z-=dt*speed*Math.cos(p.a);
      trackStride(p,dt,speed*dt,p.a,ground);
      const m=actorMovement(p,k*dt,mesh);
      const feet=soles(p,mesh,m,ground);
      const step=stridePose(p,m);
      for(const side of [0,1]){
        const f=feet[side],a=last?.[side];
        assert.ok(f.low>.0239,'clearance '+f.low+' at '+[i,speed,k]);
        f.loaded=step.feet[side].contact&&f.low<.025;
        if(k<28||!f.loaded||!a?.loaded)continue;
        const q=f.points[f.index],r=a.points[f.index];
        const v=Math.hypot(r[0]-q[0],r[2]-q[2])/dt;
        if(!i)assert.ok(v<.072,'avoid a sliding step at '+v);
        slip+=v;contacts++;
      }
      last=feet;
    }
    assert.ok(contacts>135);
    assert.ok(slip/contacts<(i===0?.004:i===3?.08:.03));
    resetStride(p);
  }
});

test('keyboard walk, jog, sprint, physical stop and a return to idle use the same simulation path',()=>{
  const world={roads:[{x1:0,z1:-180,x2:0,z2:180,w:12}],bounds:{minX:-190,minZ:-190,maxX:190,maxZ:190},
    ground:()=>'land',heightAt:()=>0,spawn:{x:0,z:0,a:0},places:[],blocks:[]};
  const g=createGame(world);
  try{
    g.start('free');g.act('interact');finishVehicleTransition(g);
    g.cars.length=0;g.player.x=64;g.player.z=60;g.player.a=0;
    const body=g.people.find(p=>p.lead===g.protagonist);
    assert.ok(body);
    for(const [control,speed] of [[{stroll:true},1.52],[{},5.7],[{sprint:true},8]]){
      const start=g.player.z;
      for(let i=0;i<60;i++)g.update(1/60,{moveY:1,viewAngle:0,...control});
      assert.ok(Math.abs(start-g.player.z-speed)<1e-6);
      assert.ok(body.walk>0&&body.gaitBlend===1);
      assert.ok(Math.abs(body.speed-speed)<1e-6);
    }
    g.player.z=-189.62;
    for(let i=0;i<24;i++)g.update(1/60,{moveY:1,viewAngle:0,sprint:true});
    assert.equal(body.walk,0);assert.equal(body.speed,0);assert.equal(body.gaitBlend,0);
    assert.ok(body.z>=-189.64);
    assert.ok(actorMovement(body,.61).matrices.every(Number.isFinite));
  }finally{g.destroy()}
});
