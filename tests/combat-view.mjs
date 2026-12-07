import test from 'node:test';
import assert from 'node:assert/strict';
import {projectStreetView,pickStreetFocus} from '../combat-view.js';

test('the portrait sight follows the actual camera, elevation and near clip',()=>{
  const cam={x:4,y:8,z:8,tx:4,ty:7.15,tz:0,fov:66};
  const project=projectStreetView(cam,.5,()=>6),subject={x:4,z:0};
  const torso=project(subject,1.15);
  assert(Math.abs(torso.x-.5)<1e-7&&Math.abs(torso.y-.5)<1e-7);
  assert(project({...subject,x:5},1.15).x>torso.x);
  assert(project(subject,1.75).y<torso.y);
  assert.equal(project({...subject,z:9},1.15),null);
});
test('touch selects a visible torso or feet and rejects a blocked or seated person',()=>{
  const screen={width:400,height:800};
  const project=(p,height)=>({x:p.screenX,y:.60-height*.08,depth:p.depth});
  const person={screenX:.54,depth:7},blocked={screenX:.54,depth:3,blocked:true},seated={screenX:.53,depth:1,seatFloor:0};
  const living=[blocked,seated,person];
  for(const y of [373,408,480]){
    assert.equal(pickStreetFocus(living,project,screen,216,y,p=>!p.blocked),person);
  }
  assert.equal(pickStreetFocus(living,project,screen,301,870,()=>true),null);
  person.incapacitated=true;
  assert.equal(pickStreetFocus(living,project,screen,216,465,p=>!p.blocked),person);
});
