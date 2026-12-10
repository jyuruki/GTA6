import assert from 'node:assert/strict';
import test from 'node:test';
import {actorGeometry,actorMovement,articulatePoint} from '../actor-model.js';

const actor={x:1.2,z:-2.4,color:'#9d614f'};
function sample(p,time=1){
  const mesh=actorGeometry(p),m=actorMovement(p,time,mesh);
  return mesh.vertices.map(v=>articulatePoint(v,m));
}
function difference(a,b){return Math.max(...a.map((p,i)=>Math.hypot(...p.map((v,k)=>v-b[i][k]))))}
test('boarding, ejection, and recovery meet in matching full-body poses',()=>{
  const pose=(name,t)=>sample({...actor,pose:name,actionT:t});
  assert(difference(pose('drive',0),pose('eject',0))<1e-6);
  assert(difference(pose('drive',0),pose('board',1))<1e-6);
  assert(difference(pose('idle',0),pose('board',0))<1e-6);
  assert(difference(pose('idle',0),pose('rise',1))<1e-5);
  assert(difference(pose('eject',1),pose('down',1))<.035);
  assert(difference(pose('down',1),pose('rise',0))<.035);
  assert(difference(pose('pull',.2),pose('pull',.68))>.3);
  for(const name of ['board','rise','eject','pull']){
    let prior=pose(name,0);
    for(let t=.025;t<1.001;t+=.025){
      const current=pose(name,t);
      assert(current.every(p=>p.every(Number.isFinite)));
      assert(difference(current,prior)<.21,name+' stepped at '+t);
      assert(Math.min(...current.map(p=>p[1]))>-.10,name+' went below ground at '+t);
      prior=current;
    }
  }
});
test('articulated gait flexes knees and elbows independently and keeps a shoe planted',()=>{
  const p={...actor,walk:1.45};
  const mesh=actorGeometry(p),m=actorMovement(p,1,mesh);
  for(const [lower,upper] of [[14,10],[17,13]]){
    const a=mesh.vertices.find(v=>v[3]===lower&&v[1]<(lower===14?.2:.98));
    assert(a);const lowerPoint=articulatePoint(a,m),rigid=articulatePoint([a[0],a[1],a[2],upper],m);
    assert(Math.hypot(...lowerPoint.map((n,k)=>n-rigid[k]))>.012);
  }
  for(let phase=.12;phase<7;phase+=.38){
    p.walk=phase;const stance=actorMovement(p,phase,mesh);
    const sole=Math.min(...mesh.soles.map(v=>articulatePoint(v,stance)[1]));
    assert(Math.abs(sole-.024)<.001);
  }
});

test('foot combat and handling a parcel use distinct visible work and recovery poses',()=>{
  const samples=(name,t)=>sample({...actor,pose:name,actionT:t});
  assert(difference(samples('punch',.37),samples('punch',1))>.3);
  assert(difference(samples('aim',0),samples('fire',.25))>.05);
  assert(difference(samples('aim',0),samples('reload',.5))>.18);
  assert(difference(samples('hit',.48),samples('block',0))>.12);
  assert(difference(samples('drive',0),samples('unboard',0))<1e-6);
  assert(difference(samples('idle',0),samples('unboard',1))<1e-5);
  const parcel={...actor,carryParcel:true};
  assert.equal(actorGeometry(parcel),actorGeometry({...actor,pose:'carry'}));
  assert.notEqual(actorGeometry(parcel),actorGeometry({...parcel,pose:'fire'}));
  assert.equal(actorGeometry({...parcel,swimming:true}),actorGeometry(actor));
});

