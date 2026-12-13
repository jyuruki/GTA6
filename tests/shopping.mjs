import test from 'node:test';
import assert from 'node:assert/strict';
import {products,basketLimit} from '../kitchen.js';
import {geometry} from '../interior.js';
import {buildCivicVenue} from '../civic-venues.js';
import {openFloor,routeToNode,clearLeg} from '../venue-routes.js';
import {basketFloor,turnClear} from '../basket-path.js';
import {packBasket,packedPoint} from '../basket-pack.js';
import {basketGrip,basketSocket,basketGeometry,shopLoad} from '../shopping.js';
import {phonePoint} from '../handset.js';
import {actorGeometry,actorMovement,actorKey,articulatePoint} from '../actor-model.js';
import {jointIndex} from '../actor-skin.js';
import {strideSnapshot,trackStride} from '../locomotion.js';
import {studioMesh} from '../studio-mesh.js';
import {boundsOf} from '../room-visibility.js';
import market from '../studio-market.js';
import trugs from '../studio-trug.js';
import phones from '../studio-handset.js';

const thorough=process.env.MARKET_BENCH==='1';
const grove='palmmarket',port='gellhornmarket';
const dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]);
const leads=[{lead:'Lucia'},{lead:'Jason'}];
const cast=[...leads,...['Yvette','Gil','Lin','Andre','Sora','Emil','Paloma','Victor'].map(portrait=>({portrait}))];
const shop=id=>buildCivicVenue('grocery',geometry(false,true),(width,height)=>({width,height}),{id,name:'Market'});
const points=model=>studioMesh(model).flatMap(p=>p.vertices);
const place=(v,bone,state)=>articulatePoint([...v,bone],state);
function local(m,bone,[u,v,w]){
  const i=16*jointIndex[bone],x=u-m[i+12],y=v-m[i+13],z=w-m[i+14];
  const c=k=>x*m[k]+y*m[k+1]+z*m[k+2];
  return [c(i),c(i+4),c(i+8)];
}

test('six loose limes sit in two rows on the bottom and their stems alternate',()=>{
  const {items}=packBasket({lime:6});
  assert.equal(new Set(items.map(v=>v.z)).size,2);
  for(const [i,v] of items.entries()){
    assert.equal(v.spin,i%2===1);
    assert.equal(v.scale,1);
    assert(Math.abs(Math.min(...points(market.lime).map(p=>packedPoint(v,p)[1]))-.0226)<1e-6);
  }
});

