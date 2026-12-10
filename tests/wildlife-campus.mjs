import assert from 'node:assert/strict';
import test from 'node:test';
import {wildlifeCampus} from '../wildlife-campus.js';
import {geometry,move,nearest} from '../interior.js';
import {openFloor} from '../venue-routes.js';
import {trailDistances} from '../wildlife-trails.js';

const image=(width,height)=>({width,height});
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function walkLine(scene,line,name){
  let p={...line[0]};
  assert.ok(openFloor(scene,p.x,p.z),name+' begins on closed ground');
  for(const target of line.slice(1)){
    const len=dist(p,target),steps=Math.ceil(len/.67)||1,dx=(target.x-p.x)/steps,dz=(target.z-p.z)/steps;
    for(let i=0;i<steps;i++)move(scene,p,dx,dz);
    assert.ok(dist(p,target)<.001,name+' blocked near '+JSON.stringify(target)+' reached '+JSON.stringify(p));
  }
}
for(const type of ['zoo','aquarium']){
  test(type+' provides large, connected habitats with a public loop and separate service lanes',()=>{
    const campus=wildlifeCampus({type}),entrances=new Map(),species=new Set();
    let length=0,stops=0,depth=0;
    assert.equal(campus.sections.length,3);
    for(const [i,section] of campus.sections.entries()){
      const scene=section.build(geometry(false),image),[l,r,n,s]=scene.bounds;
      const localWalk=trailDistances(scene.tour);
      if(i)assert.ok((r-l)*(s-n) >= (type==='zoo'?24000:9000),section.id+' has room for real habitats');depth+=s-n;
      assert.equal(scene.tour.length,new Set(scene.tour.map(p=>p.x+'|'+p.z)).size);
      entrances.set(section.id,scene.gates.map(g=>g.to));
      for(const gate of scene.gates){
        assert.ok(openFloor(scene,gate.x,gate.z),section.id+' '+gate.to);
        assert.ok(Number.isFinite(gate.a));assert.ok(gate.label);
        assert.ok(Math.min(gate.z-n,s-gate.z)<.5,section.id+' meets the adjoining plot');
        assert.ok(scene.walkPaths.some(line=>line.some(p=>dist(p,gate)<.00001)),section.id+' unattached gate to '+gate.to);
      }
      for(const stop of scene.nodes){
        assert.ok(openFloor(scene,stop.x,stop.z),stop.zone);assert.equal(nearest(scene,stop),stop);
        assert.ok(scene.tour.some(p=>dist(stop,p)<.001),stop.zone+' missing from tour');
        assert.ok(stop.message.length>32&&Number.isFinite(stop.focus.y));
      }
      for(const line of scene.walkPaths)walkLine(scene,line,section.id);
      for(const [j,p] of scene.tour.slice(1).entries())assert.ok(dist(p,scene.tour[j])<70,section.id+' disconnected walk');
      if(i){
        const back=scene.gates.find(g=>g.to===campus.sections[i-1].id);
        assert.ok(dist(scene.tour[0],back)<.001);
        const next=campus.sections[i+1];
        if(next)assert.ok(dist(scene.tour.at(-1),scene.gates.find(g=>g.to===next.id))<.001);
        assert.equal(scene.nodes.length,11);assert.ok(localWalk>(type==='zoo'?230:150));
        assert.ok(scene.publicLoop.length>10);walkLine(scene,scene.publicLoop,section.id+' complete loop');
        assert.ok(dist(scene.publicLoop[0],scene.publicLoop.at(-1))<.001);
        for(const zone of scene.serviceZones){
          assert.equal(zone.access,'staff');
          assert.equal(openFloor(scene,zone.x,zone.z),false,'guests cannot enter life support or keeper lanes');
        }
        for(const [,kind] of section.animals)species.add(kind);
        for(const stop of scene.nodes.filter((_,j)=>j%2===0)){
          scene.animate(4,stop);const before=scene.faces.map(f=>f.ctr.slice());
          assert.equal(scene.present(stop,2),stop.message);scene.animate(4,stop);
          assert.ok(scene.faces.some((f,j)=>Math.hypot(f.ctr[0]-before[j][0],f.ctr[2]-before[j][2])>(stop.label.includes('macaws')?.001:.3)),stop.zone+' reacts to a keeper cue');
        }
      }
      if(type==='zoo'){
        assert.equal(scene.sky,'zoo');
        // No roof spans the walkway at eye height or above it on either public trail.
        for(const p of scene.tour.filter(p=>p.kind==='exhibit'||p.name)){
          const overhead=scene.walls.filter(f=>f.ctr[1]>2.5&&Math.abs(f.n[1])>.8&&f.pts.every(v=>v[1]>2.5));
          assert.ok(!overhead.some(f=>Math.min(...f.pts.map(v=>v[0]))<p.x&&Math.max(...f.pts.map(v=>v[0]))>p.x&&
            Math.min(...f.pts.map(v=>v[2]))<p.z&&Math.max(...f.pts.map(v=>v[2]))>p.z),p.name+' stays outdoors');
        }
      }
      length+=localWalk;stops+=scene.nodes.length;
    }
    for(const link of campus.links){assert.ok(entrances.get(link.a).includes(link.b));assert.ok(entrances.get(link.b).includes(link.a));}
    assert.equal(species.size,12,'distinct species beyond the entry exhibits');
    assert.ok(depth>(type==='zoo'?400:260)&&length>(type==='zoo'?500:350));assert.equal(stops,type==='zoo'?24:27);
  });
}

test('preview texture factories and real scene factories have isolated bounded caches',async()=>{
  const {signage,wildlifeTextures}=await import('../wildlife-venues.js');
  const preview=(width,height)=>({width,height,preview:true}),actual=(width,height)=>({width,height,actual:true});
  const a=signage(preview,'Cypress Slough','Field station',false,'#aaaaaa');
  const b=signage(actual,'Cypress Slough','Field station',false,'#aaaaaa');
  assert.equal(a.preview,true);assert.equal(b.actual,true);assert.notEqual(a,b);
  for(let i=0;i<55;i++)signage(actual,'Stop '+i,'Habitat',false,'#deddb5');
  assert.ok(wildlifeTextures(actual).size<=40);assert.equal(wildlifeTextures(preview).size,1);
});

test('additional modeled species animate local joints independently of root rotation',async()=>{
  const {placeAnimal}=await import('../wildlife-models.js');
  for(const kind of ['rhino','ibex','okapi','capybara','tapir','otter','pelican','penguin','macaw','hammerhead','sardine','eel','seahorse','nautilus','horseshoe']){
    const g=geometry(false),anim=placeAnimal(g,kind,{x:0,z:0,y:0,phase:.32});
    const vertices=[...new Set(g.faces.flatMap(f=>f.pts))];
    const distance3=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
    const before=vertices.map(v=>distance3(v,vertices[0]));
    anim(1.3);
    assert.ok(vertices.some((v,i)=>Math.abs(distance3(v,vertices[0])-before[i])>.0006),kind);
  }
});
