import assert from 'node:assert/strict';
import test from 'node:test';
import {restoreFire,tickPoliceFire,visitPoliceRound} from '../police-fire.js';

test('a player can move clear during an aim or break sight before impact',()=>{
  const f={id:'beach',actor:{x:0,z:0}},player={x:0,z:-10},shots=[];
  let visible=true;
  const update=()=>tickPoliceFire(f,.05,{stars:5,player,fireLine:()=>visible,
    shoot:(_,damage,end)=>shots.push({damage,end})},()=>true,()=>true);
  const until=condition=>{for(let i=0;i<250&&!condition();i++)update();assert.ok(condition())};
  until(()=>f.actor.pose==='aim');const start={...f.fire.mark};
  until(()=>shots.length===1);assert.equal(shots[0].damage,0);
  until(()=>f.fire.phase==='aim');player.x+=2.5;
  until(()=>shots.length===2);assert.equal(shots[1].damage,0);assert.deepEqual(shots[1].end,start);
  until(()=>f.fire.phase==='aim');visible=false;
  for(let i=0;i<80;i++)update();
  assert.equal(shots.length,2);visible=true;
  until(()=>shots.length===3);assert.ok(shots[2].damage>0);
  assert.equal(restoreFire({phase:'aim'}).phase,'move');
});

test('incoming fire produces finite visible tracer geometry above the ground',()=>{
  const triangles=[];
  visitPoliceRound({x:10,z:-10,y:1.36,endX:33,endZ:-29,endY:1.20,life:.06},()=>2,(a,b,c,color,material)=>triangles.push({a,b,c,color,material}));
  assert.equal(triangles.length,4);
  for(const {a,b,c,material} of triangles){
    assert.equal(material,4);
    assert.ok([a,b,c].every(p=>p.every(Number.isFinite)&&p[1]>3));
    assert.notDeepEqual(a,b);
  }
});