test('both basket meshes protect the same interior and every packed portion has support',()=>{
  const boxes={};
  assert.deepEqual(trugs.TrugLo.meta,trugs.Trug.meta);
  assert(points(trugs.TrugLo).length<points(trugs.Trug).length*.16);
  for(const {id} of products){
    boxes[id]=boundsOf(points(market[id]));
    assert.deepEqual(boundsOf(points(trugs[id])),boxes[id],id);
  }
  let seed=171984,normal=0,minimum=1,portions=0;
  const n=products.length,total=thorough?10000:512;
  const random=()=>Math.floor((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296*n);
  for(let i=0;i<total;i++){
    const order={};
    for(let j=0;j<basketLimit;j++){
      const pick=i<n?i:i<n+n*n?(j<8?(i-n)%n:Math.floor((i-n)/n)):random();
      const id=products[pick].id;
      order[id]=(order[id]||0)+1;
    }
    const load=packBasket(order),prior=[];
    assert.equal(load.items.length,basketLimit);
    if(load.items[0].scale===1)normal++;
    for(const item of load.items){
      minimum=Math.min(minimum,item.scale);
      const src=boxes[item.model],a=packedPoint(item,src),b=packedPoint(item,src.slice(3));
      const box=a.map((v,k)=>Math.min(v,b[k])).concat(a.map((v,k)=>Math.max(v,b[k])));
      const [x,y,z,r,t,s]=box;
      assert(x>=-.251&&r<=.251&&z>=-.158&&s<=.158&&t<=.341001);
      let gap=y-trugs.Trug.meta.floor;
      for(const [u,h,v,right,top,back,model] of prior){
        assert(Math.max(u-r,x-right,v-s,z-back,h-t,y-top)>.00039);
        if(u<=x+.00001&&v<=z+.00001&&right>=r-.00001&&back>=s-.00001){
          if(y-top<.00061)assert(!['avocado','orange','lime','tomato','onion','pepper','garlic'].includes(model));
          gap=Math.min(gap,y-top);
        }
      }
      assert(gap>=0&&gap<.00061);
      prior.push([...box,item.model]);portions++;
    }
  }
  assert(minimum>.8);
  if(thorough)console.log({portions,normal,minimum});
});

test('the basket follows the actual order, with one drawing per store and distance',()=>{
  const o={bread:1,milk:2};
  assert.equal(packBasket({}),null);
  const a=shopLoad({},grove,o),b=shopLoad({},port,{milk:2,bread:1});
  assert.equal(a.load,b.load);assert.notEqual(a.key,b.key);
  const mesh=basketGeometry(a,true);
  assert.equal(mesh,basketGeometry(a,true));
  assert.notEqual(mesh,basketGeometry(b,true));
  assert(mesh.vertices.every(v=>v[3]===36));
  assert(basketGeometry(a,false).faces.length<mesh.faces.length*.4);
  o.bread++;delete o.milk;
  assert.equal(packBasket(o).count,2);assert.notEqual(a.load,packBasket(o));
  delete o.bread;
  assert.equal(shopLoad({},grove,o),null);
  for(const p of [{pose:'sit'},{swimming:true},{carryParcel:true},{returning:true},{duel:{}},{fallen:1}]){
    assert.equal(shopLoad(p,port,{rice:2}),null);
  }
});

test('the handle follows the curled palm and stays outside the leg at both detail levels',()=>{
  let minimum=1,samples=0,palm=0;
  const grip=shopLoad({},port,{milk:2,eggs:3,bread:2,avocado:6});
  const count=thorough?40:9;
  for(const person of cast)for(const scale of thorough?[1,.922,1.072]:[1]){
    for(const pose of ['idle','watch','phone','walk']){
      const p={...person,pose,scale,shopBag:grip};
      const body=actorGeometry(p),j=body.pivots,socket=basketSocket(body,p.scale);
      const near=body.vertices.filter(v=>[0,10,14,34,11,15,35,33].includes(v[3])&&v[1]<1.34);
      const far=actorGeometry(p,false);
      for(const speed of pose==='walk'?[.08,.9,1.47,2.95,4.83,6.71]:[0])for(let i=0;i<count;i++){
        const t=i/24;
        p.speed=speed;p.walk=speed?i*2*Math.PI/count:0;
        const state=actorMovement(p,t,body);
        const handle=place(basketGrip,36,state);
        palm=Math.max(palm,dist(handle,place(socket,39,state)));
        for(const [a,b] of [[12,16],[16,39],[13,17],[17,40]]){
          const length=dist(place(j[a],a,state),place(j[b],b,state));
          assert(Math.abs(length-dist(j[a],j[b]))<1e-6);
        }
        for(const v of near){
          const [x,y,z]=local(state.matrices,36,articulatePoint(v,state));
          minimum=Math.min(minimum,Math.max(Math.abs(x)-.29,Math.abs(z)-.19,y-.262,-y));
        }
        const lo=actorMovement(p,t,far);
        assert(dist(handle,place(basketGrip,36,lo))<.00031);
        samples++;
      }
    }
  }
  assert(minimum>.009&&palm<1e-6);
  if(thorough)console.log({samples,minimum,palm});
});

test('calls and reading use the same phone without stretching the wrist or piercing the glass',()=>{
  const half=phones.Handset.meta.size.map(n=>n/2);
  const a=[0,0,0],b=[half[0],0,0];
  const handset=points(phones.Handset).length;
  for(const actor of cast){
    const p={...actor,pose:'phone'};
    const mesh=actorGeometry(p),j=mesh.pivots;
    assert.equal(mesh.ear,actorGeometry(p,false).ear);
    assert(mesh.skinned&&actorGeometry(p,false).skinned);
    assert(mesh.vertices.slice(-handset).every(v=>v[3]===40));
    const center=phonePoint(mesh,a);
    const edges=[b,[0,half[1],0],[0,0,half[2]]].map(v=>phonePoint(mesh,v));
    const hand=mesh.vertices.slice(0,-handset).filter(v=>[40,42,44,46].includes(v[3]));
    for(let i=0;i<=14;i++){
      if(i>3)p.shopList={read:(i-4)/10};
      const t=i*.32,m=actorMovement(p,t,mesh),c=place(center,40,m);
      const directions=edges.map((e,r)=>place(e,40,m).map((n,k)=>(n-c[k])/half[r]));
      if(!p.shopList){
        const anchor=place([mesh.ear,j[32][1]+.039,j[32][2]-.055],32,m);
        assert(dist(anchor,c)<.0021);
      }
      const gaps=[Infinity,Infinity,Infinity,Infinity];
      for(const v of hand){
        const u=articulatePoint(v,m).map((x,k)=>x-c[k]);
        const d=directions.map(axis=>axis[0]*u[0]+axis[1]*u[1]+axis[2]*u[2]);
        const k=(v[3]-40)/2;
        gaps[k]=Math.min(gaps[k],Math.max(...d.map((n,j)=>Math.abs(n)-half[j])));
        if(Math.abs(d[0])<.033&&Math.abs(d[1])<.071)assert(d[2]<half[2]+.001);
      }
      assert(Math.min(...gaps)>-.0035&&Math.min(...gaps)<.004);
    }
  }
});

test('the lead keeps identical planted contacts in a disposable frame, on level floors and outside',()=>{
  for(const ground of [null,(x,z)=>.054*z+.013*x]){
    const p={lead:'Lucia',x:3.7,z:2.8,a:1},mesh=actorGeometry(p);
    for(let tick=0;tick<137;tick++){
      const t=tick/60;
      p.a+=.007;
      const d=tick<122?1.45/60:0;
      p.x+=d*Math.sin(p.a);p.z-=d*Math.cos(p.a);
      trackStride(p,1/60,d,p.a,ground);
      const frame={...p,footwork:strideSnapshot(p)};
      const base=actorMovement(p,t,mesh,ground);
      const drawn=actorMovement(frame,t,mesh,ground);
      assert.deepEqual(drawn.matrices,base.matrices);
    }
  }
});

test('every loaded shopping route reaches the register and the street, including restored positions',()=>{
  const scene=shop(grove),plan=basketFloor(scene);
  const places=[...scene.nodes,{x:0,z:7.7}].map(node=>turnClear(plan,node));
  for(const a of places)for(const b of places){
    const path=routeToNode(plan,a,b);
    assert(path);
    let p=a;
    for(const q of path){
      assert(clearLeg(plan,p,q));p=q;
    }
  }
  let samples=0;
  const step=thorough?.32:1.02;
  for(let x=-10.68;x<10.7;x+=step)for(let z=-7.64;z<7.7;z+=step){
    if(!openFloor(scene,x,z))continue;
    const pos=turnClear(plan,{x,z});
    assert(openFloor(plan,pos.x,pos.z));
    assert(routeToNode(plan,pos,places[0]));
    samples++;
  }
  if(thorough)console.log({samples});
});

test('a shopper checks the screen without skipping a step, losing a planted foot or hitting the furniture',()=>{
  const dt=thorough?.01:1/36;
  let peak=0,clearance=Infinity,samples=0;
  for(const id of [grove,port]){
    const room=shop(id);
    for(const person of room.liveActors.filter(a=>a.route)){
      const p={...person,indoorSite:id};
      let mesh,prior;
      for(let i=0;i<=23/dt;i++){
        const t=i*dt,at=person.route(t);
        Object.assign(p,at,at.activity);
        mesh??=actorGeometry(p);
        assert.equal(actorKey(p),mesh.key);
        const m=actorMovement(p,t,mesh),c=Math.cos(p.a),s=Math.sin(p.a);
        const world=(v,bone)=>{
          const [x,y,z]=place(v,bone,m);
          return [p.x+c*x-s*z,y,p.z+c*z+s*x];
        };
        const phone=world(phonePoint(mesh,[0,0,0]),40);
        const bag=world(basketGrip,36),feet=[34,35].map(j=>world(mesh.pivots[j],j));
        const planted=p.footwork?.feet.map(q=>q.contact);
        if(prior){
          assert(dist(prior.bag,bag)<dt*2&&dist(prior.phone,phone)<dt*2.4);
          for(let k=0;k<2;k++){
            if(prior.planted?.[k]&&planted?.[k])peak=Math.max(peak,dist(prior.feet[k],feet[k])/dt);
          }
        }
        const pts=[phone,world(mesh.pivots[17],17)];
        for(let k=0;k<8;k++)pts.push(world([k&1?.287:-.287,k&2?.262:0,k&4?.19:-.19],36));
        for(const [x,y,z] of pts){
          assert(y>.2);
          for(const b of room.obstacles)clearance=Math.min(clearance,Math.max(b.l-x,x-b.r,b.n-z,z-b.s));
        }
        prior={bag,phone,feet,planted};samples++;
      }
    }
  }
  assert(peak<.0003&&clearance>.19);
  if(thorough)console.log({samples,peak,clearance});
});
