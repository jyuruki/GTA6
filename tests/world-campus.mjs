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
test('walking passages join the exact same pair of gates in either direction and neighborhood shops use level corridors',()=>{
  for(const venue of venues)for(const link of venue.links){
    const a=venue.sectionsById.get(link.a),b=venue.sectionsById.get(link.b);
    const ga=a.gates.get(link.b),gb=b.gates.get(link.a);
    const path=campusPassage(venue,a.id,ga,b.id,gb),back=campusPassage(venue,b.id,gb,a.id,ga).reverse();
    assert.equal(path.length,back.length);
    for(let i=0;i<path.length;i++)assert(gap(path[i],back[i])<.001);
    assert(gap(path[0],a.toWorld(ga))<.001&&gap(path.at(-1),b.toWorld(gb))<.001);
    if(venue.type==='grocery'||venue.type==='convenience'){
      assert(path.every(p=>p.y===0),venue.id+'/'+link.a+' climbs above shop');
      // Every section of the open-air/covered aisle clears all neighboring walls.
      for(let i=2;i<path.length-1;i++){
        const start=path[i-1],end=path[i],steps=Math.ceil(gap(start,end)/1.5);
        for(let j=1;j<steps;j++){
          const p={x:start.x+(end.x-start.x)*j/steps,z:start.z+(end.z-start.z)*j/steps};
          for(const room of venue.footprints){
            const q=room.toLocal(p),[l,r,n,s]=room.bounds;
            assert(q.x<l-1.5||q.x>r+1.5||q.z<n-1.5||q.z>s+1.5,'clear shop aisle '+venue.id+'/'+room.id);
          }
        }
      }
    }
    for(let i=1;i<path.length;i++)if(path[i].y!==path[i-1].y)assert(Math.hypot(path[i].x-path[i-1].x,path[i].z-path[i-1].z)<.001,'lift stays in its shaft');
  }
});

test('surface floorplates stay on level land and clear every traffic lane, including distant park yards',async()=>{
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
