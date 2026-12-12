import assert from 'node:assert/strict';
import test from 'node:test';
import {roadSpec,motorCatalog,carSpec} from '../motor-catalog.js';
import {driverCamera,seatedActors,seatedMotion,visitDashboard,cabinDimensions} from '../vehicle-cabin.js';
import {steeringColumn,turnSteeringWheel,assembleMotor,roadDials} from '../studio-motor.js';
import {createRoadPose} from '../surface-pose.js';
import {actorGeometry,actorMovement,articulatePoint} from '../actor-model.js';
import {gripSocket,steeringTarget} from '../driving-pose.js';

const services=[{style:'taxi'},{style:'police'},...['parcel','swat','ambulance'].map(livery=>({style:'van',livery}))];
const actors=[...motorCatalog.map(({name,style})=>({model:name,style})),...services];
const world={heightAt:(x,z)=>.116*x-.182*z};
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));

test('coachbuilt vehicles retain the right livery, moving parts and lights at each range',()=>{
  for(const v of services){
    const spec=roadSpec(v);
    assert.equal(carSpec(v),undefined);
    assert.equal(spec.equipment,v.style==='police'?'patrol':v.livery||v.style);
    const sizes=[];
    for(const lod of [false,'far']){
      const tags=new Set(),keys=new Set();
      assembleMotor({tri(a,b,c,color,mat){
        assert.match(color,/^#[0-9a-f]{6}$/i);
        tags.add(mat);
        const key=[a,b,c].map(p=>p.map(x=>Math.round(10000*x)).join('/')).sort().join('|');
        assert(!keys.has(key),'doubled service face '+key);
        keys.add(key);
      }},spec,undefined,lod);
      for(const mat of [1,4,19,23,24,31,...(lod?[2]:[21,34,38,39])])assert(tags.has(mat),String(mat));
      const strobe=v.style==='police'||v.livery==='ambulance'||v.livery==='swat';
      for(const mat of [6,7])assert.equal(tags.has(mat),strobe);
      sizes.push(keys.size);
    }
    assert(sizes[1]<sizes[0]*.05);
  }
});

test('on sloped streets each driver rotates with their steering column',()=>{
  for(const def of actors){
    const spec=roadSpec(def);
    for(const crewLead of ['Lucia','Jason']){
      const car={...def,x:7,z:18,a:.885,crewLead,companion:crewLead==='Lucia'?'Jason':'Lucia',
        occupied:true,roll:.07,bodyPitch:.117};
      const grade=createRoadPose(world)(car),cam=driverCamera(car,world,{},0,16/9);
      const eye=[cam.x,cam.y,cam.z];
      const {seatX,seatY,seatZ}=cabinDimensions(car.style);
      assert(cam.driverView&&cam.fov>60&&cam.roll!==0);
      assert.equal(driverCamera(car,world,{reducedMotion:true}).roll,0);
      assert.equal(driverCamera(car,world,{},.14,.5).fov,84);
      for(const turn of [-1,-.75,-.5,-.25,0,.25,.5,.75,1]){
        const [p,other]=seatedActors(car,eye,grade,turn,3,true);
        assert.equal(p.wheelView,true);
        assert(!other.wheelView);
        const mesh=actorGeometry(p,true);
        const motion=seatedMotion(p,actorMovement(p,3,mesh));
        const column=steeringColumn(spec,turn*.52);
        for(const sign of [-1,1]){
          const bone=sign<0?16:17;
          const grip=articulatePoint([...gripSocket(mesh,sign),bone],motion);
          const [x,y,z]=steeringTarget({...p,steer:0},sign);
          const [u,h,w]=turnSteeringWheel(x+seatX,y+seatY,z+seatZ,column);
          const expected=p.seatBasis.vector([u-seatX,h-seatY,w-seatZ]);
          const gap=distance(grip,expected);
          assert(gap<.005,crewLead+' '+spec.shell+' '+turn+' '+sign+' missed by '+gap);
        }
      }
    }
  }
});

test('the speed matches the HUD in both directions and dial work is limited to the driver view',()=>{
  const v={...actors[0],occupied:true,x:8,z:12,a:.889};
  const road=createRoadPose(world);
  const draw=cam=>{
    const tris=[];
    visitDashboard({cam,cars:[v]},road,(a,b,c,col,mat)=>{
      assert([...a,...b,...c].every(Number.isFinite));
      assert.equal(mat,4);
      tris.push([a,b,c]);
    });
    return tris;
  };
  assert.deepEqual(draw({}),[]);
  const cam=driverCamera(v,world,{});
  for(let n=-60;n<=60;n+=.125){
    v.speed=n;
    assert.equal(roadDials(v).mph,Math.round(Math.round(Math.abs(n)*3.6)*.621371));
  }
  v.speed=0;v.fuel=.88;
  const idle=draw(cam);
  assert(idle.length>30);
  v.speed=-42;
  const reverse=draw(cam);
  assert(reverse.length>idle.length);
  v.speed=42;
  assert.equal(roadDials(v).mph,94);
  assert.deepEqual(draw(cam),reverse);
  v.fuel=0;
  assert.notDeepEqual(draw(cam),reverse);
  v.occupied=false;
  assert.deepEqual(draw(cam),[]);
});
