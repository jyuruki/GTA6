import {test} from 'node:test';
import assert from 'node:assert/strict';
import meshes from '../studio-transit.js';
import {projectTransit} from '../transit-art.js';
import {coachPoint} from '../transit-cabin.js';
import {coachRig,coachOf,coachFill,fixture,placeInCoach} from '../coach-light.js';

const unit=kind=>({kind,x:0,y:0,z:0,a:0,open:0});
const close=(a,b,tolerance=1e-8)=>assert.ok(Math.abs(a-b)<tolerance,a+' differs from '+b);

test('the saloon lights follow the two diffusers in each Blender model',()=>{
  for(const kind of ['rail','bus']){
    const v=unit(kind),r=coachRig(v),vertices=[];
    const lens=meshes[kind==='rail'?'Rail':'Bus'].palette.light;
    projectTransit(v,true,(points,color,mat)=>{
      if(mat===4&&color===lens&&points.every(([x,y])=>Math.abs(x)<1&&y-r.floor>2))
        vertices.push(...points);
    });
    assert.equal(vertices.length,48);
    for(const [x,y,z] of vertices){
      close(Math.abs(Math.abs(x)-fixture.side),fixture.halfWidth);
      close(Math.abs(y-r.floor-fixture.height),.0195);
      close(Math.abs(z),r.length-fixture.inset);
    }
    assert.equal(new Set(vertices.map(([x])=>Math.sign(x))).size,2);
  }
});

test('a rider keeps the same soft light across a turn and a change in altitude',()=>{
  for(const kind of ['rail','bus']){
    const v=unit(kind),r=coachRig(v),hero={id:'passenger'};
    assert.equal(placeInCoach(hero,v),hero);
    assert.equal(coachOf({...hero}),null);
    assert.equal(JSON.stringify(hero),'{"id":"passenger"}');
    const up=[0,1,0],sample=(x,y,z,n=up,day=0)=>{
      const p=coachPoint(v,x,z);
      return coachFill(r,[p.x,r.floor+y,p.z],n,day);
    };
    const night=sample(.76,1.23,1.26,[1,0,0]);
    assert.ok(night.power>.45&&night.weight===1);
    assert.ok(sample(.76,1.23,1.26,[1,0,0],1).power>night.power);
    assert.ok(sample(.743,1.63,0).power>sample(0,1.63,0).power);
    for(let i=0;i<=80;i++){
      Object.assign(v,{x:6893.254+i*4.3,z:5419.552-i*3.9,a:.0883*i,y:18+i*.25});
      assert.equal(coachOf(hero),r);
      close(r.floor,v.y+(kind==='rail'?.606:.326));
      close(sample(.76,1.23,1.26,[Math.cos(v.a),0,Math.sin(v.a)]).power,night.power);
      close(sample(r.width-.078,1.2,0).weight,.5);
      for(const p of [[r.width,1,0],[-r.width,1,0],[0,-.06,0],[0,2.35,0],
                       [0,1,r.length],[0,1,-r.length],[2.8,1,0]])assert.equal(sample(...p),null);
    }
  }
});
