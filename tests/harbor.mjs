import test from 'node:test';
import assert from 'node:assert/strict';
import {actorGeometry,actorMovement,articulatePoint} from '../actor-model.js';
import {seatedActors} from '../vehicle-cabin.js';
import {motorCatalog} from '../motor-catalog.js';
import {gripSocket,steeringTarget} from '../driving-pose.js';
import {craftPose,craftPoint,deckMotion,helmCamera,onDeck} from '../harbor-motion.js';
import {visitAirSupport,indications,visitInstruments,assembleHarbor} from '../harbor-models.js';
import library from '../studio-harbor.js';
import {studioMesh} from '../studio-mesh.js';
import {cameraRight} from '../look-controls.js';
import {getSoftwareVehicleGeometry} from '../render.js';

const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const norm=v=>Math.hypot(...v);
const diff=(a,b)=>norm(sub(a,b));
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
const base={x:7,y:0,z:38,a:.61,occupied:true};
const count=(style,far)=>{
  let n=0;
  assembleHarbor({tri(){n++}},style,'#b33627',far);
  return n;
};
test('the six Blender hulls preserve their span, reject coincident faces and stay within level budgets',()=>{
  assert.ok(JSON.stringify(library).length<105000);
  for(const [name,limit,far] of [['Gull18',3500,190],['Skipper',5200,545],['Pipit',2600,300]]){
    const forms=[name,name+'Lo'].map(key=>{
      const edges=new Set(),coords=[[],[],[]];
      const parts=studioMesh(library[key]);
      assert.ok(parts.length);
      for(const {vertices,faces} of parts){
        for(const p of vertices)p.forEach((x,i)=>coords[i].push(x));
        for(const {ids,slot} of faces){
          assert.match(library[key].palette[slot],/^#[a-f\d]{6}$/i);
          for(let j=1;j+1<ids.length;j++){
            const pts=[vertices[ids[0]],vertices[ids[j]],vertices[ids[j+1]]];
            const [a,b,c]=pts;
            assert.ok(norm(cross(sub(b,a),sub(c,a)))>1e-8,key+' degenerate triangle');
            const sorted=pts.map(p=>p.join(',')).sort().join(';');
            assert.ok(!edges.has(sorted),key+' repeated triangle');
            edges.add(sorted);
          }
        }
      }
      return {n:edges.size,range:coords.map(x=>Math.max(...x)-Math.min(...x))};
    });
    assert.ok(forms[0].n<limit&&forms[1].n<far);
    assert.ok(forms[0].n>forms[1].n*6);
    for(const i of [0,2])assert.ok(Math.abs(forms[0].range[i]/forms[1].range[i]-1)<.01);
  }
  for(const style of ['boat','plane','seaplane']){
    const raw=getSoftwareVehicleGeometry(style,'#287e86');
    assert.equal(raw.length,count(style,false)*30);
    for(let i=0;i<raw.length;i++)assert.ok(Number.isFinite(raw[i]));
    const tags=new Set(raw.filter((v,i)=>i%10===9));
    assert.ok(tags.has(38),'separate glazing batch');assert.equal(tags.has(20),style!=='boat');
  }
});

test('both leads reach each wheel and yoke across the steering range',()=>{
  const surface={height:0,pitch:0,bank:0};
  for(const lead of ['Lucia','Jason']){
    const people=motorCatalog.map(({style,name})=>{
      const v={...base,crewLead:lead,style,model:name};
      return seatedActors(v,[0,14,0],surface)[0];
    });
    for(const style of ['boat','seaplane'])people.push(onDeck({...base,style},{lead,pose:'helm'},0));
    for(const p of people){
      const mesh=actorGeometry(p,true);
      for(const turn of [-1,-.5,0,.5,1]){
        p.steer=turn;
        const motion=actorMovement(p,2.5+turn,mesh);
        for(const side of [0,1]){
          const s=side?1:-1;
          const hand=articulatePoint([...gripSocket(mesh,s),(p.rim?.road?39:16)+side],motion);
          const gap=diff(hand,steeringTarget(p,s));
          assert.ok(gap<.017,lead+' seat '+p.y+' turn '+turn+' gap '+gap);
          const joint=mesh.pivots[16+side];
          const point=i=>articulatePoint([...joint,i+side],motion);
          assert.ok(diff(point(12),point(16))<1e-5);
        }
      }
    }
  }
});

test('crew, cockpit and hull share the same origin and bank in the water and aloft',()=>{
  for(const style of ['boat','seaplane']){
    for(const t of [0,.12,2.9,18.2]){
      const v={...base,style,a:-.41,bank:Math.sin(t)*.48,pitch:.12,y:style==='boat'?0:t};
      const frame={time:t},q=craftPose(v,frame),c=Math.cos(v.a),s=Math.sin(v.a);
      const cam=helmCamera(v,frame);
      assert.ok(cam.helm&&Math.abs(cam.roll)<=cam.overscan);
      const stable=helmCamera(v,{...frame,reducedMotion:true});
      assert.equal(Math.abs(stable.roll),0);
      const forward=sub([cam.tx,cam.ty,cam.tz],[cam.x,cam.y,cam.z]);
      const f=forward.map(x=>x/norm(forward)),right=cameraRight(f,0,cam.roll);
      assert.ok(Math.abs(norm(right)-1)<1e-7);
      assert.ok(Math.abs(right.reduce((sum,n,i)=>sum+n*f[i],0))<1e-7);
      for(const [i,pose] of ['helm','sit','line'].entries()){
        const p=onDeck(v,{lead:i?'Jason':'Lucia',pose},i),a=p.a;
        const {x,y,z,yaw}=p.carrier;
        const mesh=actorGeometry(p,true),motion=actorMovement(p,t,mesh),ride=deckMotion(p,motion,frame);
        for(const point of mesh.vertices.filter((_,n)=>n%207===0)){
          const [u,h,d]=articulatePoint(point,motion),cc=Math.cos(yaw),ss=Math.sin(yaw);
          const [xx,yy,zz]=craftPoint(q,x+cc*u-ss*d,y+h,z+ss*u+cc*d);
          const expected=[v.x+c*xx-s*zz,q.y+yy,v.z+s*xx+c*zz];
          const [rx,ry,rz]=articulatePoint(point,ride);
          const actual=[p.x+Math.cos(a)*rx-Math.sin(a)*rz,p.seatFloor+p.y+ry,p.z+Math.sin(a)*rx+Math.cos(a)*rz];
          assert.ok(diff(expected,actual)<1e-5,'rider moved away from the seat');
        }
      }
    }
  }
});

test('a throttle change cannot rewind the propeller or advance it twice in one frame',()=>{
  const craft={...base,style:'seaplane',speed:6};
  let t=1000;
  for(let i=0;i<9;i++)craftPose(craft,{time:t+=1/60});
  const before=craftPose(craft,{time:t});
  craft.speed=39;
  assert.equal(craftPose(craft,{time:t}).spin,before.spin);
  const after=craftPose(craft,{time:t+=1/60});
  assert.ok(after.spin>before.spin&&after.spin-before.spin<.4);
  craft.occupied=false;
  const start=craftPose(craft,{time:t+=1/60});
  assert.ok(start.spin>after.spin);
  for(let i=0;i<300;i++)craftPose(craft,{time:t+=1/60});
  const then=craftPose(craft,{time:t}).spin;
  assert.ok(Math.abs(craftPose(craft,{time:t+.04}).spin-then)<.0001);
});

test('changing altitude and bank moves the pointers, and distant gauges add no geometry',()=>{
  const craft={...base,style:'seaplane',speed:16};
  const frame={time:2,cars:[craft]};
  function draw(eye){
    const faces=[];
    visitInstruments(frame,eye,(a,b,c)=>faces.push(...a,...b,...c));
    return faces;
  }
  const eye=[craft.x,2,craft.z];
  const parked=draw(eye),values=indications(craft);
  assert.ok(parked.length&&parked.every(Number.isFinite));
  assert.equal(draw([0,0,0]).length,0);
  Object.assign(craft,{bank:.4,y:36,pitch:.14,climbRate:8,helmTurn:.76});
  const high=indications(craft);
  for(const i of [1,2,4,5,7])assert.notEqual(values[i],high[i]);
  assert.equal(draw(eye).length,0);
  assert.equal(draw([craft.x,37,craft.z]).length,parked.length);
});

test('rotor detail has hysteresis across the threshold and never shares coordinates between craft',()=>{
  const u={...base,base:{x:1000,y:0,z:0},roll:.16,rotor:.35};
  const count=d=>{
    let n=0;
    visitAirSupport([u],[u.x+d,u.y,u.z],()=>n++);
    return n;
  };
  const high=count(10);
  assert.equal(count(60),high);
  const low=count(72);
  assert.ok(low<high/6);
  assert.equal(count(57),low);
  assert.equal(count(49),high);
  assert.equal(count(380),0);
  const list=[];
  visitAirSupport([u,{...u,x:u.x+25}],[u.x,u.y,u.z],(a,b,c)=>list.push(a,b,c));
  assert.ok(list.slice(0,high*3).every(p=>p[0]<u.x+8));
  assert.ok(list.slice(high*3).every(p=>p[0]>u.x+16));
});

test('off-screen aircraft and landing pads emit no geometry',()=>{
  const craft={...base,base:{...base},roll:.1,rotor:0};
  const visible=[];
  let n=0;
  visitAirSupport([craft],[0,1,0],()=>n++,(x,y,z,r)=>{visible.push(r);return false});
  assert.equal(n,0);
  assert.deepEqual(visible,[6.4,7.6]);
});
