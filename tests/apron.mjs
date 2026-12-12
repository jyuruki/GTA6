import test from 'node:test';
import assert from 'node:assert/strict';
import {statSync} from 'node:fs';
import {studioMesh} from '../studio-mesh.js';
import library from '../studio-ramp.js';
import {groundService,visitRamp,projectRamp,rampMesh} from '../apron-models.js';
import {terminalCurb,entranceFraction} from '../apron-passengers.js';
import {geometry} from '../interior.js';
import {airportCampus} from '../airport-campus.js';
import {openFloor} from '../venue-routes.js';
import {actorGeometry,actorMovement,articulatePoint} from '../actor-model.js';

const f={at:(x,z,a)=>({x,z,a})};
const place={x:0,z:0,a:0,threshold:{x:0,z:15.3},fore:15,footprints:[
  {id:'concourse-a',cv:69},{id:'concourse-b',cv:109}
]};
const roofs=[],blocks=[];
groundService({...f,block:(...b)=>blocks.push(b),pole(){},rainRoof:(...r)=>roofs.push(r)},place);
const fleet=name=>place.ramp.filter(p=>p.model===name);
const mounted=(t,player={x:0,z:-12},simTime)=>{
  const parts=[];
  visitRamp(place,[0,1.63,15],{player,time:t,simTime},()=>true,false,(p,level,a)=>parts.push({...p,a}));
  return parts;
};
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' != '+b);

test('The ramp is built from eight reusable Blender meshes, including its signs and door leaves',()=>{
  assert.equal(Object.keys(library).length,8);
  assert(statSync(new URL('../studio-ramp.js',import.meta.url)).size<155000);
  for(const [name,m] of Object.entries(library)){
    const surfaces=new Set();
    for(const {vertices,faces} of studioMesh(m)){
      for(const {ids,slot} of faces){
        assert(m.palette[slot]);
        const poly=ids.map(i=>vertices[i]);
        const key=poly.map(v=>v.join(',')).sort().join('|');
        assert(!surfaces.has(key),'duplicate '+name+' '+slot);
        surfaces.add(key);
        for(let i=1;i<poly.length-1;i++){
          const u=poly[i].map((v,j)=>v-poly[0][j]);
          const v=poly[i+1].map((w,j)=>w-poly[0][j]);
          const n=u.map((x,j)=>x*v[(j+1)%3]-v[j]*u[(j+1)%3]);
          assert(Math.hypot(...n)>1e-10,'collapsed '+name+' '+slot);
        }
      }
    }
  }
});

test('All four tractor trains sit on the apron with engaged tow bars and room between the bodies',()=>{
  assert.equal(fleet('Plover').length,4);
  assert.equal(fleet('Roller').length,12);
  assert.equal(fleet('Skyway').length,4);
  assert.equal(fleet('CheckedBags').length,10);
  for(const name of ['Plover','Roller']){
    const points=studioMesh(library[name]).flatMap(v=>v.vertices);
    near(Math.min(...points.map(p=>p[1])),0);
  }
  for(const tug of fleet('Plover')){
    const trailers=fleet('Roller').filter(c=>c.x===tug.x&&Math.abs(c.z-tug.z)<9);
    assert.equal(trailers.length,3);
    let pin=tug.z+library.Plover.meta.socket;
    for(const trailer of trailers){
      near(pin,trailer.z+library.Roller.meta.tongue);
      near(trailer.y,tug.y);
      near(tug.y,.078);
      assert(blocks.some(([x,z,w,d])=>x===trailer.x&&z===trailer.z&&w>=1.4&&d>=1.68));
      pin=trailer.z+library.Roller.meta.socket;
    }
  }
  assert.equal(roofs.length,23);
  for(let i=-19;i<19;i+=.19){
    assert(roofs.some(([x,y,z,w,d])=>Math.abs(x-i)<w*.5&&Math.abs(z-12.6)<d*.5&&y>4));
  }
});

test('The tower sweep clears the mast, repeats every five seconds and respects pause',()=>{
  const blade=time=>mounted(time).find(p=>p.model==='Sweep');
  near(blade(0).a,blade(5).a);
  near(blade(1.25).a,Math.PI*.5);
  near(blade(2.7).a,mounted(83.69,undefined,2.7).find(p=>p.model==='Sweep').a);
  const highest=Math.max(...studioMesh(library.Lookout).flatMap(q=>q.vertices
    .filter(([x,y,z])=>Math.hypot(x,z)>.34).map(p=>p[1])));
  assert(highest+fleet('Lookout')[0].y<blade(0).y);
  assert.equal(mounted(0).filter(p=>p.model==='AutoDoor').length,2);
  for(const z of [14,15.3,16.5])for(const leaf of mounted(1,{x:1,z}).filter(p=>p.leaf)){
    assert(Math.abs(leaf.x)-.8>1.6);
  }
  for(const leaf of mounted(1).filter(p=>p.leaf))near(Math.abs(leaf.x),.801);
});

test('Even rotating and sliding components stay inside the culling volumes in both renderers',()=>{
  const seen=new Set();
  for(const part of mounted(1.54,{x:1,z:15})){
    const key=part.model+part.dye;
    let count=0;
    projectRamp(part,2,part.a,(vertices,color,material)=>{
      for(const [x,y,z] of vertices){
        assert(Math.hypot(x-part.cx,y-part.cy,z-part.cz)<part.r,part.model);
      }
      count+=vertices.length-2;
    });
    if(seen.has(key))continue;
    seen.add(key);
    let triangles=0;
    rampMesh({tri(){triangles++}},part,2);
    assert.equal(triangles,count);
  }
  const reject=()=>assert.fail('invisible stand');
  visitRamp(place,[0,1.51,7],{},()=>false,false,reject);
  visitRamp(place,[0,1.51,7],{},()=>true,true,reject,()=>true);
  visitRamp(place,[3600,1.51,7],{},()=>true,false,reject);
});

test('Street visitors enter on separate paths with their cases and come back to the curb',()=>{
  const hall=airportCampus().sections[0].build(geometry(false,true),
    (width,height)=>({width,height,getContext:()=>null}));
  const reached=new Set(),returned=new Set(),prior=new Map();
  let samples=0;
  for(let i=0;i<=1200;i++){
    const time=i/10,people=[];
    terminalCurb(f,place,time,people);
    const gap=entranceFraction(place,{people},[20,1.6,-16])*library.AutoDoor.meta.stroke;
    for(const p of people.filter(p=>p.curbTraveller)){
      const prev=prior.get(p.id);
      if(prev)assert(Math.hypot(prev.x-p.x,prev.z-p.z)<.133);
      prior.set(p.id,p);
      if(p.z>19.62)reached.add(p.id);
      if(p.z<9.15&&reached.has(p.id))returned.add(p.id);
      if(p.z>15.59)assert(openFloor(hall,-p.x,26-p.z));
      if(Math.abs(p.z-15)>1.57)continue;
      const g=actorGeometry(p,true),m=actorMovement(p,time,g);
      const c=Math.cos(p.a),s=Math.sin(p.a);
      for(const vertex of g.vertices){
        if(vertex[3]!==36)continue;
        const [x,,z]=articulatePoint(vertex,m);
        const u=p.x+x*c-z*s,v=p.z+x*s+z*c;
        if(Math.abs(v-14.981)<.082){
          assert(Math.abs(u)+.10<gap);
          samples++;
        }
        if(Math.abs(v-15)<.32)assert(Math.abs(u)<1.53);
      }
    }
  }
  assert.equal(returned.size,2);
  assert(samples>100);
});