test('street attacks follow distinct arcs, reach different heights, and plant the supporting shoe',()=>{
  const subject={...actor,lead:'Lucia'};
  const grounded={jab:.34,cross:.41,hook:.48,bodyshot:.43,uppercut:.54,shove:.43,frontkick:.56,stomp:.58};
  function pose(name,t){
    const p={...subject,pose:name,actionT:t},mesh=actorGeometry(p),motion=actorMovement(p,0,mesh);
    const sample=(x,y,z,bone)=>articulatePoint([x,y,z,bone],motion);
    return {left:sample(-.235,.838,-.033,16),right:sample(.235,.838,-.033,17),toe:sample(.123,.06,-.15,35),
      soles:[34,35].map(bone=>Math.min(...mesh.soles.filter(v=>v[3]===bone).map(v=>articulatePoint(v,motion)[1])))};
  }
  const frames=Object.fromEntries(Object.entries(grounded).map(([move,t])=>[move,pose(move,t)]));
  assert(frames.jab.left[2]<-.69&&frames.jab.right[2]>-.55);
  assert(frames.cross.right[2]<-.64&&frames.cross.left[2]>-.5);
  assert(frames.hook.left[0]>frames.jab.left[0]+.13);
  assert(frames.uppercut.right[1]>1.65&&frames.bodyshot.right[1]<1.11);
  assert(frames.shove.left[2]<-.75&&Math.abs(frames.shove.left[2]-frames.shove.right[2])<.035);
  assert(frames.frontkick.toe[1]>.87&&frames.frontkick.toe[2]<-.65);
  assert(pose('stomp',.29).soles[1]>frames.stomp.soles[1]+.29);
  assert(frames.stomp.soles[1]<.23&&frames.stomp.toe[2]<-.32);
  for(const name of Object.keys(grounded))for(let i=0;i<=20;i++){
    const p=pose(name,i/20);
    assert(p.left.every(Number.isFinite)&&p.right.every(Number.isFinite));
    assert(Math.abs(Math.min(...p.soles)-.014)<.001,'planting during '+name);
  }
});

test('new impact and collapse clips articulate independently, ending in the grounded pose',()=>{
  const p=(pose,t)=>sample({...actor,pose,actionT:t});
  assert(difference(p('hitFace',.26),p('hitBody',.26))>.28);
  assert(difference(p('stagger',.23),p('stagger',.61))>.40);
  assert(difference(p('collapse',0),p('idle',0))<1e-5);
  assert(difference(p('collapse',1),p('down',1))<.03);
  assert(Math.max(...p('collapse',1).map(v=>v[1]))<.85);
});
test('profile selection survives movement, gives shared shirts distinct heads, and bounds distant geometry',()=>{
  const p={role:'guest',color:'#7c9996',id:'guest-0',x:4,z:3};
  assert.equal(actorGeometry(p),actorGeometry({...p,x:65,z:-43}));
  const variants=new Set(Array.from({length:32},(_,i)=>actorGeometry({...p,id:'guest-'+i})));
  assert.equal(variants.size,4);
  assert(new Set(Array.from(variants,g=>Math.max(...g.vertices.filter(v=>v[3]===32).map(v=>v[0])).toFixed(4))).size>=3);
  const far=actorGeometry(p,false),near=actorGeometry(p,true);
  assert(far.faces.length<near.faces.length*.49);
  for(const clenched of ['cross','uppercut','stomp'])assert.equal(actorGeometry({...p,pose:clenched}),actorGeometry({...p,pose:'jab'}));
});

test('aim and fire lower the muzzle towards a prone target and elevate it for a high aim',()=>{
  for(const pose of ['aim','fire']){
    function muzzle(aimPitch){
      const p={...actor,pose,aimPitch,actionT:.14},mesh=actorGeometry(p),motion=actorMovement(p,0,mesh);
      const slide=mesh.faces.filter(f=>f.bone===36&&f.color==='#303b40').flatMap(f=>f.ids).map(id=>mesh.vertices[id]);
      assert(slide.length>0);
      const near=Math.max(...slide.map(v=>v[1])),far=Math.min(...slide.map(v=>v[1]));
      const average=height=>{
        const points=slide.filter(v=>Math.abs(v[1]-height)<.0001).map(v=>articulatePoint(v,motion));
        return points[0].map((_,i)=>points.reduce((sum,p)=>sum+p[i],0)/points.length);
      };
      const a=average(near),b=average(far);
      return {height:b[1],angle:Math.atan2(b[1]-a[1],Math.hypot(b[0]-a[0],b[2]-a[2]))};
    }
    const low=muzzle(-1.02),level=muzzle(0),high=muzzle(.65);
    assert(low.height<level.height-.32&&low.angle<level.angle-.75);
    assert(high.height>level.height+.19&&high.angle>level.angle+.41);
    const nadir=muzzle(-Math.PI/2),zenith=muzzle(Math.PI/2);
    assert(nadir.angle<low.angle&&zenith.angle>high.angle);
    assert.deepEqual(muzzle(-2),nadir);assert.deepEqual(muzzle(2),zenith);
    assert.deepEqual(muzzle(undefined),level);
  }
});

