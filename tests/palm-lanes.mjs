import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBowling} from '../bowling.js';
import {createSports} from '../sports.js';
import {foul,laneY} from '../bowling-alley.js';
import {delivery,deliveryTime} from '../bowling-delivery.js';
import {actorGeometry,actorMovement,articulatePoint} from '../actor-model.js';
import {covers} from '../lane-finish.js';
import {sportBasis} from '../sport-art.js';
import library from '../studio-recreation.js';
import {studioMesh} from '../studio-mesh.js';

const site={x:5548.31,z:239.04,a:-1.458,baseY:.29,point:{x:5,z:4},kind:'bowling',id:'beach-lanes'};
const sam={id:'sam',role:'athlete',color:'#157774',portrait:'Emil'};
const cast=[{lead:'Lucia',outfit:'coast'},{lead:'Jason',outfit:'coast'},sam];
const sub=(a,b)=>a.map((v,i)=>v-b[i]),len=a=>Math.hypot(...a);
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
const dot=(a,b)=>a.reduce((v,f,i)=>v+f*b[i],0);
const unit=v=>v.map(x=>x/len(v));
const near=(a,b,e=1e-6)=>assert(Math.abs(a-b)<e,a+' != '+b);

test('the sphere, three bevels, sockets and pin bodies have closed, consistently wound surfaces',()=>{
  for(const name of ['HouseBall','RackBall','Pin','LanePin']){
    for(const {vertices,faces} of studioMesh(library[name])){
      const edges=new Map();
      for(const {slot,ids} of faces){
        for(const [j,a] of ids.entries()){
          const b=ids[(j+1)%ids.length],key=a<b?a+'-'+b:b+'-'+a;
          const pair=edges.get(key)||[0,0];
          pair[Number(a<b)]++;
          edges.set(key,pair);
        }
        const a=vertices[ids[0]];
        for(let k=2;k<ids.length;k++){
          const b=vertices[ids[k-1]],c=vertices[ids[k]];
          const n=cross(sub(b,a),sub(c,a));
          assert(len(n)>1e-9);
          if(name.endsWith('Ball')&&!['bore','lip','socket'].includes(slot)){
            for(const p of [a,b,c])near(len(p),.108,.00004);
            assert(dot(a,n)>0);
          }
        }
      }
      for(const pair of edges.values())assert.deepEqual(pair,[1,1]);
    }
  }
});

// Invert the two rotations used to draw a held ball. Before release
// there is no lane tilt. Check the fingertip vertices in ball space.
function ballSpace(q,[x,y,z]){
  const a=Math.cos(q.yaw),b=Math.sin(q.yaw),c=Math.cos(q.tilt),d=Math.sin(q.tilt);
  return [a*x+b*z,c*y+d*(a*z-b*x),-d*y+c*(a*z-b*x)];
}
test('three digits reach their own holes on the setup, backswing and release',()=>{
  const grips=library.HouseBall.meta.sockets.map(([v,r])=>[unit(v),r]);
  assert.equal(grips.length,3);
  for(const body of cast){
    const mesh=actorGeometry({...body,pose:'bowl'},true);
    const fingers=mesh.vertices.filter(v=>[40,42,44,46].includes(v[3]));
    for(const t of [0,.22,.41,.66,.81,.96,1])for(const hook of [-1,0,1]){
      const q=delivery(t,.83,hook);
      const p={...body,pose:'bowl',delivery:q,actionT:t*.75};
      const m=actorMovement(p,0,mesh);
      const touched=new Set();
      assert(m.matrices.every(Number.isFinite));
      for(const v of fingers){
        const r=ballSpace(q,sub(articulatePoint(v,m),m.bowlingCenter));
        if(len(r)>=.108)continue;
        const i=grips.findIndex(([axis,radius])=>len(cross(axis,r))<radius);
        assert(i>=0,JSON.stringify([p.lead,t,hook,r]));
        assert.equal(v[3],i===2?46:44);
        touched.add(i);
      }
      assert.equal(touched.size,3);
      const joint=i=>articulatePoint([...mesh.pivots[i],i],m);
      for(const side of [0,1]){
        const elbow=joint(16+side),wrist=joint(39+side),hand=joint(41+side);
        assert(dot(unit(sub(wrist,elbow)),unit(sub(hand,wrist)))>Math.cos(84*Math.PI/180));
      }
    }
  }
});

