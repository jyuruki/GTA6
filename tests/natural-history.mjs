import test from 'node:test';
import assert from 'node:assert/strict';
import field from '../studio-field.js';
import focus from '../studio-field-portraits.js';
import {animalTriangles,preparePortraits,faunaSpecies,createWildernessFauna} from '../wilderness-fauna.js';
import {faunaRig,poseFauna} from '../wilderness-fauna-rig.js';
import {drawWildlife,wildlifeContacts} from '../wildlife-draw.js';

// Check the exported, quantised geometry. Coincident triangles can survive the
// modelling pass if rounding brings two of the original vertices together.
function inspect(asset,name){
  const rig=faunaRig(asset);
  const seen=new Set();
  for(const {p,b} of rig.verts){
    assert.ok(p.every(Number.isFinite),name);
    assert.ok(b===-1||rig.joints[b],name);
  }
  for(const [a,b,c,col] of rig.tris){
    assert.match(col,/^#[0-9a-f]{6}$/i,name);
    const v=[rig.verts[a].p,rig.verts[b].p,rig.verts[c].p];
    const u=v[1].map((n,i)=>n-v[0][i]),w=v[2].map((n,i)=>n-v[0][i]);
    const area=Math.hypot(u[1]*w[2]-w[1]*u[2],u[2]*w[0]-w[2]*u[0],u[0]*w[1]-w[0]*u[1]);
    assert.ok(area>1e-10,name+' zero area');
    const key=v.map(p=>p.join(',')).sort().join(' ');
    assert.ok(!seen.has(key),name+' duplicate face');
    seen.add(key);
  }
  return rig;
}

test('all 147 exported wildlife meshes have clean faces and bounded draw costs',()=>{
  const names=[...faunaSpecies.map(s=>s.id),'doe'];
  assert.equal(Object.keys(field).length,names.length*2);
  assert.equal(Object.keys(focus).length,names.length);
  for(const id of names){
    const portrait=focus[id+'Focus'];
    const high=inspect(portrait,id+' focus'),near=inspect(field[id],id),far=inspect(field[id+'Far'],id+' far');
    assert.ok(high.tris.length<=4900&&near.tris.length<=620&&far.tris.length<=150,id);
    assert.ok(far.tris.length<near.tris.length&&near.tris.length<high.tris.length,id);
    assert.deepEqual(portrait.meta.rig,field[id].meta.rig,id);
    for(const [i,j] of high.joints.entries())assert.ok(j.parent<i&&j.parent>=-1,id);
  }
});

test('close-up meshes use moving local joints and transform all normals with the animal',async()=>{
  assert.equal(await preparePortraits(),focus);
  for(const {id,gait} of faunaSpecies){
    const rig=faunaRig(focus[id+'Focus']);
    const air=['flier','flutter','soarer'].includes(gait);
    const a={x:1200,y:27,z:-3250,a:1.5,pitch:.15,roll:.05,species:id,behavior:air?'fly':gait==='swimmer'?'swim':'walk',airborne:air};
    function frame(t){
      poseFauna(rig,a,t,()=>{},true);
      for(const n of rig.normals.current)assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6,id);
      const p=rig.points[0];
      return rig.points.map(q=>Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2]));
    }
    const p=frame(.11),q=frame(1.04);
    assert.ok(p.every(Number.isFinite)&&q.every(Number.isFinite),id);
    assert.ok(p.some((d,i)=>Math.abs(d-q[i])>1e-6),id);
  }
});

test('antlerless deer keep the same grazing reach and four contacts at every close detail',async()=>{
  await preparePortraits();
  const deer={species:'whiteTailedDeer',x:1,y:.012,z:1,a:0,scale:1,behavior:'forage',antlers:false};
  for(const lod of [1,0,'portrait']){
    const count=a=>animalTriangles(a,0,lod,()=>{});
    if(lod!==1)assert.ok(count(deer)<count({...deer,antlers:true}));
    for(let i=0;i<128;i++){
      let nose=Infinity;
      animalTriangles(deer,i*.09,lod,(a,b,c,col)=>{
        if(col==='#3e3832')nose=Math.min(nose,a[1],b[1],c[1]);
      });
      assert.ok(nose>.01&&nose<.045,lod+' nose elevation '+nose);
    }
    if(lod===1)continue;
    const marks=[],contact=wildlifeContacts(()=>0,(...args)=>marks.push(args));
    animalTriangles(deer,0,lod,()=>{},false,contact);
    assert.equal(marks.length,5);
    assert.ok(marks.every(m=>m[6]>0&&m[6]<1));
    marks.length=0;
    animalTriangles({...deer,y:4},0,lod,()=>{},false,contact);
    assert.ok(marks.every(m=>m[6]===0));
  }
});

test('offscreen animals do not consume the portrait budget and the closest group keeps its detail near the threshold',()=>{
  const animal=x=>({x,y:0,z:0,radius:1,species:'bobcat'});
  const dummy=()=>{};
  function draw(animals,software=false){
    const result=[];
    drawWildlife({animals,time:0,triangles:(a,t,lod,emit,smooth,shadow)=>result.push({lod,smooth,shadow})},[0,0,0],x=>x>0,dummy,software,dummy);
    return result;
  }
  const actors=Array.from({length:30},(_,i)=>animal((i+1)*.14));
  actors[0].water=true;
  actors[1].airborne=true;
  const gpu=draw([animal(-1),...actors]),cpu=draw(actors,true);
  assert.equal(gpu.length,24);
  assert.equal(cpu.length,14);
  for(const [results,portraits,regular] of [[gpu,2,3],[cpu,1,2]]){
    assert.equal(results.filter(r=>r.lod==='portrait').length,portraits);
    assert.equal(results.filter(r=>r.lod===0).length,regular);
    assert.ok(!results[0].shadow&&!results[1].shadow&&results[2].shadow===dummy);
  }
  assert.ok(gpu[0].smooth&&!cpu[0].smooth);
  const cat=animal(11);
  for(const [d,expected] of [[11,'portrait'],[13,'portrait'],[15,0],[13,0],[11,'portrait'],[41,0],[45,0],[50,1],[45,1]]){
    cat.x=d;
    assert.equal(draw([cat])[0].lod,expected);
  }
});

test('ground animals reject a steep cross-slope even on terrain marked as forest',()=>{
  function population(slope){
    const fauna=createWildernessFauna({kind:'state',bounds:{minX:-600,minZ:-600,maxX:600,maxZ:600},
      terrain:()=> 'forest',landHeightAt:(x,z)=>100+slope*(x+z)});
    let ground=0;
    for(let x=-360;x<360;x+=150){
      const actors=fauna.update(.16,{x,z:-120},0,.44);
      for(const animal of actors)if(!animal.airborne)ground++;
    }
    return ground;
  }
  assert.ok(population(.07)>0);
  assert.equal(population(.64),0);
});
