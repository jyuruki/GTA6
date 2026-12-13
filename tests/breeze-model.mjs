import test from 'node:test';
import assert from 'node:assert/strict';
import source from '../studio-breeze.js';
import {studioMesh} from '../studio-mesh.js';
import {coachRig} from '../coach-light.js';
import {breezeLayout,breezeTurn,shutter} from '../breeze-model.js';
import {serviceDetail,transitMesh,visitTransitGroups,projectTransit} from '../transit-art.js';
import {register} from './coplanar.js';

const close=(a,b,eps=1e-8)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b);
const unit={x:5172.386,y:11.7,z:-7641.878,a:2.54,shuttle:true,kind:'bus',open:.57,travel:4876.798,steer:.71};
const details=[true,'street',false];

test('Breeze has three independent meshes with clear seams and efficient distance limits',()=>{
  let previous=Infinity;
  for(const [name,m] of Object.entries(source)){
    const planes=new Map();
    let faces=0,ambient=0;
    for(const {vertices,faces:polys,occlusion} of studioMesh(m)){
      for(const {ids,slot} of polys){
        assert.ok(m.palette[slot],slot);
        const [a,b,c,d]=ids.map(i=>vertices[i]);
        register(planes,a,b,c,name);
        if(d)register(planes,a,c,d,name);
        faces+=ids.length-2;
      }
      ambient+=occlusion?.filter(q=>q).length||0;
    }
    assert.ok(faces>500&&faces<previous/4,name+' '+faces);
    previous=faces;
    if(name!=='BreezeDistant')assert.ok(ambient>150);
  }
  assert.ok(previous<=1050);
  for(const [i,d] of [0,22,80].entries())for(const software of [false,true]){
    assert.equal(serviceDetail(unit,unit.x+d,unit.y+1,unit.z,software),details[i]);
  }
});

test('axle pivots, the turning column and independently moving panels agree in both renderers',()=>{
  for(const detail of details){
    const expected=[],slots=[];
    function add(p){
      const values=p.slice(0,3);
      for(const x of values)assert.ok(Number.isFinite(x));
      expected.push(values);
    }
    visitTransitGroups(unit,detail,(name,group,dz,dx=0,motion)=>{
      slots.push(group);
      const {a,x,y,z}=unit;
      const u=a+(motion?.turn||0),c=Math.cos(u),s=Math.sin(u);
      const shiftX=x+dx*Math.cos(a)-dz*Math.sin(a),shiftZ=z+dx*Math.sin(a)+dz*Math.cos(a);
      const angle=motion?.spin||0;
      const place=([l,h,b])=>{
        if(motion?.column)[l,h,b]=breezeTurn(motion)([l,h,b]);
        const forward=b*Math.cos(angle)+h*Math.sin(angle),rise=h*Math.cos(angle)-b*Math.sin(angle);
        return [shiftX+l*c-forward*s,y+(motion?.y||0)+rise,shiftZ+l*s+forward*c];
      };
      transitMesh({tri(p,q,r,color,mat,n,corners,light){
        assert.ok(/^#[a-f0-9]{6}$/.test(color));
        assert.ok(n.every(Number.isFinite)&&corners.every(n=>n.every(Number.isFinite)));
        if(light)assert.ok(light.every(x=>x>=.6&&x<=1));
        for(const point of [p,q,r])add(place(point));
      }},name,group,undefined,detail);
    });
    assert.deepEqual(slots,detail?Array.from({length:detail===true?9:8},(_,i)=>i):[0]);
    let index=0;
    function check(p){
      const q=expected[index++];
      for(let i=0;i<3;i++)close(p[i],q[i]);
    }
    projectTransit(unit,detail,([a,b,c,d])=>{
      check(a);check(b);check(c);
      if(d){check(a);check(c);check(d)}
    });
    assert.equal(index,expected.length);
  }
});

test('the wheels roll with distance, the plug doors extend before moving and the light stays inside',()=>{
  const {floor,radius,step,pop,travel}=breezeLayout;
  const wheel=[];
  visitTransitGroups({...unit,travel:radius*Math.PI/2},true,(name,g,dz,dx,m)=>{
    if(g>=4&&g<=7)wheel.push(m);
  });
  for(const [i,m] of wheel.entries()){
    const p=breezeTurn(m)([0,-radius,0]);
    close(p[1],radius);close(p[2],radius);
    assert.equal(m.turn>0,i<2);
  }
  const shut=shutter(0),ajar=shutter(.2),open=shutter(1);
  assert.deepEqual(shut,{lift:0,slide:0,tread:0});
  close(ajar.lift,pop);close(ajar.slide,0);
  close(open.tread,step);close(open.slide,travel);
  close(coachRig(unit).floor,unit.y+floor);
  close(coachRig(unit).width,breezeLayout.halfWidth);
  assert.ok(coachRig(unit).length<3.2);
});