test('release hands the exact pose to the roll on different boards, directions, powers and sites',()=>{
  const gap=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z);
  for(const body of cast)for(const aim of [-1,0,1])for(const power of [.16,.82,1]){
    const venue={...site,a:site.a+aim*1.27};
    const {world}=sportBasis(venue);
    const game=createBowling(venue,'solo',{sound(){},finish(){},athlete:()=>({...body})});
    for(let i=0;i<8;i++)game.press(aim>0?'right':'left');
    for(let i=0;i<23;i++)game.update(.1,{moveX:aim,moveY:-aim});
    game.press('primary');game.update(.94*power);game.release('primary');
    const view=()=>game.view(16/9).items[0];
    const step=deliveryTime/120;
    let last=view();
    for(let k=0;k<119;k++){
      game.update(step);
      const frame=game.view(1.53),p=frame.actors[0],now=frame.items[0];
      assert(gap(last,now)<.108);
      const {bowlingCenter:actual}=actorMovement(p,0,actorGeometry(p,true));
      const simple=actorMovement(p,0,actorGeometry(p,false));
      assert(len(sub(simple.bowlingCenter,actual))<.00001);
      const [x,y,z]=actual,c=Math.cos(p.a),s=Math.sin(p.a);
      const detail={x:p.x+c*x-s*z,y:venue.baseY+p.y+y,z:p.z+s*x+c*z};
      assert(gap(detail,now)<.00002,body.lead+' '+k+' '+gap(detail,now));
      last=now;
    }
    game.update(step-1e-6);
    const hand=view();
    assert.equal(game.phase,'windup');
    game.update(1e-6);
    assert.equal(game.phase,'roll');
    const first=view();
    near(first.a,hand.a,.00001);near(first.spin,hand.spin,.00001);
    assert(gap(first,hand)<.000012);
    near(gap(first,hand)/1e-6,5+4.5*power,.2);
    const p=world(aim>0?.32:-.32,laneY+.109,foul);
    assert(gap(first,p)<1e-7);
  }
});

test('all four finishes and the opponent identity persist through the save and replay',()=>{
  const player=site.point;
  for(const protagonist of ['Lucia','Jason'])for(let dye=0;dye<covers.length;dye++){
    const state={player,protagonist,status:'play',outfit:()=>'coast'};
    const game=createSports([site],state,{available:()=>true,sound(){},enter(){},save(){},exit(){}});
    assert(game.start('versus',null,dye));
    const read=()=>game.current.view(1.48);
    assert.equal(read().items[0].dye,dye);
    assert.equal(read().actors[0].outfit,'coast');
    const data=game.snapshot();
    game.restore(data);
    assert(game.resume());assert.equal(read().items[0].dye,dye);
    let opposing=false;
    for(let n=0;n<4800&&game.current.phase!=='final';n++){
      const h=game.current.hud();
      if(!opposing&&h.index===1&&h.phase==='aim'){
        const frame=read(),op=frame.actors[0];
        assert.equal(op.id,'sam');assert.equal(op.portrait,sam.portrait);assert(!op.lead);
        assert.notEqual(frame.items[0].dye,dye);
        opposing=true;
      }
      if(h.canAim){game.press('primary');game.release('primary')}
      game.tick(.1);
    }
    assert(opposing&&game.replay());
    assert.equal(read().items[0].dye,dye);
    assert.equal(game.record.bowlingGames,1);
    game.leave();
  }
});
