import test from 'node:test';
import assert from 'node:assert/strict';
import {actorGeometry,actorMovement,articulatePoint} from '../actor-model.js';
import {addBloodImpact,visitBloodEffect,visitActorInjuries,isBloodEffect,snapshotBloodEffects,restoreBloodEffects} from '../blood-effects.js';
const person=()=>({name:'Mara',color:'#457488',x:2,z:2,a:.7});
function triangles(effect,ground=()=>0){
  const out=[];visitBloodEffect(effect,ground,(a,b,c,color)=>out.push({a,b,c,color}));return out;
}
const vertices=tris=>tris.flatMap(t=>[t.a,t.b,t.c]);
test('a connected hit casts directional drops, leaves drying stains on the actual terrain and saves the local scene',()=>{
  const p=person(),fx=[];
  addBloodImpact(fx,p,{kind:'shot',heading:0});const impact=fx[0];
  assert.equal(p.blood.marks.length,1);assert.equal(impact.type,'blood-impact');
  const slope=(x,z)=>.07*x+.01*z;
  impact.life-=.19;
  const air=triangles(impact,slope),centers=air.map(t=>t.a);
  assert.ok(centers.some(([x,y,z])=>y-slope(x,z)>1));
  assert.ok(centers.reduce((n,v)=>n+v[2],0)/centers.length<impact.z);
  impact.life-=1;
  const ground=triangles(impact,slope);
  for(const [x,y,z] of vertices(ground))assert.ok(y-slope(x,z)>.08&&y-slope(x,z)<.1);
  impact.life-=25;const dry=triangles(impact,slope);assert.notEqual(dry[0].color,ground[0].color);
  const save=JSON.parse(JSON.stringify(snapshotBloodEffects([...fx,{...impact,x:500}],p)));
  const restored=[{type:'flash',life:.1}];restoreBloodEffects(restored,save);
  assert.equal(restored.length,2);assert.deepEqual(triangles(restored[1],slope),dry);
});
test('repeated impacts bound both render budgets, preserve unrelated fx, merge pools and grow along the ground',()=>{
  const p=person(),fx=[{type:'fragment',life:4}];
  addBloodImpact(fx,p,{kind:'stomp',grounded:true,severe:true,fatal:true});
  const pool=fx.find(e=>e.type==='blood-pool'),start=vertices(triangles(pool));
  pool.life-=5;
  assert.ok(Math.max(...vertices(triangles(pool)).map(v=>v[0]))>Math.max(...start.map(v=>v[0]))+.25);
  const beforeMerge=Math.max(...vertices(triangles(pool)).map(v=>v[0]));
  addBloodImpact(fx,p,{kind:'stomp',grounded:true,severe:true});assert.equal(fx.filter(e=>e.type==='blood-pool').length,1);
  assert.ok(Math.max(...vertices(triangles(pool)).map(v=>v[0]))>=beforeMerge,'a topped-up pool must not shrink');
  for(let i=0;i<55;i++){p.x+=2;addBloodImpact(fx,p,{kind:'shot',heading:0,fatal:true})}
  assert.equal(fx.filter(e=>e.type==='blood-impact').length,20);assert.equal(fx.filter(e=>e.type==='blood-pool').length,10);
  assert.equal(p.blood.marks.length,5);assert.equal(fx.filter(isBloodEffect).length,30);assert.equal(fx[0].type,'fragment');
  restoreBloodEffects(fx,[{type:'bad'},{type:'blood-impact',life:-1},null]);assert.deepEqual(fx,[{type:'fragment',life:4}]);
});
test('marks project on the actual cloth, skin and trousers and follow the struck bone as a pedestrian falls',()=>{
  for(const detail of [true,false])for(const zone of ['head','torso','leg'])for(const a of [0,1.2,2.6,4.5]){
    const p=person();addBloodImpact([],p,{kind:'shot',heading:a,zone,severe:true});
    const mesh=actorGeometry(p,detail),local=[];
    visitActorInjuries(p,mesh,v=>v,(a,b,c)=>local.push(a,b,c));assert.ok(local.length>=15,zone+'/'+a+' detail '+detail);
    assert.ok(local.every(v=>v.every(Number.isFinite)));
    const pose=position=>{p.pose=position;p.actionT=1;const motion=actorMovement(p,3,mesh);return local.map(v=>articulatePoint(v,motion))};
    const stand=pose('idle'),fallen=pose('down');
    assert.ok(stand.some((v,i)=>Math.hypot(...v.map((n,k)=>n-fallen[i][k]))>.20),zone);
  }
});

test('settled stains reuse terrain projections and recalculate when drying',()=>{
  const fx=[];addBloodImpact(fx,person(),{kind:'shot',heading:0});const e=fx[0];
  let samples=0;const ground=()=>{samples++;return 0};
  e.life-=5;const first=triangles(e,ground),initial=samples;assert.ok(initial>0);
  e.life-=1;assert.deepEqual(triangles(e,ground),first);assert.equal(samples,initial);
  e.life-=20;assert.notDeepEqual(triangles(e,ground),first);assert.ok(samples>initial);
});
