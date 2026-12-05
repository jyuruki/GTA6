import test from 'node:test';
import assert from 'node:assert/strict';
import {geometry,nearest} from '../interior.js';
import {openFloor,clearLeg,routeToNode} from '../venue-routes.js';
import {routeMetres} from '../campus-network.js';
import {loadCampus} from '../venue-campus.js';
const atlas=(width,height)=>({width,height,getContext:()=>null});
const facilities={
  mall:{sections:2,maxArea:1550,maxDistance:300,actions:['book','apparel','arcade','shopping','meal','coffee','snack','groceries']},
  hospital:{sections:2,maxArea:600,maxDistance:150,actions:['treatment','coffee','meal']},
  police:{sections:2,maxArea:550,maxDistance:150,actions:['report']},
  grocery:{sections:1,maxArea:360,maxDistance:100,actions:['groceries','snack','drink','meal']},
  convenience:{sections:1,maxArea:135,maxDistance:55,actions:['snack','coffee','drink','meal']},
  gas:{sections:1,maxArea:160,maxDistance:55,actions:['fuel','till','coffee','drink']}
};
for(const [type,expected] of Object.entries(facilities)){
  test(type+' puts every public stop on a short walkable ground-floor route',async()=>{
    const venue={name:'Test '+type,type},campus=await loadCampus(venue);
    assert.equal(campus.sections.length,expected.sections);
    assert.deepEqual(campus.sections.map(s=>s.floor),Array(expected.sections).fill(1));
    let distance=0,area=0;
    const actions=new Set();
    for(const section of campus.sections){
      const room=section.build(geometry(false),atlas,venue);
      const [left,right,north,south]=room.bounds;
      area+=(right-left)*(south-north);
      const neighbors=campus.links.filter(l=>l.a===section.id||l.b===section.id).map(l=>l.a===section.id?l.b:l.a);
      assert.deepEqual(room.gates.map(g=>g.to),neighbors);
      assert.equal(room.tour.length,room.nodes.length);
      assert.deepEqual(new Set(room.tour.map(n=>n.zone)),new Set(room.nodes.map(n=>n.zone)));
      let p=section.id==='entry'?room.spawn:room.gates[0];
      for(const n of room.nodes){
        assert.ok(n.label&&n.zone&&n.focus);
        assert.equal(nearest(room,n),n,section.name+' / '+n.zone);
        if(n.action)actions.add(n.action);
      }
      for(const stop of [...room.tour,...room.gates]){
        assert.ok(openFloor(room,stop.x,stop.z),section.name+' / '+stop.label);
        const path=routeToNode(room,p,stop);
        assert.ok(path,section.name+' / '+stop.label);
        distance+=routeMetres(p,path);
        for(const q of path){
          assert.ok(clearLeg(room,p,q),section.name+' / '+stop.label+' obstructed');
          p=q;
        }
        assert.ok(Math.hypot(p.x-stop.x,p.z-stop.z)<.35,section.name+' / '+stop.label+' unreachable');
      }
    }
    assert.deepEqual(actions,new Set(expected.actions));
    assert.ok(area<expected.maxArea,type+' / '+area+' m²');
    assert.ok(distance<expected.maxDistance,type+' / '+distance+' m');
  });
}
