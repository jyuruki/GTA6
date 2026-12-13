import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {walkView} from '../camera.js';
import {createGame} from '../sim.js';
import {buildStateWorld} from '../state-world.js';
import {createCollisionWorld} from '../physics.js';
import {progressSaveKey} from '../save-slots.js';
import {actorGeometry,actorMovement,articulatePoint} from '../actor-model.js';
import {directPerformance} from '../dialogue-performance.js';
import {eyeContact} from '../facial-motion.js';
import {exchange,lineTake} from '../keeper-view.js';
import {powers,name,createKeeper,createOptics} from '../keeper.js';
import {answers,pearl,subject,title} from '../keeper-lines.js';
import takes from '../keeper-takes.js';
import {recordShelf} from '../record-player.js';
import {studioMesh} from '../studio-mesh.js';
import library from '../studio-lantern.js';
import {quayBatch} from '../quay-batch.js';
import {visitQuays} from '../quay-art.js';

const nil=()=>{},w=buildStateWorld({box:nil,cyl:nil,quad:nil,tri:nil}),k=w.lantern;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const porch={x:k.house.x,z:k.house.z+8};
const rig=(position=porch)=>{
  const state={player:{...position},day:.57,time:1,status:'play',protagonist:'Lucia',cash:0};
  const book=createKeeper(w,state,{save:nil,available:()=>true,pay:n=>state.cash+=n});
  state.keeper=book;
  return {book,state,lens:createOptics(book)};
};

test('the sight and the book agree at every magnification and screen shape',()=>{
  const {book,state,lens}=rig(k.viewer);
  assert.equal(book.label,'Use telescope');
  assert.equal(book.marks.length,3);
  assert.equal(book.meet(),false);
  assert.equal(book.actor().name,name);
  for(const [i,q] of book.marks.entries()){
    lens.select(i);lens.center();
    assert.ok(!book.observe(q,NaN,q.pitch,8));
    assert.ok(!book.observe(q,q.yaw,Infinity,8));
    assert.ok(!book.observe(q,q.yaw,q.pitch,99));
    for(const power of powers){
      const sight=lens.read();
      assert.equal(sight.power,power);
      assert.equal(sight.ready,power>=q.power);
      for(const aspect of [.45,1,16/9,2.16]){
        const cam=lens.camera(aspect),p=q.point;
        const fraction=(p.x-cam.x)/(cam.tx-cam.x);
        assert.ok(Math.abs(cam.z+fraction*(cam.tz-cam.z)-p.z)<1e-8);
        assert.ok(Math.abs(cam.y+fraction*(cam.ty-cam.y)-p.y)<1e-8);
        assert.ok(cam.fov>1.3&&cam.fov<95&&cam.spyglass>0);
      }
      lens.zoom(1);
    }
    lens.pan(.399,.22);assert.equal(lens.mark(),false);
    lens.center();assert.equal(lens.mark(),true);assert.equal(lens.mark(),false);
    for(let j=1;j<powers.length;j++)lens.zoom(-1);
  }
  assert.equal(book.count,3);
  assert.equal(book.finish('hand'),false);
  state.player={...porch};
  assert.equal(exchange(state)[0].text,pearl.found);
  assert.ok(book.meet());
  assert.equal(book.finish('keep'),true);
  assert.equal(book.finish('hand'),false);assert.equal(state.cash,75);
  assert.equal(book.signature,'keep');
  assert.equal(exchange(state)[0].text,pearl.hello);
});

