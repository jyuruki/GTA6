import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import galley from '../studio-galley.js';
import {cookingPose,cycleLength,methods,utensil} from '../galley-action.js';
import {kitchenFrame,kitchenModel,kitchenView,itemVisible} from '../galley-stage.js';
import {platter,add,dot,cross,transform} from '../galley-food.js';
import {actorGeometry,actorMovement,articulatePoint} from '../actor-model.js';
import {gripSocket} from '../driving-pose.js';
import {recipes} from '../kitchen.js';
import {studioMesh} from '../studio-mesh.js';

const len=v=>Math.hypot(...v);
const point=(p,v)=>add(p.pos,transform(p.basis,v.map((x,i)=>x*p.scale[i])));
const corners=key=>studioMesh(utensil(key)).flatMap(p=>p.vertices);
const names=recipes.map(r=>r.id);
test('Bayside has a complete, distinct set of servings with separate shells for the room and tacos',()=>{
  const art=readFileSync(new URL('../art/Bayline-galley.blend',import.meta.url));
  assert.ok(art.length>100000);
  assert.deepEqual(Object.keys(methods),names);
  assert.equal(Object.keys(galley).length,57);
  const meals=new Set();
  for(const id of names){
    const items=platter(id);
    assert.ok(items.length>=10&&items[0].model==='Stoneware');
    assert.equal(methods[id].length,3);
    meals.add(items.map(p=>p.model).join('/'));
    for(const item of items){
      for(const v of corners(item.model)){
        const [x,y,z]=point(item,v);
        assert.ok(Math.hypot(x,z)<.172&&y>=-.001&&y<.16,id+' '+item.model);
      }
    }
  }
  assert.equal(meals.size,12);
  assert.equal(platter('tacos').filter(p=>p.model==='TacoShell').length,3);
  assert.ok(corners('Shell').some(v=>v[0]>6));
});
test('local hands stay locked to the bent turner, bowl, pan and other tools for the entire cycle',()=>{
  for(const lead of ['Lucia','Jason']){
    const mesh=actorGeometry({lead,pose:'idle',outfit:'coast'},true);
    const fingers=mesh.vertices.filter(v=>v[3]>=39&&v[3]<=46);
    for(const id of names)for(let step=0;step<=3;step++)for(let sample=0;sample<17;sample++){
      const f=cookingPose(id,step,sample*cycleLength(step)/17,lead);
      const posture=actorMovement(f.person,f.time,mesh),hands=f.person.cooking;
      for(let i=0;i<2;i++){
        const grip=articulatePoint([...gripSocket(mesh,i?1:-1),39+i],posture);
        assert.ok(len(add(grip,hands[i].point,-1))<.000001,id+' '+step);
        assert.ok(dot(cross(hands[i].x,hands[i].y),hands[i].z)>.99999);
      }
      for(const v of fingers){
        const [,y,z]=articulatePoint(v,posture);
        if(z<-.233)assert.ok(y>f.table+.002,id+' '+step+' counter');
      }
      for(const tool of f.items){
        const m=utensil(tool.model)?.meta;
        if(!m?.grip||tool.model==='Creamer'||tool.model==='PepperMill')continue;
        const socket=m.seat||[0,m.grip,0];
        assert.ok(len(add(point(tool,socket),hands[1].point,-1))<.0002,tool.model);
      }
    }
  }
});
test('turner, folds, tosses, grill and scraper stay above their work surfaces',()=>{
  const pieces=new Map();
  for(const id of names)for(let step=0;step<3;step++)for(let k=0;k<67;k++){
    const f=cookingPose(id,step,k*cycleLength(step)*2/67);
    const pan=f.items.find(o=>o.model==='Skillet');
    if(!pan&&f.station!=='board')continue;
    for(const item of f.items){
      const {model,pos,scale,basis}=item;
      if(['Skillet','Board','PinchBowl'].includes(model)||item.opacity!=null)continue;
      const [x,y,z]=add(pos,pan?pan.pos:f.work,-1);
      if(Math.hypot(x,z)>(pan?.26:.226))continue;
      if(!pieces.has(model))pieces.set(model,corners(model));
      const [i,j,l]=basis;
      for(const v of pieces.get(model)){
        const a=scale[0]*v[0],b=scale[1]*v[1],c=scale[2]*v[2];
        const h=y+i[1]*a+j[1]*b+l[1]*c;
        if(h<(pan?.01755:.03055))assert.fail([id,step,k,model,h,'under work surface'].join(' '));
        if(pan&&h<.071){
          const r=Math.hypot(x+i[0]*a+j[0]*b+l[0]*c,z+i[2]*a+j[2]*b+l[2]*c);
          if(r>.129+.65*(h-.018))assert.fail([id,step,k,model,r,'through rim'].join(' '));
        }
      }
    }
  }
});
test('each of the three cameras frames a different view of every action and finished dish',()=>{
  const sources=new Set();
  for(const id of names)for(let step=0;step<4;step++){
    const views=new Set();
    for(let angle=0;angle<3;angle++){
      const f=kitchenFrame(id,step,.874,'Jason','coast',angle,.41);
      views.add(f.eye.join('/'));
      for(const obj of [...f.room,...f.items]){
        assert.ok(obj.source&&obj.pos.every(Number.isFinite));
        assert.ok(dot(cross(obj.basis[0],obj.basis[1]),obj.basis[2])>.99999);
        sources.add(obj.source);
      }
      for(const aspect of [1.45,1.85,2.1]){
        const view=kitchenView(f,aspect);
        const focus=add(f.work,f.eye,-1);
        assert.ok(dot(view.forward,focus)>view.near);
        assert.ok(view.matrix.every(Number.isFinite));
        const vessel=f.items.find(o=>['Stoneware','Skillet','Board','BlueBowl'].includes(o.model));
        assert.ok(itemVisible(vessel,view));
      }
    }
    assert.equal(views.size,3);
  }
  for(const source of sources)for(const part of kitchenModel(source)){
    assert.ok(part.faces.length>0);
    for(const face of part.faces)assert.ok(face.rgb.every(Number.isFinite)&&face.n.every(Number.isFinite));
  }
});
