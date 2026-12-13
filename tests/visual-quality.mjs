import assert from 'node:assert/strict';
import test from 'node:test';
import {bakeRoomLighting} from '../room-lighting.js';
import {actorGeometry,actorMovement,articulatePoint,actorMaterial} from '../actor-model.js';
import {packMesh,stabilizeShadow} from '../mesh-buffer.js';
import {createSceneryStream} from '../state-scenery.js';
import {coastalPalm} from '../wilderness-plants.js';

test('packed vertices preserve map coordinates, joint IDs and signal phases',()=>{
  const tags=[actorMaterial(38),actorMaterial(0),0,28,37,171];
  const source=tags.flatMap(tag=>[5619.246775,.071,-14005.25,-.8,.6,0,1,0,.35,tag]);
  const data=packMesh(source);
  assert.equal(data.byteLength,tags.length*20);
  for(let i=0;i<tags.length;i++){
    const p=new Float32Array(data,i*20,3),n=new Int8Array(data,i*20+12,3);
    assert.deepEqual([...p],source.slice(i*10,i*10+3).map(Math.fround));
    assert.ok(Math.abs(n[0]/127+.8)<.004&&Math.abs(n[1]/127-.6)<.004);
    assert.deepEqual([...new Uint8Array(data,i*20+15,3)],[255,0,89]);
    assert.equal(new Int16Array(data,i*20+18,1)[0],tags[i]);
  }
});

test('a sub-texel camera move leaves the sun grid fixed without quantizing depth',()=>{
  const snap=t=>{
    const view=new Float32Array(16);
    view[12]=121+t/512;view[13]=-34-t/512;view[14]=.22;
    return stabilizeShadow(view,1024);
  };
  assert.deepEqual(snap(.08),snap(.45));
  assert.equal(snap(.6)[12]-snap(.1)[12],1/512);
  assert.equal(snap(.6)[14],Math.fround(.22));
});

test('a tile changing detail never goes missing while other tiles are queued',()=>{
  const live=new Set(),released=new Set();
  const stream=createSceneryStream({drawSceneryTile(){},sceneryTileSize:10},
    (x,z,lod)=>{const tile={x,z,lod};live.add(tile);return tile},
    tile=>{assert.ok(live.delete(tile));released.add(tile)},3);
  for(let i=0;i<18;i++)stream.update(0,0);
  const before=[...live].filter(({x,z})=>Math.hypot(x-1,z)<=3);
  stream.update(10,0);
  for(const tile of before)assert.ok([...live].some(t=>t.x===tile.x&&t.z===tile.z));
  for(let i=0;i<18;i++)stream.update(10,0);
  for(const {x,z,lod} of live)assert.equal(lod,Math.hypot(x-1,z)<1.66?0:1);
  stream.dispose();
  assert.equal(live.size,0);assert.ok(released.size>29);
});

test('blink and speech follow the head without disturbing the rest of the skeleton',()=>{
  const p={pose:'talk',color:'#b05f45'},mesh=actorGeometry(p);
  const localGap=(bone,t,pinned=false)=>{
    // The upper lip now follows the head. Measure the free edge of the
    // lower lip and the attached edge separately at the midline.
    const m=actorMovement(p,t,mesh),v=mesh.vertices.find(v=>v[3]===bone&&
      (bone!==38||(!v[0]&&!!v[4]===pinned)));
    const a=articulatePoint(v,m),b=articulatePoint([...v.slice(0,3),32],m);
    return Math.hypot(...a.map((x,i)=>x-b[i]));
  };
  assert.ok(localGap(37,.10)<1e-5);
  assert.ok(localGap(37,.36)>.02);
  assert.ok(localGap(38,.10)>.004);
  assert.ok(localGap(38,.10,true)<.0001);
  const a=actorMovement(p,1,mesh).matrices.slice();
  p.x=19.99;p.z=36.01;
  assert.deepEqual(actorMovement(p,1,mesh).matrices,a);
});

test('walking and running alternate planted soles without discontinuities across a cycle',()=>{
  for(const speed of [1.5,3,7.8]){
    const p={speed,color:'#af614f'},mesh=actorGeometry(p);
    const lifts=[0,0],contact=[0,0];let previous,flight=0,landings=0,both=0;
    for(let step=0;step<=100;step++){
      p.walk=.01+step*Math.PI/50;
      const motion=actorMovement(p,1,mesh);
      const heights=[34,35].map(bone=>Math.min(...mesh.soles.filter(v=>v[3]===bone).map(v=>articulatePoint(v,motion)[1])));
      const floor=Math.min(...heights);
      assert.ok(floor>=.02399);
      if(floor>.0241)flight++;
      else if(previous&&Math.min(...previous)>.0241)landings++;
      if(Math.max(...heights)<.0241)both++;
      for(let i=0;i<2;i++){
        if(heights[i]<.0241)contact[i]++;
        if(previous)assert.ok(Math.abs(previous[i]-heights[i])<.035);
        lifts[i]=Math.max(lifts[i],heights[i]);
      }
      previous=heights;
    }
    assert.ok(lifts.every(h=>h>.05));
    assert.ok(contact.every(n=>n>=18&&n<=65)&&Math.abs(contact[0]-contact[1])<=2);
    if(speed<2.2){
      assert.equal(flight,0);
      assert.ok(both>5&&both<26);
    }else{
      assert.equal(landings,2);
      assert.equal(both,0);
      assert.ok(speed>6?flight>36&&flight<65:flight>4&&flight<27);
    }
  }
});