test('the optional visit survives the whole way up and down and unlocks the fourth side only once',()=>{
  const old=globalThis.localStorage;
  const data=new Map([[progressSaveKey,JSON.stringify({v:3,...k.port,a:0,cash:0,health:100,day:.48})]]);
  globalThis.localStorage={setItem:(k,v)=>data.set(k,v),getItem:k=>data.get(k)??null,removeItem:k=>data.delete(k)};
  let g;
  function load(){
    g?.destroy(true);
    g=createGame(w);g.start('free');
    return g.keeper;
  }
  function follow(id){
    const path=g.keeper.trail(id);
    assert.ok(path.length>12);
    assert.equal(distance(path.at(-1),g.keeper.goal(id)),0);
    for(const p of path.slice(1))for(let i=0;;i++){
      const {x,z}=g.player,d=distance(p,g.player);
      if(d<.088)break;
      assert.ok(i<740,'stuck on the way to '+id);
      g.update(1/30,{viewAngle:Math.atan2(p.x-x,z-p.z),moveY:Math.min(1,d*6),stroll:i%4===0});
      assert.equal(w.ground(g.player.x,g.player.z),'land');
    }
    g.save();
  }
  try{
    let b=load();
    assert.equal(recordShelf(b.complete).length,3);
    follow('cottage');
    assert.equal(g.actionLabel,'Talk to Pearl');
    assert.ok(b.meet());
    assert.equal(b.finish('hand'),false);
    follow('gallery');b=load();
    for(let i=0;i<3;i++){
      assert.equal(g.actionLabel,'Use telescope');
      const glass=createOptics(b);
      glass.center();glass.zoom(1);glass.zoom(1);
      assert.equal(glass.read().q, b.marks[i]);
      assert.equal(glass.mark(),true);
      b=load();
      assert.equal(b.count,i+1);
      assert.ok(b.met&&!b.complete);
    }
    follow('cottage');
    assert.equal(g.actionLabel,'Talk to Pearl');
    assert.ok(b.finish('hand'));
    b=load();
    assert.equal(g.cash,75);assert.equal(b.signature,'hand');
    assert.equal(recordShelf(b.complete).length,4);
    assert.equal(b.finish('hand'),false);
    follow('landing');
    assert.equal(g.actionLabel,'Transit');
    assert.equal(g.transit.here(),k.port);
    assert.equal(g.cash,75);
  }finally{
    g?.destroy(true);
    if(old===undefined)delete globalThis.localStorage;else globalThis.localStorage=old;
  }
});

test('an old or damaged book cannot mint a signed copy, and weather and hour change the greeting',()=>{
  const {state,book}=rig();
  book.restore({found:{ward:true},signature:'hand',met:'yes'});
  assert.equal(book.met,false);assert.equal(book.count,0);
  assert.equal(exchange(state)[0].text,pearl.intro);
  state.day=.98;assert.equal(exchange(state)[0].text,pearl.late);
  state.weather={rain:.54};assert.equal(exchange(state)[0].text,pearl.rain);
  book.restore({found:['ward','ward','bad','home'],signature:'keep',met:true});
  assert.equal(book.count,2);assert.equal(book.complete,false);
  assert.equal(book.finish('hand'),false);
  assert.equal(state.cash,0);assert.equal(book.goal('unknown'),null);
  assert.deepEqual(book.trail('unknown'),[]);
  book.restore();assert.equal(book.count,0);
});

test('the signed pressing and all spoken parts match the captions and recorded takes',()=>{
  const plan=JSON.parse(execFileSync(process.execPath,['scripts/speech/keeper.mjs'],{encoding:'utf8'}));
  const hash=bytes=>createHash('sha256').update(bytes).digest('hex').slice(0,10);
  const audio=clip=>readFileSync(new URL('../audio/'+clip+'.mp3',import.meta.url));
  let n=0;
  for(const [id,part] of Object.entries(plan)){
    const bank=takes[id],bytes=audio(bank.clip);
    assert.equal(bank.clip,id+'-'+hash(bytes));
    let end=0;
    for(const [key,text] of part.lines){
      const speaker=part.voice==='pearl'?name:part.voice;
      const take=lineTake(speaker,text);
      assert.deepEqual(take,{clip:bank.clip,take:bank.takes[key]});
      const [start,duration]=take.take;
      assert.ok(start>=end&&duration>.6);
      end=start+duration;n++;
    }
    assert.ok(Math.abs(end-bytes.length/8000)<.2);
  }
  assert.equal(n,38);
  for(const q of subject)assert.ok(lineTake(name,q.note));
  assert.equal(lineTake('Pearl James','Not a cue.'),null);
  const side=recordShelf(true).at(-1),bytes=audio(side.clip);
  assert.equal(side.name,title);
  assert.equal(side.clip,'record-4-'+hash(bytes));
  assert.ok(Math.abs(bytes.length/16000-side.duration)<.14);
});