test('both hands stay on the weapon through walking, sprinting and steep aim angles',()=>{
  const error=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
  for(const lead of ['Jason','Lucia'])for(const weapon of ['sidearm','revolver','moreland','compact','carbine','marksman','launcher']){
    for(const pose of ['carryArms','aim','fire'])for(const aimPitch of [-Math.PI/2,-.8,0,.8,Math.PI/2]){
      const p={lead,weapon,pose,aimPitch,speed:7.5,actionT:.2};
      const mesh=actorGeometry(p);
      for(let phase=.1;phase<6.3;phase+=.65){
        p.walk=phase;
        const motion=actorMovement(p,2,mesh);
        const left=articulatePoint([...mesh.hands.left,16],motion);
        const right=articulatePoint([...mesh.hands.right,17],motion);
        assert(error(left,articulatePoint([...mesh.support,36],motion))<.003,`${lead} ${weapon} ${pose} support grip at ${aimPitch}`);
        assert(error(right,articulatePoint([...mesh.hands.right,36],motion))<.003,`${lead} ${weapon} trigger grip`);
        assert([...motion.matrices].every(Number.isFinite));
      }
    }
  }
});

test('launcher stays forward while running and retains its reload release and return',()=>{
  const p={lead:'Jason',weapon:'launcher',pose:'carryArms',speed:7.8};
  const mesh=actorGeometry(p),rest=mesh.hands.right;
  const direction=motion=>{
    const a=articulatePoint([...rest,36],motion),b=articulatePoint([rest[0],rest[1]-.5,rest[2],36],motion);
    return b.map((v,i)=>(v-a[i])/.5);
  };
  const axes=[];
  for(let phase=.1;phase<6.3;phase+=.25){p.walk=phase;axes.push(direction(actorMovement(p,1,mesh)));}
  assert(axes.every(d=>d[2]<-.94),'barrel stays pointed forward');
  for(let i=0;i<3;i++)assert(Math.max(...axes.map(d=>d[i]))-Math.min(...axes.map(d=>d[i]))<.025,'gait does not swing the launcher');
  p.pose='reload';p.walk=0;
  const gap=t=>{
    p.actionT=t;const m=actorMovement(p,1,mesh);
    const a=articulatePoint([...mesh.hands.left,16],m),b=articulatePoint([...mesh.support,36],m);
    return Math.hypot(...a.map((v,i)=>v-b[i]));
  };
  assert(gap(.5)>.1);assert(gap(0)<.003);assert(gap(1)<.003);
});

test('scaled actors use the same grip constraints and retain limb lengths',()=>{
  for(const scale of [.75,1,1.25]){
    const p={lead:'Lucia',weapon:'carbine',pose:'aim',aimPitch:.5,scale};
    const mesh=actorGeometry(p),motion=actorMovement(p,0,mesh);
    const length=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
    for(const [arm,fore,key] of [[12,16,'left'],[13,17,'right']]){
      const shoulder=articulatePoint([...mesh.pivots[arm],arm],motion),elbow=articulatePoint([...mesh.pivots[fore],fore],motion);
      const wrist=articulatePoint([...mesh.hands[key],fore],motion);
      assert(Math.abs(length(shoulder,elbow)-length(mesh.pivots[arm],mesh.pivots[fore]))<.00001);
      assert(Math.abs(length(elbow,wrist)-length(mesh.pivots[fore],mesh.hands[key]))<.00001);
    }
  }
});

test('basketball and workouts stow weapons and articulate a release and a planted squat',()=>{
  const player={lead:'Lucia',weapon:'launcher'};
  const frames={};
  for(const pose of ['basketball','exercise']){
    const p={...player,pose},mesh=actorGeometry(p);
    assert(!mesh.faces.some(f=>f.bone===36),'recreation stows the weapon');
    for(const t of [0,.5,.61,1]){
      p.actionT=t;const m=actorMovement(p,1,mesh);
      frames[pose+t]={hand:articulatePoint([...mesh.hands.right,17],m),hip:articulatePoint([...mesh.pivots[0],0],m)};
      assert([...m.matrices].every(Number.isFinite));
      assert(Math.abs(Math.min(...mesh.soles.map(v=>articulatePoint(v,m)[1]))-.014)<.001);
    }
  }
  assert(frames['basketball0.61'].hand[1]>frames['basketball0'].hand[1]+.35);
  assert(frames['exercise0.5'].hip[1]<frames['exercise0'].hip[1]-.18);
  assert(Math.abs(frames['exercise1'].hip[1]-frames['exercise0'].hip[1])<.001);
});
