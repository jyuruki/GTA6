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
  test(type+' walking circuit uses reciprocal physical gateways, continuous paths, and 10.5 km of distinct public trail',()=>{
    const campus=wildlifeCampus({type});
    const entrances=new Map();let length=0,stations=0,shortcuts=0;
    for(const [i,section] of campus.sections.entries()){
      const scene=section.build(geometry(false),image);
      assert.equal(scene.tour.length,new Set(scene.tour.map(p=>p.x+'|'+p.z)).size);
      entrances.set(section.id,scene.gates.map(g=>g.to));
      for(const gate of scene.gates){
        assert.ok(openFloor(scene,gate.x,gate.z),section.id+' '+gate.to);
        assert.ok(Number.isFinite(gate.a));assert.ok(gate.label);
        assert.ok(scene.walkPaths.some(line=>line.some(p=>dist(p,gate)<.00001)),section.id+' unattached gate to '+gate.to);
      }
      for(const n of scene.nodes){
        assert.ok(openFloor(scene,n.x,n.z),n.zone);
        assert.equal(nearest(scene,n),n);
        assert.ok(scene.tour.some(p=>dist(n,p)<.001),n.zone+' is absent from the full tour');
      }
      if(i){
        const entrance=scene.gates.find(g=>g.to===campus.sections[i-1].id);
        assert.ok(dist(scene.tour[0],entrance)<.001);
        const exit=scene.gates.find(g=>g.to===(campus.sections[i+1]?.id||'entry'));
        assert.ok(dist(scene.tour.at(-1),exit)<.001);
        const sectionLength=trailDistances(scene.tour);
        assert.ok(sectionLength>850&&sectionLength<1500,section.name+' local walk '+sectionLength);
        assert.ok(scene.nodes.length>=11);
        for(let j=1;j<scene.walkPaths.length;j++)walkLine(scene,scene.walkPaths[j],section.id+' shortcut '+j);
        shortcuts+=scene.walkPaths.length-1;
        const baseline=scene.faces.length;
        scene.animate(0,scene.tour[0]);assert.ok(scene.faces.length<baseline*.8,section.id+' geometry near entry');
        for(const n of scene.nodes.filter((_,j)=>j%2===0)){
          scene.animate(4,n);const before=new Map(scene.faces.map(f=>[f,f.ctr.slice()]));
          assert.equal(scene.present(n,2),n.message);scene.animate(4,n);
          // Perched macaws react through their animated necks/wings at the station and keep their feet on the perch.
          if(!n.label.includes('macaws'))assert.ok(scene.faces.some(f=>before.has(f)&&Math.hypot(f.ctr[0]-before.get(f)[0],f.ctr[2]-before.get(f)[2])>.3),n.zone+' responds to an exhibit cue');
        }
      }
      walkLine(scene,scene.tour,section.id);
      length+=trailDistances(scene.tour);stations+=scene.nodes.length;
    }
    for(const l of campus.links){assert.ok(entrances.get(l.a).includes(l.b));assert.ok(entrances.get(l.b).includes(l.a));}
    assert.ok(length>10500,'too short: '+length);assert.ok(stations>=120);assert.ok(shortcuts>=40);
    console.log(type+' public walk '+(length/1000).toFixed(3)+' km, '+Math.round(length/1.45/60)+' walking minutes, '+stations+' stops, '+shortcuts+' local shortcuts');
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