test('the brass telescope has one optical axis, clear approaches and no doubled faces',()=>{
  const {book,lens}=rig(k.viewer),b=createCollisionWorld(w);
  assert.equal(book.eye.y,k.scope.y+library.LensStand.meta.axis);
  assert.equal(distance(lens.camera(1),k.scope),0);
  assert.equal(b.hit(k.viewer,.43),false);
  assert.equal(b.hit(k.scope,.25),true);
  assert.equal(b.hit(book.door,.41),false);
  const seen=new Set();
  let triangles=0;
  for(const {vertices,faces,bone} of studioMesh(library.LensStand)){
    assert.ok([0,1,2].includes(bone));
    for(const {ids,slot} of faces){
      const signature=ids.map(i=>vertices[i].join(',')).sort().join('/');
      assert.ok(library.LensStand.palette[slot]);
      assert.ok(!seen.has(signature));
      seen.add(signature);
      const d=i=>vertices[ids[i]].map((v,j)=>v-vertices[ids[0]][j]);
      for(let i=1;i<ids.length-1;i++){
        const a=d(i),b=d(i+1);
        assert.ok(Math.hypot(...a.map((x,k)=>x*b[(k+1)%3]-b[k]*a[(k+1)%3]))>1e-8);
        triangles++;
      }
    }
  }
  assert.equal(triangles,7878);
  const p=k.viewer,slide=(length,active)=>walkView(p,k.stair.rim,{x:p.x+length,z:p.z,fov:64},.48,active);
  assert.ok(slide(.95,false).walkEye);
  assert.equal(slide(1.25,false).walkEye,undefined);
  assert.ok(slide(1.25,true).walkEye);
  assert.equal(slide(1.9,true).walkEye,undefined);
  const at=(p,spyglass)=>{
    const levels=[];
    visitQuays(w,{cam:{spyglass}},[p.x,k.scope.y+1.59,p.z],()=>true,(n,l)=>{if(n==='LensStand')levels.push(l)});
    return levels;
  };
  assert.deepEqual(at(p,0),[2]);
  assert.deepEqual(at({...p,x:p.x+16},0),[0]);
  assert.deepEqual(at(book.eye,8),[]);
});

test('Pearl turns naturally and the porch scene has distinct looks, arm beats and listening gestures',()=>{
  const {book,state}=rig();
  const {door}=book;
  state.player={x:door.x,z:door.z-15};
  let last=book.actor().a;
  for(let i=0;i<240;i++){
    state.time+=1/60;
    state.player={x:door.x+Math.cos(i*.057)*1.5,z:door.z+Math.sin(i*.057)*1.5};
    const p=book.actor();
    assert.ok(Math.abs(p.a-last)<=3.471/60);
    assert.equal(book.actor().a,p.a);
    last=p.a;
  }
  for(const [lead,player] of [['Lucia','Mara'],['Jason','Ellis']]){
    const scene=[{...book.actor(),a:2.812},{lead,x:door.x+.48,z:door.z+1.467,a:2.812-Math.PI}];
    const meshes=scene.map(p=>actorGeometry(p));
    const beats=new Set();
    for(const [speaker,line] of [[name,'favor'],[name,'gift'],[name,'finish'],[player,'report'],[player,'keep']]){
      const text=(speaker===name?pearl:answers[player])[line],length=lineTake(speaker,text).take[1];
      const cue={speaker,text,title,direction:{beat:'porch',line}};
      for(let i=0;i<=20;i++)for(const [side,person] of scene.entries()){
        const speaking=side===(speaker===name?0:1);
        const p={...person,speaking,pose:speaking?'talk':'watch'};
        p.eyeContact=eyeContact(p,scene[1-side],q=>w.walkHeightAt(q.x,q.z));
        directPerformance(p,cue,i*.05*length,length);
        const m=meshes[side],pose=actorMovement(p,i*.05*length,m);
        for(let j=0;j<m.vertices.length;j+=167)assert.ok(articulatePoint(m.vertices[j],pose).every(Number.isFinite));
        assert.ok(Number.isFinite(p.acting.yaw)&&Number.isFinite(p.eyeContact.pitch));
        if(p.acting.yaw<-.45)beats.add('look');
        if(!speaking&&p.acting.nod<-.075)beats.add('listen');
        if(speaking&&p.acting.arms[0]?.power>.55)beats.add('left');
        if(speaking&&p.acting.arms[1]?.power>.55)beats.add('right');
      }
    }
    assert.deepEqual(beats,new Set(['look','listen','left','right']));
  }
});

