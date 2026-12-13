import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {buildLegacyScene,nearest} from '../interior.js';
import {apartmentLayout,apartmentModel} from '../bayside.js';
import furniture from '../studio-bayside.js';
import {studioMesh} from '../studio-mesh.js';
import {fittingBuffers} from '../room-fittings.js';
import {bakeRoomLighting,windowBrush,windowMap,windowSun} from '../room-lighting.js';
import {openFloor,routeToNode,clearLeg,restoreWalkPosition} from '../venue-routes.js';
import {createRecordPlayer} from '../record-player.js';
import records from '../record-sides.js';

function build(live=true){
  const previous=globalThis.document;
  globalThis.document={createElement(){return {getContext(){return null}}}};
  try{return buildLegacyScene('apartment',{live})}
  finally{globalThis.document=previous}
}
const scene=build();
const near=(a,b,tol=.00001)=>assert.ok(Math.abs(a-b)<tol,a+' differs from '+b);

test('Bayside fixtures, groceries and materials are complete at each level of detail',()=>{
  assert.equal(scene.fittings.length,apartmentLayout.length);
  assert.equal(scene.fittings.filter(q=>q.movable).length,2);
  const used=new Set(apartmentLayout.filter(q=>!q.grocery).map(q=>q.model));
  assert.equal(used.size,38);
  assert.deepEqual(used,new Set(Object.keys(furniture)));
  let triangles=0,shaded=0;
  for(const [i,part] of apartmentLayout.entries()){
    const model=apartmentModel(part),shape=scene.fittings[i].shape;
    assert.ok(model&&shape.bounds.every(Number.isFinite));
    for(const {vertices,faces,occlusion} of studioMesh(model)){
      // The packed format omits a channel when every vertex is fully lit.
      if(occlusion){
        shaded++;
        assert.equal(occlusion.length,vertices.length);
        assert(occlusion.some(v=>v>0)&&occlusion.every(v=>v<=15));
      }
      for(const {slot,ids} of faces){
        assert.match(model.palette[slot]||slot,/^#[\da-f]{6}$/i);
        assert.ok(ids.length===3||ids.length===4);
        assert.equal(new Set(ids).size,ids.length);
        assert.ok(ids.every(k=>vertices[k]?.every(Number.isFinite)));
        triangles+=ids.length-2;
      }
    }
  }
  assert(shaded>=100);
  assert(triangles>50000&&triangles<78000,triangles+' triangles');
  const preview=build(false);
  assert(preview.preview&&!preview.fittings&&preview.faces.length>2600);
  preview.animate(3.7);
  assert(preview.faces.every(f=>f.pts.every(p=>p.every(Number.isFinite))));
});

test('front plaster clears the building facade, access is preserved at all five stations and on the veranda',()=>{
  const at={x:.09,z:5.20};
  const wall=scene.walls.filter(f=>f.pts.every(p=>p[2]>5.2));
  assert(wall.length>=12);
  // The surveyed shell starts .31 m outside the doorstep and is .16 m thick.
  for(const f of wall)for(const pt of f.pts)assert(pt[2]<at.z+.31-.08-.035);
  const destinations={music:[-2.22,3.48],meal:[4.88,.8],goal:[1.064,-1.784],sleep:[2.48,3.212],outing:[1.83,4.55]};
  for(const [label,[x,z]] of Object.entries({...destinations,balcony:[-1.681,-6.688]})){
    const end={x,z};
    assert(openFloor(scene,x,z),label);
    if(label!=='balcony')assert.equal(nearest(scene,end)?.kind,label);
    for(const [start,target] of [[at,end],[end,at]]){
      const path=routeToNode(scene,start,target);
      assert(path?.length,label);
      let from=start;
      for(const q of path){assert(clearLeg(scene,from,q),label);from=q}
      near(from.x,target.x);near(from.z,target.z);
    }
  }
});

test('subdraw bounds enclose every indexed point and preserve the complete triangle stream',()=>{
  const flat=[...fittingBuffers(scene.fittings)];
  const split=[...fittingBuffers(scene.fittings,true)];
  assert(split.length<flat.length);
  assert.equal(split.reduce((v,g)=>v+g.count,0),flat.reduce((v,g)=>v+g.count,0));
  const points=function*(list){
    for(const {indices,vertices} of list){
      const data=new Uint32Array(vertices.buffer);
      for(const i of indices)for(let j=0;j<5;j++)yield data[5*i+j];
    }
  };
  const saved=points(flat);
  for(const n of points(split))assert.equal(saved.next().value,n);
  assert.equal(saved.next().done,true);
  for(const g of split){
    assert(g.vertices.length<=65535*20&&g.count===g.indices.length);
    if(!g.parts)continue;
    const data=new Float32Array(g.vertices.buffer);
    let offset=0;
    for(const {start,end,bounds} of g.parts){
      assert.equal(offset,start);assert.equal(end%3,0);offset=end;
      for(let j=start;j<end;j++)for(let k=0;k<3;k++){
        const p=data[g.indices[j]*5+k];
        assert.ok(p>=bounds[k]-.000002&&p<=bounds[k+3]+.000002);
      }
    }
    assert.equal(offset,g.count);
  }
});

test('the fan and 33⅓ rpm record have separate clocks and never rebuild their geometry',()=>{
  const room=build(),index=name=>apartmentLayout.findIndex(p=>p.model===name);
  const fan=room.fittings[index('Tradewind')],disc=room.fittings[index('LongPlay')];
  const buffer=[...fittingBuffers(room.fittings,true)];
  const player={side:records[0],seconds:0};
  room.animate(5);
  near(disc.c,-1);near(disc.s,0);near(fan.s,Math.sin(5*1.85));
  room.spinRecord(player);player.seconds=.45;
  room.animate(9);
  near(disc.c,0);near(disc.s,-1);
  room.animate(11);near(disc.s,-1);
  player.seconds=1.8;room.animate(12);near(disc.c,-1);
  player.side=null;room.animate(16);
  near(disc.s,Math.sin(Math.PI+records[0].duration*Math.PI/.9));
  const after=[...fittingBuffers(room.fittings,true)];
  for(let i=0;i<buffer.length;i++)assert.deepEqual(after[i].vertices,buffer[i].vertices);
});

test('the four Blender light planes cover the room and respond continuously to weather and daylight',()=>{
  const map=windowMap(scene.daylight),baked=bakeRoomLighting(scene);
  assert.equal(map.size,256);assert.equal(map.pixels.length,4*256*256);
  assert.equal(windowMap(scene.daylight),map);
  assert.throws(()=>windowMap({size:1,planes:'AAAA'}));
  near(baked.uv[0],-7.07);near(baked.uv[1],-8.22);near(baked.uv[2],1/14.14);near(baked.uv[3],1/13.92);
  assert.deepEqual(windowSun(0,0,0),[0,0,0,0]);
  for(let i=0;i<100;i++){
    const sun=windowSun(i/100,.872,.354);
    near(sun.slice(1).reduce((n,k)=>n+k,0),.872*(1-.96*.354));
    assert.ok(sun.every(k=>k>=0&&k<=1));
  }
  const ray={cam:{x:0,y:1,z:0},w:100,h:100,lens:50,right:[1,0,0],up:[0,0,1],forward:[0,-1,0]};
  const at=(day,light,cloud=0)=>windowBrush({scene,x:0,y:0,z:0,c:1,s:0},{...ray,sun:windowSun(day,light,cloud)});
  const morning=at(.31,1),dusk=at(.698,1),rain=at(.31,1,1),dark=at(.89,0);
  let shifts=0,changes=0;
  for(let z=-5;z<=4;z+=.2)for(let x=-6;x<6;x+=.2){
    const color=brush=>brush(50+x*50,50-z*50,1,0xff85625f)&255;
    if(Math.abs(color(morning)-color(dusk))>29)shifts++;
    if(color(morning)>color(rain)+16&&color(rain)>color(dark)+10)changes++;
  }
  assert(shifts>150&&changes>80,'sunlight should travel from one side to the other');
});

test('the three instrumental cues are distinct, fingerprinted recordings',()=>{
  assert.equal(records.length,3);
  assert.equal(new Set(records.map(r=>r.clip)).size,3);
  assert(records.reduce((sum,r)=>sum+r.duration,0)>125);
  for(const {name,clip,bpm,duration} of records){
    const bytes=readFileSync(new URL('../audio/'+clip+'.mp3',import.meta.url));
    const hash=createHash('sha256').update(bytes).digest('hex').slice(0,10);
    assert(clip.endsWith(hash)&&bpm>70&&duration>30&&name.length>3);
    near(bytes.length/16000,duration,.125);
  }
});

function recordRig(){
  let t=0;
  const requests=[],starts=[],ends=[],levels=[];
  const ac={
    get currentTime(){return t},
    createBufferSource(){
      return {
        context:ac,connect(){},disconnect(){},
        start(at,offset){starts.push({at,offset,id:this.buffer.id})},
        stop(at){ends.push(at);this.onended()}
      };
    },
    createGain(){
      return {gain:{setTargetAtTime(level){levels.push(level)}},connect(){},disconnect(){}};
    }
  };
  const clips={get(name){
    return new Promise((resolve,reject)=>requests.push({
      name,complete:()=>resolve({id:name,duration:50}),fail:()=>reject(Error('Offline'))
    }));
  }};
  const player=createRecordPlayer({context:()=>ac,master:()=>({}),clips});
  return {player,requests,starts,ends,levels,advance:n=>{t+=n}};
}

test('a late download cannot restart a stopped side or overtake a second selection',async()=>{
  const {player,requests,starts,advance,ends}=recordRig();
  player.select(0);advance(.142);player.select(1);
  requests[0].complete();await Promise.resolve();
  assert.equal(starts.length,0);
  advance(.158);
  requests[1].complete();await Promise.resolve();
  assert.equal(starts[0].id,records[1].clip);near(starts[0].offset,.158);
  player.select(2);assert.equal(ends.length,1);
  player.stop();requests[2].complete();await Promise.resolve();
  assert.equal(starts.length,1);assert.equal(player.side,null);
});

test('turntable follows game pause, dialogue ducking, mute, missing clips and end of side',async()=>{
  const {player,requests,starts,advance,ends,levels}=recordRig();
  player.select(0,false);
  advance(.25);
  assert.equal(requests.length,0);
  player.update(true,true);requests[0].complete();await Promise.resolve();
  near(starts[0].offset,.25);
  const loud=levels[0];player.update(true,true,true);assert(levels.at(-1)<loud);
  advance(1.178);player.update(false,false);assert.equal(ends.length,1);
  const paused=player.seconds;
  advance(12.2);near(player.seconds,paused);
  player.update(true,true);requests[1].complete();await Promise.resolve();
  near(starts.at(-1).offset,paused);
  player.update(true,false);advance(7.92);
  player.update(true,true);requests[2].complete();await Promise.resolve();
  near(starts.at(-1).offset,paused+7.92);
  advance(60);player.update(true,true);
  assert.equal(ends.length,3);assert.equal(player.side,null);
  player.select(1);requests[3].fail();await Promise.resolve();
  assert(player.failed);player.update(true,true);assert.equal(requests.length,4);
  player.select(2);assert(!player.failed);player.stop();
});

test('a room saved inside the new furniture recovers onto reachable floor by the original fixture',()=>{
  const entry={x:.09,z:5.20};
  const old={x:-2.212,z:4.25};
  assert.ok(!openFloor(scene,old.x,old.z));
  const next=restoreWalkPosition(scene,old,entry);
  assert.ok(Math.hypot(next.x-old.x,next.z-old.z)<.59);
  assert.equal(nearest(scene,next)?.kind,'music');
  assert.equal(restoreWalkPosition(scene,next,entry),next);
  assert.equal(restoreWalkPosition(scene,{x:NaN,z:1},entry),null);
  for(const b of scene.obstacles){
    const pos=restoreWalkPosition(scene,{x:(b.l+b.r)*.5,z:(b.n+b.s)*.5},entry);
    assert.ok(openFloor(scene,pos.x,pos.z));
    const route=routeToNode(scene,pos,entry);
    assert.ok(route);
    let last=pos;
    for(const q of route){assert.ok(clearLeg(scene,last,q));last=q}
  }
});