test('coastal palms keep a static trunk and bounded wind-responsive fronds',()=>{
  let leaves=0,bark=0;
  coastalPalm({
    tri(a,b,c,color,tag){
      assert.equal(tag,28);
      for(const p of [a,b,c])assert.ok(p.every(Number.isFinite)&&p[1]>4&&p[1]<13);
      leaves++;
    },
    quad(){bark++}
  },0,0,9,.44);
  assert.ok(bark>0&&leaves>0&&leaves<400);
});

test('room light map separates local lamp colour and floor occlusion',()=>{
  const lamp={ctr:[-2,2,0],emit:true,col:'#ff9333'};
  const scene={bounds:[-5,5,-5,5],faces:[lamp],obstacles:[{l:1,r:3,n:-1,s:1}]};
  const {pixels,size,uv}=bakeRoomLighting(scene);
  const sample=(x,z)=>{
    const i=4*(Math.floor((x-uv[0])*uv[2]*size)+size*Math.floor((z-uv[1])*uv[3]*size));
    return pixels.slice(i,i+4);
  };
  const light=sample(-2,0),shadow=sample(2,0);
  assert.ok(light[0]>light[1]&&light[1]>light[2]&&light[3]===0);
  assert.equal(shadow[3],255);
  assert.ok(sample(3.2,0)[3]>0&&sample(3.2,0)[3]<255);
  assert.equal(sample(4,0)[3],0);
  scene.faces.push(lamp);
  assert.deepEqual(bakeRoomLighting(scene).pixels,pixels);
  assert.equal(bakeRoomLighting({faces:[]}),null);
});

test('a listener lowers the arm without moving cinematic props out of the hand',()=>{
  const person={pose:'watch'};
  const listener=actorGeometry(person),holder=actorGeometry({...person,cinemaProp:'letter'});
  assert.notEqual(listener,holder);
  assert.ok(listener.hands.right[1]<1);
  assert.deepEqual(holder.hands.right,[.23,1.28,-.284]);
});

test('seated legs clear the vehicle underside and match the start of an exit',async()=>{
  const {seatedActors}=await import('../vehicle-cabin.js');
  const {doorPassage}=await import('../vehicle-boarding.js');
  for(const style of ['sport','coupe','sedan','suv','van']){
    const vehicle={style,x:0,z:0,a:0,id:4,driver:'traffic'};
    const [seat]=seatedActors(vehicle,[1,1,3],{height:0,pitch:0,bank:0});
    const mesh=actorGeometry(seat);
    const soles=p=>{
      const motion=actorMovement(p,1,mesh);
      return mesh.soles.map(v=>articulatePoint(v,motion)[1]+p.y);
    };
    const inside=soles(seat);
    assert.ok(Math.min(...inside)>.30,style);
    const exiting={...seat};delete exiting.seatFloor;
    doorPassage(vehicle,exiting,0);
    assert.deepEqual(soles(exiting),inside);
    let prev=inside;
    for(let i=1;i<=60;i++){
      doorPassage(vehicle,exiting,i/60);
      const step=soles(exiting);
      assert.ok(step.every((v,k)=>Math.abs(v-prev[k])<.055),style+' exit '+i);
      prev=step;
    }
  }
});

test('near wildlife lighting follows the articulated surface in all 48 rigs',async()=>{
  const {animalTriangles,faunaSpecies}=await import('../wilderness-fauna.js');
  for(const {id} of faunaSpecies){
    const p={species:id,x:2,y:3,z:-1,a:.6,pitch:.2,roll:.03,behavior:'walk'};
    const flat=[],smooth=[];
    animalTriangles(p,1,0,(a,b,c)=>flat.push(...a,...b,...c));
    animalTriangles(p,1,0,(a,b,c,col,material,normals)=>{
      smooth.push(...a,...b,...c);
      for(const n of normals)assert.ok(Math.abs(1-Math.hypot(...n))<1e-6,id);
    },true);
    assert.deepEqual(smooth,flat,id);
  }
});

test('a wader unfolds its wings through takeoff without a geometry jump',async()=>{
  const {animalTriangles}=await import('../wilderness-fauna.js');
  const bird={species:'greatBlueHeron',x:0,y:0,z:0,a:0,behavior:'flee'};
  function frame(flight){
    const xs=[];
    animalTriangles({...bird,flight,airborne:flight>.15},.2,0,(a,b,c)=>xs.push(a[0],b[0],c[0]));
    return xs;
  }
  const start=frame(.15),end=frame(.8);
  assert.ok(Math.max(...end)>1.4*Math.max(...start));
  let previous=start;
  for(let step=1;step<=65;step++){
    const next=frame(.15+step*.01);
    assert.ok(next.every((n,i)=>Math.abs(n-previous[i])<.04));
    previous=next;
  }
});

test('batched city uploads keep block offsets and every packed byte intact',async()=>{
  const {uploadBlocks}=await import('../mesh-buffer.js');
  const sizes=[12,27,60000,153,36];
  const parts=sizes.map((count,k)=>{
    const v=new Float32Array(count*10);
    for(let i=0;i<count;i++)v.set([k*714,i/2,-132.44,0,1,0,.2,k/6,.87,k===1?27:k],i*10);
    return {v};
  });
  const packed=Buffer.concat(parts.map(({v})=>Buffer.from(packMesh(v))));
  const out=Buffer.alloc(packed.byteLength);
  let uploads=0;
  uploadBlocks(parts,(offset,data)=>{out.set(data,offset);uploads++});
  assert.equal(uploads,3);
  for(const [k,part] of parts.entries()){
    assert.equal(part.first,sizes.slice(0,k).reduce((n,size)=>n+size,0));
    assert.equal(part.count,sizes[k]);
    assert.equal(part.v,null);
  }
  assert.ok(out.equals(packed));
});
