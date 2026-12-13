import test from 'node:test';
import assert from 'node:assert/strict';
import {buildStateWorld} from '../state-world.js';
import {createCollisionWorld} from '../physics.js';
import {studioMesh} from '../studio-mesh.js';
import {quayMesh,visitQuays} from '../quay-art.js';
import {watchField,watchShade} from '../watch-sites.js';
import {sandContacts} from '../strand-light.js';
import library from '../studio-watch.js';

const empty=()=>{};
const mesh={quad:empty,tri:empty,cyl:empty,box:empty};
const near=(x,y,tol=1e-8)=>assert(Math.abs(x-y)<tol,`${x} vs ${y}`);
const at=(p,u,v=0)=>({x:p.x+p.c*u-p.s*v,z:p.z+p.s*u+p.c*v});
const w=buildStateWorld(mesh),patrol=w.watch,{sites,stations}=patrol;
const spatial=createCollisionWorld(w);
const count=name=>sites.filter(p=>p.name===name).length;

test('the 13 Blender objects have complete palettes, unique surface triangles and three budgets',()=>{
  const {deck,depth,run,lane,pitch,drop}=library.PatrolDeck.meta;
  const span=new Map();
  let total=0;
  assert.equal(Object.keys(library).length,13);
  for(const [name,model] of Object.entries(library)){
    const geometry=new Set();
    for(const {vertices,faces,bone} of studioMesh(model)){
      assert([0,1,2].includes(bone));
      for(const {slot,ids} of faces){
        assert.match(model.palette[slot],/^#[0-9a-f]{6}$/);
        assert(ids.length===3||ids.length===4);
        const points=ids.map(i=>vertices[i]);
        assert(points.flat().every(Number.isFinite));
        for(let k=1;k<ids.length-1;k++){
          const p=[points[0],points[k],points[k+1]],key=p.slice().sort().join('/');
          assert(!geometry.has(key),name+' duplicate '+key);
          geometry.add(key);
          const edge=q=>q.map((v,j)=>v-p[0][j]);
          const [x,y,z]=edge(p[1]),[a,b,c]=edge(p[2]);
          assert(Math.hypot(y*c-z*b,z*a-x*c,x*b-y*a)>1e-11);
          total++;
        }
        if(name==='PatrolDeck'&&['cedar','pine','oak','plank','bleached'].includes(slot)){
          const u=Math.min(...points.map(p=>p[0]));
          assert(!span.has(u));span.set(u,points);
          for(const [x,y,z] of points){
            near(Math.abs(z),u<deck?depth:lane);
            near(y,-drop*Math.max(0,x-deck)/run,.000051);
          }
        }
      }
    }
  }
  assert(total>11500&&total<13500);
  assert.equal(span.size,(2*deck+run)/pitch);
  for(let u=-deck;u<deck+run;u+=pitch)assert(span.has(u));
  for(const name of new Set(sites.map(p=>p.name))){
    let triangles=0,low,mid;
    const face=(points,color)=>{
      assert.match(color,/^#[0-9a-f]{6}$/);
      assert(points.flat().every(Number.isFinite));
      triangles+=points.length-2;
    };
    for(let level=0;level<=2;level++){
      triangles=0;
      quayMesh({tri:(a,b,c,col)=>face([a,b,c],col),quad:(a,b,c,d,col)=>face([a,b,c,d],col)},name,level);
      assert(triangles>0);
      if(!level)low=triangles;
      if(level===1)mid=triangles;
    }
    assert(low<=mid&&mid<=triangles);
    if(/Shade|Sling/.test(name))assert.equal(low,name.endsWith('Sling')?34:40);
    if(/Shade|Sling/.test(name))assert(triangles>700);
  }
});

test('a player can reach each service window on foot without climbing a rail or stepping through sand',()=>{
  let probes=0,maximum=0;
  const {deck,lane,run,drop}=library.PatrolDeck.meta;
  for(const p of stations){
    for(let j=-12;j<=12;j++){
      let prev;
      for(let i=0;i<=1140;i++){
        const u=1.23+.01*i,v=.05*j;
        const t=at(p,u,v),{x,z}=t;
        const y=w.walkHeightAt(x,z),sand=w.strand.height(x,z);
        assert(!spatial.hit(t,.36)&&w.ground(x,z)==='land');
        if(u<=deck+run){
          near(y,Math.max(sand,p.y-drop*Math.max(0,u-deck)/run));
          const planks=p.y-drop*Math.max(0,u-deck)/run;
          assert.equal(w.surface(x,z),planks>sand?'paved':'sand');
        }else near(y,sand);
        if(prev!=null)maximum=Math.max(maximum,Math.abs(prev-y));
        prev=y;probes++;
      }
    }
    assert(!spatial.hit(p.counter,.382)&&spatial.hit(at(p,.611),.36));
    near(w.heightAt(p.counter.x,p.counter.z),p.y);
    for(const side of [-1,1]){
      for(let i=0;i<80;i++)assert(spatial.hit(at(p,deck+i*.1,side*lane),.315));
      for(let i=-24;i<25;i++)assert(spatial.hit(at(p,i*.1,3.19*side),.315));
    }
  }
  assert.equal(probes,85575);
  near(maximum,drop/(run*100));
});

test('every crossing runs to the surf and both lanes stay clear around the elbows and return legs',()=>{
  for(const i of w.strand.crossings.keys()){
    for(let n=0;n<2500;n++){
      const p=w.strand.crossing(i,.1*n);
      if(p.y==null)break;
      assert(!spatial.hit(p,.44));
    }
  }
  assert.equal(stations.length,3);
  assert.equal(count('StartSail'),6);
  assert.equal(count('TurnBuoy'),12);
  let shortest=0;
  for(const station of stations){
    const {gates,start,apron}=station;
    assert(!spatial.hit(apron,.44));
    assert.equal(w.ground(start.x,start.z),'land');
    near(gates.at(-1).x,start.x);near(gates.at(-1).z,start.z);
    assert(station.distance>shortest);
    shortest=station.distance;
    for(let k=1;k<gates.length;k++){
      const a=gates[k-1],b=gates[k];
      if(b.kind!=='beach')assert.equal(w.ground(b.x,b.z),'water');
      const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
      near(b.distance,a.distance+len);
      for(let i=0;i<=256;i++)for(const offset of [-1.31,0,1.31]){
        const pt={x:a.x+dx*i/256-dz*offset/len,z:a.z+dz*i/256+dx*offset/len};
        assert(!spatial.hit(pt,.36),station.name+' obstructed on leg '+k);
      }
    }
  }
  for(const p of sites){
    if(p.wave!=null)assert.equal(w.ground(p.x,p.z),'water');
    else assert.equal(w.ground(p.x,p.z),'land');
  }
});

test('camera culling retains course signals, freezes waves on request and skips dry reflections',()=>{
  const p=stations[1],eye=[p.x+14,1.375,p.z];
  function visit(time,mode='colour',reducedMotion=false,origin=eye){
    const out=[];
    visitQuays(w,{time,reducedMotion},origin,()=>true,(n,l,x,y,z,a,d2)=>{
      assert([l,x,y,z,a,d2].every(Number.isFinite));
      if(n in library||n==='BlueSling'||n==='SunsetShade')out.push([n,l,x,y,z,a,d2]);
    },mode);
    return out;
  }
  assert.deepEqual(visit(7),visit(7));
  for(const mode of ['colour','canvas','mirror','sun']){
    assert.deepEqual(visit(7,mode,true),visit(64,mode,true));
    const a=visit(7,mode),b=visit(8,mode);
    assert(a.some(([name])=>name==='PatrolHut'));
    assert(a.some(([name])=>name==='BeachPennant'));
    assert.notDeepEqual(a,b);
    if(mode==='mirror'||mode==='sun')assert(a.every(t=>!t[1]));
    if(mode!=='sun'){
      assert(a.some(([name])=>name==='SprintBuoy'));
      assert(a.some(([name])=>name==='TurnBuoy'));
    }
  }
  assert.deepEqual(visit(2,'colour',false,[0,1.57,0]),[]);
  assert(!visit(2,'mirror',false,[p.x-19,2,p.z]).some(([n])=>n==='PatrolDeck'));
  assert.equal(patrol.lights.length,6);
  for(const l of patrol.lights){
    assert.equal(l.family,8);
    assert(w.roadside.lightsNear(l.x,l.z).includes(l));
    assert(w.roadside.lighting(l.x,l.z).at(l.x,l.z).includes(l));
    assert(l.y-w.strand.height(l.x,l.z)>2.22);
    near(l.y-w.walkHeightAt(l.x,l.z),1.964);
  }
});

test('sand shadows sit underneath chair frames on the same sampler as the dune grass',()=>{
  const {width,height,map}=watchField(patrol);
  assert.equal(count('BeachSling')+count('BlueSling'),116);
  for(const p of sites){
    if(/Sling$/.test(p.name))assert(watchShade(patrol,p.x,p.z)>.48);
    if(p.name==='PatrolDeck')assert(watchShade(patrol,p.x,p.z)>.9);
  }
  for(const p of stations)assert.equal(watchShade(patrol,p.start.x,p.start.z),0);
  for(let j=0;j<height;j++)assert.equal(map[j*width]+map[(j+1)*width-1],0);
  let uploaded;
  const gl={LUMINANCE_ALPHA:6410,getParameter:()=>2048,activeTexture:empty,createTexture:()=>({}),
    bindTexture:empty,uniform1i:empty,texParameteri:empty,generateMipmap:empty,deleteTexture:empty,
    texImage2D(...args){uploaded=args}};
  const t=sandContacts(gl,patrol);
  t.bind({});t.dispose();
  assert.equal(uploaded[2],6410);
  assert.equal(uploaded[8].length,2*width*height);
  for(let i=0;i<map.length;i++)assert.equal(uploaded[8][2*i+1],map[i]);
});
