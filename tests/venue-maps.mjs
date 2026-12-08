import test from 'node:test';
import assert from 'node:assert/strict';
import {buildStateWorld} from '../state-world.js';
import {hitVenue,layoutVenueMarkers,venueColors} from '../venue-symbols.js';

const world=buildStateWorld({box(){},cyl(){},quad(){},tri(){},water(){}}),{venues,bounds}=world;
const W=bounds.maxX-bounds.minX,H=bounds.maxZ-bounds.minZ;
function fullMap(w,h){return {w,h,k:Math.min((w-18)/W,(h-18)/H),cx:(bounds.minX+bounds.maxX)/2,cz:(bounds.minZ+bounds.maxZ)/2}}

test('every entrance has a separate selectable marker on the phone radar and atlas',()=>{
  for(const [w,h,r] of [[135,145,6.6],[142,132,6.6],[167,185,6.6],[330,315,9.7],[390,160,9.7],[208,130,9.7]]){
    const v=fullMap(w,h),markers=layoutVenueMarkers(venues,v,{radius:r,player:venues[2].parking});
    assert.equal(markers.length,17);
    for(const m of markers){
      assert.equal(hitVenue(markers,m.x,m.y),m.venue,m.venue.name);
      assert.ok(Math.abs((m.ax-w/2)/v.k+v.cx-m.venue.door.x)<1e-7);
      assert.ok(Math.abs((m.ay-h/2)/v.k+v.cz-m.venue.door.z)<1e-7);
      assert.ok(m.x>=r&&m.x<=w-r&&m.y>=r&&m.y<=h-r);
      for(const other of markers){if(other!==m)assert.ok(Math.hypot(m.x-other.x,m.y-other.y)>=2*r-.4,'overlap '+m.venue.id+' / '+other.venue.id+' on '+w+'×'+h)}
    }
    assert.equal(hitVenue(markers,0,0),null);
    for(const type of Object.keys(venueColors)){
      const filtered=layoutVenueMarkers(venues,v,{radius:r,filter:type});
      assert.deepEqual(filtered.map(q=>q.venue.id),venues.filter(q=>q.type===type).map(q=>q.id));
    }
  }
});

test('each street radar leads to the surveyed door and clears the player arrow',()=>{
  for(const v of venues){
    const {x:cx,z:cz}=v.parking,w=74,h=74;
    const at=layoutVenueMarkers(venues,{cx,cz,w,h,k:w/170},{radius:7,circular:true,player:v.parking});
    const marker=at.find(m=>m.venue===v);assert.ok(marker,v.name);
    assert.equal(hitVenue(at,marker.x,marker.y),v);
    assert.ok(Math.hypot(marker.x-w/2,marker.y-h/2)>=13.5,v.name);
  }
});

test('expanded venue grounds occupy clear, level land beyond traffic lanes and are reserved from new scenery',()=>{
  const hasCampus=venues.filter(v=>v.campus.length);assert.equal(hasCampus.length,8);
  for(const site of hasCampus){
    const c=Math.cos(site.a),s=Math.sin(site.a);
    const near=world.roads.filter(r=>Math.min(r.x1,r.x2)<site.x+235&&Math.max(r.x1,r.x2)>site.x-235&&Math.min(r.z1,r.z2)<site.z+235&&Math.max(r.z1,r.z2)>site.z-235);
    for(const lot of site.campus){
      for(let i=0;i<=8;i++)for(let j=0;j<=8;j++){
        const u=lot.u+(i/8-.5)*lot.w,v=site.half+lot.v+(j/8-.5)*lot.d;
        const x=site.x+u*c-v*s,z=site.z+u*s+v*c;
        assert.notEqual(world.terrain(x,z),'water',site.name);assert.ok(world.landHeightAt(x,z)<.035,site.name);
        assert.ok(site.reserved(x,z),site.name);
        for(const r of near){const dx=r.x2-r.x1,dz=r.z2-r.z1,t=Math.max(0,Math.min(1,((x-r.x1)*dx+(z-r.z1)*dz)/(dx*dx+dz*dz)));
          assert.ok(Math.hypot(x-r.x1-t*dx,z-r.z1-t*dz)>r.w/2+1,'occupied lane at '+site.id+'/'+lot.kind)}
      }
    }
  }
});
