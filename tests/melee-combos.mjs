import assert from 'node:assert/strict';
import test from 'node:test';
import {createStreetCombat} from '../street-combat.js';
import {actorGeometry,actorMovement,articulatePoint} from '../actor-model.js';

function encounter({speed=0,wall=-Infinity}={}){
  const player={x:0,z:0,a:0,speed},impacts=[];
  let clock=0;
  const combat=createStreetCombat({
    player,time:()=>clock,available:()=>true,clear:()=>true,walkable:p=>p.z>=wall,
    crime(){},signal(){},damage(){},engage(){},impact:(p,hit)=>impacts.push(hit)
  });
  const advance=seconds=>{
    for(let i=0;i<Math.round(seconds*100);i++){clock+=.01;combat.tick(.01)}
  };
  const tap=p=>combat.strike('melee',{heading:0},[p],[p]);
  return {player,impacts,combat,advance,tap};
}

test('the same melee input cycles through standing moves and three distinct grounded clips',()=>{
  const {player,impacts,combat,advance,tap}=encounter(),poses=[];
  for(let i=0;i<8;i++){
    const p={x:player.x,z:player.z-1.2,health:100};
    assert(tap(p));poses.push(combat.playerPose().pose);
    assert.equal(impacts.length,i,'swing starts before contact');advance(1.2);
    assert.equal(impacts.length,i+1);
  }
  assert.deepEqual(poses,['jab','hook','shove','cross','uppercut','bodyshot','tackle','frontkick']);
  const down={x:player.x,z:player.z-1,health:100,duel:{phase:'fall'}},stomps=[];
  for(let i=0;i<4;i++){
    assert(tap(down));stomps.push(combat.playerPose().pose);
    advance(1.2);assert.equal(impacts.at(-1).kind,'stomp');
  }
  assert.deepEqual(stomps,['stomp','stampLeft','heelDrop','stomp']);
});

test('rapid tapping buffers one move, reads target posture at execution, and guard cancels it',()=>{
  const {combat,player,tap,advance,impacts}=encounter({speed:8});
  const target={x:0,z:-1.9,health:100};
  assert(tap(target));assert.equal(combat.playerPose().pose,'tackle');
  advance(.03);assert(tap(target));assert.equal(tap(target),false);
  advance(.99);assert.equal(combat.playerPose().pose,'stomp');
  assert.equal(target.duel.phase,'fall');assert.equal(impacts.length,1);
  assert(player.z<-1.5&&target.z<-2.8,'the two actors move together through the follow-through');
  assert(tap(target));combat.guard(true);advance(1.5);
  assert.equal(combat.playerPose().pose,'block');assert.equal(impacts.length,1);
});

test('a tackle stays on the walkable side of a wall during both contact and follow-through',()=>{
  const wall=-2.21,{player,tap,advance}=encounter({speed:8,wall});
  const target={x:0,z:-2,health:100};
  assert(tap(target));advance(1.1);
  assert.equal(target.duel.phase,'fall');assert(target.z< -2&&target.z>=wall);
  assert(player.z>=target.z+.6&&player.z>=wall);
});

test('the alternate stomps lift different feet and the tackle lowers the actor’s shoulder',()=>{
  function joints(pose,t){
    const actor={lead:'Lucia',pose,actionT:t},mesh=actorGeometry(actor),motion=actorMovement(actor,0,mesh);
    const sole=bone=>Math.min(...mesh.soles.filter(v=>v[3]===bone).map(v=>articulatePoint(v,motion)[1]));
    return {left:sole(34),right:sole(35),shoulder:articulatePoint([.21,1.46,.014,13],motion)};
  }
  const left=joints('stampLeft',.24),heel=joints('heelDrop',.42),standard=joints('stomp',.29);
  assert(left.left>left.right+.25&&standard.right>standard.left+.25&&heel.right>heel.left+.25);
  assert(Math.abs(heel.right-standard.right)>.08);
  const guard=joints('tackle',0),tackle=joints('tackle',.42);
  assert(tackle.shoulder[1]<guard.shoulder[1]-.3&&tackle.shoulder[2]<guard.shoulder[2]-.3);
});
