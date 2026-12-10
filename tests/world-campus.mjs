import test from 'node:test';
import assert from 'node:assert/strict';
import {buildVenueSites} from '../venue-sites.js';
import {campusPassage} from '../world-campus.js';
import {loadCampus} from '../venue-campus.js';
import {geometry} from '../interior.js';
import {createCollisionWorld} from '../physics.js';

const blocks=[],g={box(){},tri(){},quad(){},cyl(){}};
const {venues}=buildVenueSites(g,blocks,[]);
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z,(a.y||0)-(b.y||0));
const atlas=(width,height)=>({width,height,getContext:()=>null});
const footInside=(p,b,r=0)=>{
  const dx=p.x-b.x,dz=p.z-b.z,c=Math.cos(b.a),s=Math.sin(b.a);
  return Math.abs(c*dx+s*dz)<b.w/2+r&&Math.abs(-s*dx+c*dz)<b.d/2+r;
};

test('every public scene occupies a distinct measured world floorplate with reversible poses',async()=>{
  const checked=new Set();
  for(const venue of venues){
    const campus=await loadCampus(venue);
    assert.deepEqual(campus.sections.map(q=>q.id),venue.footprints.map(q=>q.id));
    for(const room of venue.footprints){
      for(const p of [{x:0,z:0,y:0,a:.3},{x:room.bounds[1],z:room.bounds[2],a:-2.2,y:1.78}]){
        const again=room.toLocal(room.toWorld(p));
        assert(gap(again,p)<1e-8);assert(Math.abs(again.a-p.a)<1e-8);
      }
      // All levels are horizontal and independent; adjoining wings share no volume.
      for(const other of venue.footprints){
        if(other===room||other.floor!==room.floor)continue;
        assert(Math.abs(other.cu-room.cu)>(other.w+room.w)/2-.7||Math.abs(other.cv-room.cv)>(other.d+room.d)/2-.7,venue.id+'/'+room.id+'/'+other.id);
      }
      if(!checked.has(venue.type)){
        const def=campus.sections.find(q=>q.id===room.id),scene=def.build(geometry(false),atlas,venue);
        for(let i=0;i<4;i++)assert(Math.abs(scene.bounds[i]-room.bounds[i])<.02,venue.id+'/'+room.id+' bounds');
        for(const gate of scene.gates||[]){const sample=room.gates.get(gate.to);assert(sample&&gap(sample,gate)<.02,venue.id+'/'+room.id+' gate '+gate.to)}
      }
    }
    checked.add(venue.type);
    const lobby=venue.sectionsById.get('entry');
    assert(gap(lobby.toWorld(venue.entryLocal),venue.threshold)<1e-8);
    assert.equal(venue.entryLocal.z,lobby.bounds[3]);
    // In particular, remove the former solid object in the centre of the zoo gate.
    for(const forward of [-.6,-.18,0,.18,.60]){
      const p=lobby.toWorld({...venue.entryLocal,z:venue.entryLocal.z+forward});
      assert(!blocks.some(b=>footInside(p,b,.24)),venue.id+' blocked threshold');
    }
  }
});
test('all public halls share short, level door-to-door connections in both directions',async()=>{
  for(const venue of venues){
    const campus=await loadCampus(venue);
    assert.equal(venue.links.length,campus.links.length,venue.id);
    const farthest=Math.max(...venue.footprints.flatMap(room=>room.outline.map(p=>gap(venue.threshold,p))));
    assert(farthest<=({zoo:425,aquarium:280}[venue.type]||132),venue.id+' farthest corner '+farthest);
    assert(venue.footprints.every(p=>p.floor===0));
    for(const {a:from,b:to} of campus.links){
      const a=venue.sectionsById.get(from),b=venue.sectionsById.get(to);
      const ga=a.gates.get(to),gb=b.gates.get(from);
      const path=campusPassage(venue,from,ga,to,gb),reverse=campusPassage(venue,to,gb,from,ga).reverse();
      assert(path.length>=2);
      assert.equal(path.length,reverse.length);
      for(let i=0;i<path.length;i++){assert(gap(path[i],reverse[i])<.001);assert.equal(path[i].y,0)}
      assert(gap(path[0],a.toWorld(ga))<.001&&gap(path.at(-1),b.toWorld(gb))<.001);
      const metres=path.slice(1).reduce((sum,p,i)=>sum+gap(p,path[i]),0);
      assert(metres<7,venue.id+' empty passage '+metres+' m');
    }
  }
});

test('all public footprints and connecting paths stay on level land clear of traffic and collision geometry',async()=>{
  const {buildStateWorld}=await import('../state-world.js');
  const world=buildStateWorld({...g,water(){},material(){}});
  const collision=createCollisionWorld(world);
  for(const venue of world.venues){
    const front=venue.footprints[0];
    for(const link of venue.links){
      if(!link.points.every(p=>p.y===0))continue;
      for(let i=1;i<link.points.length;i++){
        const a=link.points[i-1],b=link.points[i],steps=Math.max(1,Math.ceil(gap(a,b)/.45));
        for(let j=0;j<=steps;j++){
          const t=j/steps,p={x:a.x+t*(b.x-a.x),z:a.z+t*(b.z-a.z)};
          assert(!collision.hit(p,.32),venue.id+' obstructed wing passage '+link.a+'/'+link.b);
          const q=front.toLocal(p);
          assert(q.z<front.bounds[3]||Math.abs(q.x-venue.entryLocal.x)>2.3,venue.id+' covered passage crosses street entrance');
        }
      }
    }
  }

  for(const venue of world.venues)for(const room of venue.footprints.filter(q=>q.floor===0)){
    const [l,r,n,s]=room.bounds;
    for(let i=0;i<=8;i++)for(let j=0;j<=8;j++){
      const p=room.toWorld({x:l+(r-l)*i/8,z:n+(s-n)*j/8});
      assert.notEqual(world.terrain(p.x,p.z),'water',venue.id+'/'+room.id);
      assert(world.landHeightAt(p.x,p.z)<.035&&venue.reserved(p.x,p.z),venue.id+'/'+room.id);
    }
    for(const road of world.roads){
      const a=room.toLocal({x:road.x1,z:road.z1}),b=room.toLocal({x:road.x2,z:road.z2}),gap=road.w/2+.75;
      let from=0,to=1,intersects=true;
      for(const [start,end,min,max] of [[a.x,b.x,l-gap,r+gap],[a.z,b.z,n-gap,s+gap]]){
        const d=end-start;
        if(Math.abs(d)<1e-8){if(start<min||start>max){intersects=false;break}continue}
        const u=(min-start)/d,v=(max-start)/d;from=Math.max(from,Math.min(u,v));to=Math.min(to,Math.max(u,v));
        if(from>to){intersects=false;break}
      }
      assert(!intersects,venue.id+'/'+room.id+' touches a traffic lane');
    }
  }
});
