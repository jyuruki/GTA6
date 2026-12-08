import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../sim.js';
import {actorGeometry,actorMovement,articulatePoint} from '../actor-model.js';
import {startVehicleRagdoll,tickImpactFall,restoreVehicleRagdoll} from '../vehicle-ragdoll.js';
import {finishVehicleTransition} from './helpers/vehicle-transition.js';

const world={kind:'state',spawn:{x:0,z:20,a:0},bounds:{minX:-550,maxX:550,minZ:-550,maxZ:550},
  roads:[{x1:-500,z1:0,x2:500,z2:0,w:12}],places:[],blocks:[],ground:()=>'land',terrain:()=>'city'};
const dt=1/60,flat=()=>0;
const tick=(g,n,input={})=>{for(let i=0;i<n;i++)g.update(dt,input)};
function store(t){
  const prev=globalThis.localStorage,items=new Map();globalThis.localStorage={getItem:k=>items.get(k),setItem:(k,v)=>items.set(k,v)};
  t.after(()=>{if(prev)globalThis.localStorage=prev;else delete globalThis.localStorage});
}
function artificialTraffic(x,speed){
  const from={x:-500,z:0,neighbors:[]},to={x:500,z:0,neighbors:[]},edge={a:from,b:to,length:1000,w:12};
  const nav={from,to,edge,t:x-from.x+speed/6,lateralOffset:2.52,laneIndex:0};
  return {id:990,style:'sedan',driver:'traffic',a:Math.PI/2,x,z:2.52,speed,cruise:speed,nav};
}
test('a moving car throws the lead, restores the in-flight rig after reload and releases controls on getting up',t=>{
  store(t);let g=createGame(world);g.start('free');
  try{
    g.act('interact');finishVehicleTransition(g);
    g.cars.splice(0);Object.assign(g.player,{x:80,z:2.52,a:Math.PI});
    g.cars.push(artificialTraffic(76,17));tick(g,15);
    let lead=g.people.find(p=>p.lead===g.protagonist);
    assert(lead.duel?.rig,'the traffic vehicle hits the on-foot lead');assert(g.health<100&&g.health>0);
    assert(!g.canFight&&!g.canSwitchCharacter);assert.equal(g.fireWeapon('sidearm'),false);
    g.act('interact');assert(!g.boarding&&!g.vehicle);
    const where={...g.player},health=g.health,particles=structuredClone(lead.duel.rig.points);
    g.destroy();g=createGame(world);g.start('free');
    lead=g.people.find(p=>p.lead===g.protagonist);
    assert.equal(g.health,health);assert.deepEqual(lead.duel.rig.points,particles);
    assert(Math.hypot(g.player.x-where.x,g.player.z-where.z)<.04);
    const poses=new Set();for(let i=0;i<228;i++){tick(g,1);poses.add(lead.pose)}
    assert(poses.has('rise'));assert(!lead.duel?.rig);assert(g.canFight&&g.canSwitchCharacter);
    const x=g.player.x;tick(g,15,{viewAngle:Math.PI/2,moveY:1});assert(g.player.x>x+.5);
    assert.equal(g.health,health,'contact damages the player once');
  }finally{g.destroy()}
});
test('a low-speed traffic queue stops for a person without triggering a ragdoll',()=>{
  const g=createGame(world);g.start('free');try{
    g.act('interact');finishVehicleTransition(g);g.cars.splice(0);Object.assign(g.player,{x:80,z:2.52});
    g.cars.push(artificialTraffic(76,2.2));tick(g,230);
    assert.equal(g.health,100);assert(!g.people.find(p=>p.lead===g.protagonist).duel);
  }finally{g.destroy()}
});
test('impact speed and direction change the fall; joints settle on sloped ground and both skin detail levels follow them',()=>{
  function run(speed,heading,wall=false){
    const p={id:'bystander',color:'#8b6955',x:0,z:0,a:0,pose:'collapse',incapacitated:true};
    p.duel={phase:'fall',rig:startVehicleRagdoll(p,speed,heading,.55)};const r=p.duel.rig;
    const floor=(x,z)=>x*.10;
    for(let i=0;i<240;i++)tickImpactFall(p,dt,floor,wall?q=>q.x>1.5:null);
    for(const detail of [false,true]){
      const mesh=actorGeometry(p,detail),motion=actorMovement(p,4,mesh);
      const pts=mesh.vertices.map(v=>articulatePoint(v,motion));
      assert(pts.every(v=>v.every(Number.isFinite)));
      const head=articulatePoint([...mesh.pivots[32],32],motion);assert(Math.hypot(...head.map((v,i)=>v-r.points[4][i]))<.025);
      assert(Math.max(...pts.map(v=>v[1]))<.80);
    }
    assert(r.rested);assert(r.points.every(([x,y,z])=>y>=floor(p.x+x,p.z+z)-floor(p.x,p.z)-.04));
    return p;
  }
  const fast=run(22,Math.PI/2),slow=run(7,Math.PI/2),reverse=run(22,-Math.PI/2),wall=run(22,Math.PI/2,true);
  assert(fast.x>slow.x+1&&reverse.x< -1.1);assert(wall.x<1.6);
  assert(!restoreVehicleRagdoll({points:[]}));assert(restoreVehicleRagdoll(fast.duel.rig));
});
test('a player-driven vehicle throws a resident in reverse, retaining the same displaced body on reload',t=>{
  store(t);let g=createGame(world);g.start('free');
  try{
    const v=g.vehicle,p=g.people.find(q=>q.life),id=p.id;
    const start={x:v.x-1.65*Math.sin(v.a),z:v.z+1.65*Math.cos(v.a)};
    Object.assign(p,start);v.speed=-12;tick(g,10);
    assert(p.duel?.rig);assert(p.health<100&&p.health>0);
    const delta=(p.x-start.x)*-Math.sin(v.a)+(p.z-start.z)*Math.cos(v.a);
    assert(delta>.22,'reverse motion throws behind the vehicle');
    const points=structuredClone(p.duel.rig.points),hp=p.health;
    g.destroy();g=createGame(world);g.start('free');
    const restored=g.people.find(q=>q.id===id);
    assert(restored);assert.equal(restored.health,hp);assert.deepEqual(restored.duel.rig.points,points);
    const motion=actorMovement(restored,0);
    assert(motion.matrices.every(Number.isFinite));tick(g,220);
    assert(!restored.duel?.rig);
  }finally{g.destroy()}
});
test('the physical-to-authored get-up retains limb volume and keeps the recovering skin above the pavement',()=>{
  const p={id:'survivor',x:0,z:0,a:Math.PI*.48,pose:'collapse',color:'#ac8890'};
  p.duel={phase:'fall',rig:startVehicleRagdoll(p,18,0,.65)};
  const mesh=actorGeometry(p,false);
  let recovering=0;
  for(let i=0;i<200;i++){
    const done=tickImpactFall(p,dt,flat),motion=actorMovement(p,i*dt,mesh);
    if(p.pose==='rise'&&p.actionT>.02&&p.actionT<.75){
      recovering++;
      for(let j=0;j<motion.matrices.length;j+=16){
        const m=motion.matrices;
        const volume=m[j]*(m[j+5]*m[j+10]-m[j+6]*m[j+9])-m[j+4]*(m[j+1]*m[j+10]-m[j+2]*m[j+9])+m[j+8]*(m[j+1]*m[j+6]-m[j+2]*m[j+5]);
        assert(Math.abs(1-volume)<.002,'rigid rotation across the blend '+volume);
      }
      assert(Math.min(...mesh.vertices.map(v=>articulatePoint(v,motion)[1]))>-.045);
    }
    if(done)break;
  }
  assert(recovering>30);
});