test('grouped quays submit the same transforms as the individual path, then release the instance attribute',()=>{
  const near=w.islandLine.ports[0].edge;
  const locals=[near,k.viewer,w.islandLine.ports[2].edge];
  const key=(n,l,p)=>[n,l,...p.map(Math.fround)].join('/');
  for(const capable of [true,false]){
    let enabled=false,divisor=0,slotPose=[],buffer=[],index=0,deleted=false;
    let mesh,regular=[],recorded=[],nDraw=0,grouped=0;
    function instances(count){
      assert.ok(enabled&&divisor===1);
      assert.deepEqual(regular,[0,0,0,0]);
      assert.ok(count>0&&Number.isInteger(count));
      for(let i=0;i<count;i++){
        const start=index+4*i;
        recorded.push(key(mesh.name,mesh.level,buffer.slice(start,start+4)));
      }
      nDraw++;grouped+=count;
    }
    const ext={vertexAttribDivisorANGLE(a,n){assert.equal(a,4);divisor=n},
      drawArraysInstancedANGLE:(...args)=>instances(args[3]),
      drawElementsInstancedANGLE:(...args)=>instances(args[4])};
    const gl={
      getExtension:()=>capable?ext:null,createBuffer:()=>({}),
      deleteBuffer(){deleted=true},bindBuffer:nil,bufferData:nil,
      bufferSubData(t,o,data){assert.equal(o,0);buffer=Array.from(data)},
      vertexAttribPointer(a,n,type,normalized,stride,offset){
        assert.equal(a,4);assert.equal(n,4);assert.equal(stride,16);index=offset/4;
      },
      enableVertexAttribArray(){enabled=true},disableVertexAttribArray(){enabled=false},
      vertexAttrib4f(a,...v){slotPose=v},uniform4f(u,...v){regular=v}
    };
    const batch=quayBatch(gl,w,{
      get:(name,level)=>({name,level,elements:level===0,count:30}),
      bind(s,m){mesh=m},
      draw(s,m){
        assert.ok(!enabled);assert.equal(divisor,0);
        recorded.push(key(m.name,m.level,regular));nDraw++;
      }
    });
    const shader={a:{aObjectPose:4},u:{uModel:{}}};
    let saved=0;
    for(const [i,p] of locals.entries())for(const mode of ['colour','sun','mirror'])for(const minute of [-7,3.55,11.5,21.5,130.5]){
      const eye=[p.x+.61,i===1?16.01:2.76,p.z-.712],expected=[];
      const frame={ferries:[w.islandLine.vessel(minute)],simTime:minute,cam:{}};
      const visible=()=>true;
      visitQuays(w,frame,eye,visible,(n,l,x,y,z,a)=>expected.push(key(n,l,[x-eye[0],y-eye[1],z-eye[2],a])),mode);
      recorded=[];nDraw=0;
      batch.submit(shader,frame,eye,visible,mode);
      assert.deepEqual(recorded.sort(),expected.sort());
      assert.equal(enabled,false);assert.equal(divisor,0);
      if(grouped)assert.deepEqual(slotPose,[0,0,0,0]);
      saved+=expected.length-nDraw;
    }
    assert.ok(capable?saved>100:saved===0);
    batch.dispose();assert.equal(deleted,capable);
  }
});
