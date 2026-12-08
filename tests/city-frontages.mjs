import assert from 'node:assert/strict';
import test from 'node:test';
import {buildStateWorld} from '../state-world.js';
import {buildWorld} from '../world.js';
import {createCollisionWorld} from '../physics.js';

const sink={quad(){},tri(){},box(){},cyl(){},water(){},material(){}};
const state=buildStateWorld(sink),infill=state.blocks.filter(b=>b.frontage);
const radius=(b,p)=>Math.hypot(b.x-p.x,b.z-p.z);
const place=(world,id)=>world.places.find(p=>p.id===id);

test('city infill develops street and port districts while preserving public parcels, parking and road surfaces',()=>{
  assert(infill.length>1800);
  for(const id of ['downtown','cuba','vice','port','bayside','vicemedical']){
    assert(infill.filter(b=>radius(b,place(state,id))<200).length>=25,id);
  }
  for(const b of infill){
    const c=Math.cos(b.a),s=Math.sin(b.a);
    for(const ix of [-.5,.5])for(const iz of [-.5,.5]){
      const x=b.x+c*b.w*ix-s*b.d*iz,z=b.z+s*b.w*ix+c*b.d*iz;
      assert.notEqual(state.terrain(x,z),'water');assert(!state.venueReserved(x,z,0));
    }
    for(const bay of state.parkingBays){
      const dx=bay.x-b.x,dz=bay.z-b.z;
      assert(Math.abs(dx*c+dz*s)>b.w/2+1.2||Math.abs(dz*c-dx*s)>b.d/2+1.2,bay.id);
    }
  }
  const spatial=createCollisionWorld(state);
  for(const b of infill.filter((_,i)=>i%67===0))assert(spatial.hit(b,.2),'solid building footprint');
  // Sample the actual surfaces on both sides of every carriageway near the port.
  const port=place(state,'port');
  for(const r of state.roads){
    const dx=r.x2-r.x1,dz=r.z2-r.z1,n=Math.hypot(dx,dz);
    for(let t=0;t<=n;t+=11){
      const p={x:r.x1+dx*t/n,z:r.z1+dz*t/n};if(radius(p,port)>225)continue;
      for(const side of [-1,1]){
        const x=p.x-dz/n*side*r.w*.4,z=p.z+dx/n*side*r.w*.4;
        assert(!infill.some(b=>Math.abs((x-b.x)*Math.cos(b.a)+(z-b.z)*Math.sin(b.a))<b.w/2&&Math.abs((z-b.z)*Math.cos(b.a)-(x-b.x)*Math.sin(b.a))<b.d/2));
      }
    }
  }
});
test('shopfront residents keep individual positions on clear pavement and draw only around the player',()=>{
  const point=place(state,'cuba'),spatial=createCollisionWorld(state),trails=new Map();
  for(let t=0;t<45;t+=2){
    const people=state.venuePeopleAt(t,point).filter(p=>p.id.startsWith('frontage/'));
    assert(people.length>2&&people.length<25);
    for(const p of people){
      assert(radius(point,p)<110);assert(!spatial.hit(p,.24),p.id);
      if(!trails.has(p.id))trails.set(p.id,{p,range:0});
      const item=trails.get(p.id);item.range=Math.max(item.range,radius(item.p,p));
    }
  }
  assert([...trails.values()].every(t=>t.range>3));
  assert.equal(state.venuePeopleAt(0,place(state,'kalaga-summit')).filter(p=>p.id.startsWith('frontage/')).length,0);
  const campaign=buildWorld(sink);
  assert(campaign.blocks.filter(b=>b.frontage&&radius(b,place(campaign,'gellhorn'))<100).length>9);
});
