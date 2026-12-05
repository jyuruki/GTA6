import test from 'node:test';
import assert from 'node:assert/strict';
import {geometry,nearest} from '../interior.js';
import {openFloor,clearLeg,routeToNode} from '../venue-routes.js';
import {routeMetres} from '../campus-network.js';
import {careCampus} from '../care-campus.js';
import {mallCampus} from '../mall-campus.js';
const atlas=(width,height)=>({width,height,getContext:()=>null});

for(const type of ['mall','hospital','police']){
  test(type+' campus has a connected four-level tour through fitted, collision-walkable public suites',()=>{
    const venue={name:'Leonida '+type,type,area:'Leonida'},campus=type==='mall'?mallCampus(venue):careCampus(venue);
    let distance=0,previous=null,entrances=0;
    assert.equal(campus.sections[0].id,'entry');
    assert.equal(new Set(campus.sections.map(s=>s.floor)).size,4);
    for(const [i,section] of campus.sections.entries()){
      const room=section.build(geometry(false),atlas,venue),next=campus.sections[i+1]?.id;
      const links=campus.links.filter(l=>l.a===section.id||l.b===section.id).map(l=>l.a===section.id?l.b:l.a);
      assert.deepEqual(room.gates.map(g=>g.to).sort(),links.sort());
      const starting=previous?room.gates.find(g=>g.to===previous):room.spawn;
      let p=starting;
      for(const n of [...room.gates,...room.nodes,...room.tour])assert.ok(openFloor(room,n.x,n.z),section.name+' / '+(n.zone||n.name||n.label));
      for(const g of room.gates){
        const route=routeToNode(room,starting,g);
        assert.ok(route,section.name+' disconnected gate to '+g.to);
      }
      for(const n of room.nodes){
        assert.ok(n.zone&&n.focus&&n.label);
        assert.equal(nearest(room,n),n,section.name+' / '+n.zone+' nearest prompt');
      }
      if(i){
        entrances+=room.nodes.length-1;
        assert.ok(room.walkPaths?.length>13);
        for(const path of room.walkPaths)for(let n=1;n<path.length;n++){
          assert.ok(clearLeg(room,path[n-1],path[n]),section.id+' blocked public lane '+JSON.stringify([path[n-1],path[n]]));
        }
      }
      const targets=[...room.tour];
      if(next)targets.push(room.gates.find(g=>g.to===next));
      for(const target of targets){
        const route=routeToNode(room,p,target);
        assert.ok(route,section.name+' / '+(target.name||target.label));
        const meters=routeMetres(p,route);
        for(const q of route){
          assert.ok(clearLeg(room,p,q),section.name+' obstructed tour leg');
          p=q;
        }
        distance+=meters;
      }
      previous=section.id;
    }
    assert.equal(entrances,type==='mall'?96:144);
    assert.ok(distance>=10400&&distance<=12000,type+' / '+distance+' m');
  });
}
