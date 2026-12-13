import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBasketball} from '../basketball.js';
import {actorGeometry,actorMovement,articulatePoint} from '../actor-model.js';
import {athleteY,localCatch,ballAt,dribbleMark,passingMark,shootingMark,shotEnd,passEnd} from '../ball-handling.js';
import {hoop,radius} from '../court-physics.js';

const site={x:5543.624,z:248.781,a:-1.46,baseY:.39};
const io={athlete:i=>i<2?{lead:i?'Jason':'Lucia',id:i?'rival':'home'}:
  {role:'athlete',id:'pickup-'+i,color:i===2?'#3f8d85':'#ad5354'},sound(){},finish(){}};
const at=g=>g.view(1.778).items.find(v=>v.name==='Basketball');
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const tick=(g,n,input={})=>{for(let i=0;i<n;i++)g.update(1/120,input)};

test('court coordinates round-trip and every handoff preserves ball position and seam angle',()=>{
  for(const hand of [-1,1])for(const d of [1.6,4.5,8.01])for(const t of [0,.04,.13,.25,.38,.46,.52,.6,.68,.74,.83,.94,1.049]){
    for(const key of ['primary','pass','move']){
      const g=createBasketball(site,'doubles',io),p=g.players[0];
      Object.assign(p,{z:hoop.z-d,a:-1.3+t,dribble:t*1.78,hand,spin:4.3*t});
      const mark=dribbleMark(p);
      assert(distance(localCatch(p,ballAt(p,mark)),mark)<1e-12);
      const before=at(g);
      g.press(key);
      assert(gap(before,at(g))<1e-9);
      assert.equal(before.spin,at(g).spin);
      if(key!=='primary')continue;
      p.charge=t;
      const held=at(g);
      assert.equal(g.view(2).actors[0].y,athleteY);
      g.release(key);
      assert(gap(held,at(g))<1e-9);
      assert.equal(held.spin,at(g).spin);
      assert(g.ball.loading);
    }
  }
});

test('a quick tap, a well-timed release and a late release all leave the hand at the top of the jump',()=>{
  for(const d of [1.72,8.01])for(const power of [0,.754,1.043]){
    const sounds=[];
    const g=createBasketball(site,'duel',{...io,sound:k=>sounds.push(k)});
    g.players[0].z=hoop.z-d;
    g.press('primary');g.players[0].charge=power;g.release('primary');
    let last=at(g);
    for(let i=0;g.ball.loading&&i<80;i++){
      tick(g,1);const p=at(g);
      assert(gap(p,last)<.088);
      assert.equal(g.ball.age,0);
      last=p;
    }
    assert(!g.ball.loading);
    const actor=g.view(1.5).actors[0];
    assert.equal(actor.actionT,shotEnd);
    assert(actor.y>.35);
    assert.equal(g.ball.layup,d<2.31);
    assert.deepEqual(sounds.filter(s=>s==='swish-air'),['swish-air']);
    tick(g,1);assert(g.ball.vy>0&&g.ball.age>0);
    tick(g,47);assert.equal(g.view(1.5).actors[0].y,athleteY);
  }
});

function inspect(p){
  const mesh=actorGeometry(p,true),mat=actorMovement(p,1234,mesh);
  const joint=j=>articulatePoint([...mesh.pivots[j],j],mat);
  return {mesh,mat,joint};
}
test('both leads and the pickup teammate fit the ball with the fingertips without folding the wrists',()=>{
  for(const id of [0,1,2])for(const hand of [-1,1])for(const pose of ['basketball','layup','chestPass','dribble']){
    const body=io.athlete(id),dribble=pose==='dribble',pass=pose==='chestPass';
    const source={hand,layup:pose==='layup',dribble:.09,shoulder:actorGeometry(body,false).pivots[13][1]-1.414};
    source.gather={mark:dribbleMark(source)};
    for(let i=0;i<=30;i++){
      const t=i/30*(pass?passEnd:dribble?1:shotEnd);
      const mark=dribble?dribbleMark({...source,dribble:t}):pass?passingMark(source,t):shootingMark(source,t);
      const p={...body,pose,hand,walk:0,speed:0,gaitBlend:0,actionT:dribble?(mark[1]-radius)/(1.014-radius):t,
        basket:{kind:dribble?'dribble':pass?'pass':'shot',mark},sportClock:i/120};
      const {mesh,mat,joint}=inspect(p);
      for(let side=0;side<2;side++){
        const elbow=joint(16+side),wrist=joint(39+side),knuckle=joint(41+side);
        const a=distance(elbow,wrist),b=distance(wrist,knuckle);
        const cosine=(distance(elbow,knuckle)**2-a*a-b*b)/(2*a*b);
        assert(cosine>Math.cos(84*Math.PI/180),[id,pose,hand,t,side].join('/'));
        if(side*2-1!==hand&&!(pass&&t>.31))continue;
        if(dribble&&mark[1]<.93)continue;
        const fingers=mesh.vertices.filter(v=>v[3]>=39&&v[3]<=46&&(v[3]-39)%2===side);
        const contact=Math.min(...fingers.map(v=>distance(articulatePoint(v,mat),mark)))-radius;
        assert(Math.abs(contact)<.003,[id,pose,t,side,contact].join('/'));
      }
    }
  }
});

