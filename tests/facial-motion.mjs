import test from 'node:test';
import assert from 'node:assert/strict';
import {actorGeometry,actorMovement,articulatePoint} from '../actor-model.js';
import {jointIndex,skinChild} from '../actor-skin.js';
import {eyeContact,facePerformance,eyeHeight} from '../facial-motion.js';
import {appearanceVariant} from '../human-appearance.js';
import {companyCast} from '../company-cast.js';
import {stageCrewConversation} from '../crew-conversation.js';
import {stageNeighbor} from '../neighborhood-ui.js';

const people=[
  {lead:'Lucia'},{lead:'Jason'},
  ...['Yvette','Gil','Lin','Andre','Sora','Emil','Paloma','Victor'].map(portrait=>({portrait})),
  ...Object.keys(companyCast).map(company=>({company}))
];
const distance=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]);
function local(v,state){
  const m=state.matrices,i=jointIndex[32]*16;
  const pos=articulatePoint(v,state);
  const x=pos[0]-m[i+12],y=pos[1]-m[i+13],z=pos[2]-m[i+14];
  return [i,i+4,i+8].map(k=>x*m[k]+y*m[k+1]+z*m[k+2]);
}

test('the shared shadow pose gives a close-up the same eyes, lids, lips and brow as the portrait rig',()=>{
  for(const identity of people){
    const p={...identity,pose:'talk',lips:.68,eyeContact:{yaw:.29,pitch:.029,distance:1.3}};
    const full=actorGeometry(p,true),shadow=actorGeometry(p,false);
    const motion=actorMovement(p,.96,shadow);
    const points=full.vertices.filter(v=>[37,38,47,48,49].includes(v[3]));
    for(const bone of [37,38,47,48,49]){
      assert(points.some(v=>v[3]===bone),full.key);
      const k=jointIndex[bone]*16;
      assert.equal(motion.matrices[k+15],1,full.key);
    }
    const rendered=points.map(v=>articulatePoint(v,motion));
    const portrait=actorMovement(p,.96,full);
    for(const [index,v] of points.entries()){
      assert(distance(rendered[index],articulatePoint(v,portrait))<1e-6,full.key);
      assert(distance(v,local(v,portrait))<.05);
    }
  }
});

test('jaw opening follows each voice level while the upper edge stays attached to the head',()=>{
  for(const identity of people){
    const p={...identity,pose:'talk'},mesh=actorGeometry(p);
    const mid=mesh.vertices.filter(v=>v[3]===38&&Math.abs(v[0])<1e-7).sort((a,b)=>b[1]-a[1]);
    const [top,,bottom]=mid;
    assert.equal(skinChild(top[4]),38);
    assert(!bottom[4]);
    let previous=0;
    for(let i=0;i<=12;i++){
      p.lips=i/12;
      const state=actorMovement(p,2.74,mesh);
      const a=local(top,state),b=local(bottom,state);
      const opening=a[1]-b[1];
      assert(distance(a,top)<.0001,mesh.key);
      assert(opening>previous,mesh.key+' '+opening);
      if(!i)assert(opening<.0012);
      previous=opening;
    }
    assert(previous>.009&&previous<.012,mesh.key+' '+previous);
    assert.equal(facePerformance({...p,lips:0},.4,0).speech,0);
    assert.equal(facePerformance({...p,lips:2},.4,0).speech,1);
  }
});

// Shoot along the head's local Z axis and compare the depth of the
// articulated lid with the projected iris and pupil.
function coverage(mesh,state,points){
  const tris=[];
  for(const f of mesh.faces){
    if(f.bone!==37)continue;
    const vertices=f.ids.map(k=>local(mesh.vertices[k],state));
    const [a,b,c]=vertices[0];
    for(let i=2;i<vertices.length;i++){
      const u=vertices[i-1],v=vertices[i];
      const x=u[0]-a,y=u[1]-b,X=v[0]-a,Y=v[1]-b;
      const det=x*Y-X*y;
      if(Math.abs(det)<1e-11)continue;
      tris.push({a,b,c,ux:Y/det,uy:-X/det,vx:-y/det,vy:x/det,uh:u[2]-c,vh:v[2]-c});
    }
  }
  return points.filter(point=>{
    const [x,y,z]=local(point,state);
    return tris.some(t=>{
      const u=(x-t.a)*t.ux+(y-t.b)*t.uy;
      const v=(x-t.a)*t.vx+(y-t.b)*t.vy;
      return u>=0&&v>=0&&u+v<=1&&t.c+t.uh*u+t.vh*v<z;
    });
  }).length;
}

test('both eyes stay open between blinks and the eyelids cover each iris on closure',()=>{
  for(const identity of people){
    const p={...identity,pose:'watch'};
    const mesh=actorGeometry(p),offset=appearanceVariant(p)*.87;
    const time=4.722-offset*1.86;
    for(const yaw of [-.36,0,.36]){
      p.eyeContact={yaw,pitch:yaw*.14,distance:1.1};
      for(const id of [47,48]){
        const points=mesh.vertices.filter(v=>v[3]===id);
        const open=coverage(mesh,actorMovement(p,time+.39,mesh),points);
        const shut=coverage(mesh,actorMovement(p,time,mesh),points);
        assert.equal(open,0,mesh.key+' '+id);
        assert.equal(shut,points.length,mesh.key+' '+id+' '+yaw);
      }
    }
  }
});

test('eyelines follow the listener through a reverse angle and allow for the slope of a street',()=>{
  const a={x:0,z:0,a:.32,lead:'Lucia'},b={x:0,z:-1.7,a:Math.PI,portrait:'Andre'};
  const target=eyeContact(a,b,p=>-.08*p.z);
  assert(Math.abs(target.yaw+.32)<1e-6&&target.pitch>.1);
  assert(eyeHeight(b)>eyeHeight(a));
  const frame={people:[]};
  stageCrewConversation(frame,{title:'Spare Keys',count:2,speaker:'Lucia'},{x:2,z:3,a:.44},0,1,()=>0);
  assert(Math.abs(frame.people[0].eyeContact.yaw+.32)<1e-6);
  assert(Math.abs(frame.people[1].eyeContact.yaw-.32)<1e-6);
  const neighbor={...b,id:8},live={people:[a,neighbor],cars:[]};
  stageNeighbor(live,{lead:true,actorId:8},{protagonist:'Lucia',player:a},{heightAt:()=>0},1,null,1.6);
  const [speaker,listener]=live.people.filter(p=>p.eyeContact);
  assert.equal(speaker.speaking,true);
  assert.equal(listener.speaking,false);
  assert(speaker.eyeContact.pitch>0&&listener.eyeContact.pitch<0);
  assert(!a.eyeContact&&!b.eyeContact);
});
