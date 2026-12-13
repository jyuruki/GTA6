import {test} from 'node:test';
import assert from 'node:assert/strict';
import {statSync} from 'node:fs';
import {actorMovement,actorGeometry,articulatePoint} from '../actor-model.js';
import {cameraRight} from '../look-controls.js';
import {windowSeats} from '../airport-passengers.js';
import {flightViews,flightCamera,updateFlight} from '../flight-board.js';
import {flightSpace,setFlightFrame,ticketCheck} from '../flight-art.js';
import {seatPoint,cabinPlan,interiorMesh} from '../tern-interior.js';
import {ternRig,ternFill} from '../tern-light.js';
import library from '../studio-cabin.js';
import {studioMesh} from '../studio-mesh.js';

const cruise={x:7048,y:450,z:-5927,a:.71,bank:.46,pitch:.13,time:40,phase:'Cruise'};
const error=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));

test('Tern seats, bay and bulkhead share three levels of indexed Blender geometry and occlusion',()=>{
  assert(statSync(new URL('../studio-cabin.js',import.meta.url)).size<36*1024);
  assert.deepEqual(Object.keys(library).sort(),['TernBay','TernBulkhead','TernChair']);
  for(const model of Object.values(library)){
    const decoded=studioMesh(model);
    assert.deepEqual(decoded.map(d=>d.bone),[0,1,2]);
    for(const {vertices,faces,occlusion} of decoded){
      assert.equal(occlusion.length,vertices.length);
      assert(occlusion.some(x=>x>1));
      for(const {ids,slot} of faces){
        assert.equal(new Set(ids).size,ids.length);
        assert([3,4].includes(ids.length)&&ids.every(i=>vertices[i]?.every(Number.isFinite)));
        assert(model.palette[slot]);
      }
    }
  }
  const counts=[];
  for(let level=0;level<3;level++){
    let n=0;
    const g={tri(a,b,c,color,material,u,v,light){
      assert(light.every(f=>f>0&&f<=1));
      n++;
    }};
    interiorMesh(g,{kind:'row',level});
    counts.push(n);
  }
  assert(counts[0]<counts[1]&&counts[1]<counts[2]&&counts[2]<6200);
});

test('Both leads keep their reserved seat and outfit through a turn without sharing a seat with another traveller',()=>{
  const coords=new Set();
  for(const seat of windowSeats){
    for(const lead of ['Lucia','Jason'])for(const view of [2,4]){
      const j={seat,unit:cruise},frame={cam:flightCamera(j,view,2.2)};
      setFlightFrame(frame,j,lead,7);
      const people=frame.people;
      assert.equal(people.length,13);
      assert.equal(new Set(people.map(p=>p.seat)).size,13);
      assert.equal(people.filter(p=>windowSeats.includes(p.seat)).length,1);
      const main=people.find(p=>p.lead===lead);
      assert.equal(main.outfit,7);
      assert.equal(main.seat,seat);
      assert.equal(main.ternTicket,true);
      for(const p of people){
        const [x,z]=seatPoint(p.seat);
        assert.deepEqual(p.seatPoint,[x,1.598,z-.052]);
        assert(error(flightSpace(cruise)(p.seatPoint),[p.x,p.seatFloor,p.z])<1e-9);
      }
      coords.add(main.seatPoint.join(','));
    }
  }
  assert.equal(coords.size,windowSeats.length);
  const j={seat:'5C',unit:cruise};
  const frame={};
  for(const view of [4,0,1,3]){
    frame.cam=flightCamera(j,view);
    setFlightFrame(frame,j,'Lucia',0);
    assert.equal(frame.people.length,view===4?13:0);
  }
  assert.deepEqual(flightViews,['Chase','Window','Cabin','Flyby','Passenger']);
  const labels={};
  for(let i=0;i<flightViews.length;i++){
    updateFlight({...j,clock:45,finish:69},i,(key,value)=>labels[key]=value,{style:{}});
    assert.equal(labels.rideView,flightViews[(i+1)%flightViews.length]+' view');
  }
});

test('Window trim and aft rows stay visible on wide screens',()=>{
  for(const seat of windowSeats)for(const software of [true,false]){
    const [,z]=seatPoint(seat);
    const j={seat,unit:cruise};
    const window=cabinPlan(flightCamera(j,1,2.2),software);
    assert.deepEqual(window.map(p=>p.z),[z-1,z,z+1]);
    assert(window.every(p=>p.kind==='window'&&p.side===Math.sign(seatPoint(seat)[0])));
    const aft=cabinPlan(flightCamera(j,4,2.2),software);
    for(let i=z;i<5;i++)assert(aft.some(p=>p.kind==='row'&&p.z===i));
    assert(aft.some(p=>p.kind==='back'));
  }
});

test('The cabin cameras stay level relative to the plane throughout a bank and flare',()=>{
  for(const view of [1,2,4])for(const seat of ['5C','2A'])for(const time of [3,40]){
    let reference;
    for(const pitch of [-.106,0,.152])for(const bank of [-.635,-.269,0,.31,.635])for(const a of [0,.7,2.6,-.28,-1.34]){
      const unit={...cruise,a,bank,pitch,time},cam=flightCamera({seat,unit},view,.56);
      const v=[cam.tx-cam.x,cam.ty-cam.y,cam.tz-cam.z],len=Math.hypot(...v);
      const right=cameraRight(v.map(d=>d/len),0,cam.roll),rig=ternRig(unit);
      const local=rig.fromWorld(...right);
      reference??=local;
      assert(error(local,reference)<1e-9);
      assert(Math.abs(local[1])<1e-9);
      assert(Math.abs(Math.sin(cam.roll))<=cam.overscan);
      assert(error(flightSpace(unit)(cam.local.eye),[cam.x,cam.y,cam.z])<1e-9);
      const face=flightSpace(unit)([.79,2.79,-1]);
      const dim=ternFill(rig,face,right,0),bright=ternFill(rig,face,right,1);
      assert(dim.weight===1&&dim.power>0&&bright.power>dim.power);
    }
  }
});

test('The four card readers keep both hands on the pass throughout the lift and descent',()=>{
  for(const lead of ['Lucia','Jason']){
    for(const time of [0,1.6,1.95,2.33,3.42,6.97,7.44,10.4,14.6,23.8,46.18,90,128,173]){
      const j={seat:'2A',unit:{...cruise,time}},frame={cam:flightCamera({seat:'2A',unit:{...cruise,time}},4)};
      setFlightFrame(frame,j,lead,0);
      const readers=frame.people.filter(p=>p.ternTicket);
      assert.equal(readers.length,4);
      for(const p of readers){
        const mesh=actorGeometry(p,true),m=actorMovement(p,time,mesh);
        if(p.lead)assert.equal(p.reading,ticketCheck(time));
        assert(p.reading>=0&&p.reading<=1);
        for(let s=0;s<2;s++){
          const edge=articulatePoint([s?.101:-.101,-.014,-.014,36],m);
          const hand=articulatePoint([...mesh.pivots[41+s],41+s],m);
          assert(error(edge,hand)<1e-5);
        }
      }
    }
  }
});