test('players turn, offer both hands and catch at chest height before the ball can reach their torso',()=>{
  for(const [moveX,moveY] of [[0,0],[0,-1],[0,1],[-1,0],[1,0]]){
    const g=createBasketball(site,'doubles',io);
    if(moveX||moveY)tick(g,32,{moveX,moveY});
    g.press('pass');
    let offered=false,last=null;
    for(let i=0;i<130;i++){
      tick(g,1);
      const frame=g.view(1.5),q=frame.actors[2],b=frame.items[0];
      const {mesh,joint,mat}=inspect(q);
      const hands=[joint(41),joint(42)];
      if(last)for(let k=0;k<2;k++)assert(distance(hands[k],last[k])<.07);
      last=hands;
      const c=Math.cos(q.a),s=Math.sin(q.a),x=b.x-q.x,z=b.z-q.z;
      const local=[c*x+s*z,b.y-site.baseY-q.y,c*z-s*x];
      if(Math.hypot(x,z)<.94){
        for(const v of mesh.vertices)if(v[3]===33||v[3]===32)
          assert(distance(articulatePoint(v,mat),local)>radius);
      }
      if(g.carrier===2){
        assert(offered);
        for(const hand of hands)assert(Math.abs(distance(hand,local)-.1505)<.004);
        assert(local[2]<-.38);
        break;
      }
      if(q.basket?.weight>.67)offered=true;
    }
    assert.equal(g.carrier,2);
  }
});

test('a running gather keeps the same joint positions, then blends rigid bones into the next action',()=>{
  for(const run of [0,11,78])for(const dribble of [0,.25,.5])for(const key of ['move','pass','primary']){
    const g=createBasketball(site,'doubles',io);
    tick(g,run,{moveX:1,moveY:.18});
    g.players[0].dribble=dribble;
    const pose=()=>inspect(g.view(1.5).actors[0]);
    const before=pose().joint;
    g.press(key);
    const frame=pose().joint;
    for(const j of [0,32,34,35,16,17,41,42])assert(distance(before(j),frame(j))<1e-5);
    for(let i=0;i<23;i++){
      tick(g,1);
      const {mesh,joint}=pose(),rest=mesh.pivots;
      for(const [u,v] of [[10,14],[11,15],[14,34],[15,35],[12,16],[13,17],[16,39],[17,40]])
        assert(Math.abs(distance(joint(u),joint(v))-distance(rest[u],rest[v]))<1e-5);
    }
  }
});

test('side steps, closeouts and stops preserve the support foot and keep the ankles apart',()=>{
  for(const [x,z,sprint] of [[1,0,false],[-.8,-.85,false],[0,1,true],[.61,-1,true]]){
    const g=createBasketball({...site,baseY:0},'duel',{...io,checkpoint:{scores:[1,0],team:1,seed:538}});
    let last,contacts=0,slip=0;
    for(let i=0;i<171;i++){
      tick(g,1,{moveX:x,moveY:z,sprint});
      const p=g.view(1.7).actors[0],{mesh,mat,joint}=inspect(p);
      assert(joint(35)[0]-joint(34)[0]>.12);
      const c=Math.cos(p.a),s=Math.sin(p.a);
      const soles=mesh.soles.map(v=>{
        const [x,y,z]=articulatePoint(v,mat);
        return [p.x+x*c-z*s,y+p.y,p.z+x*s+z*c];
      });
      if(i>22&&p.speed>1&&p.pose!=='contest')for(let j=0;j<soles.length;j++){
        const a=last[j],b=soles[j];
        if(a[1]>.0681||b[1]>.0681)continue;
        slip+=Math.hypot(a[0]-b[0],a[2]-b[2])*120;
        contacts++;
      }
      last=soles;
    }
    assert(contacts>100);
    assert(slip/contacts<.09);
  }
});
