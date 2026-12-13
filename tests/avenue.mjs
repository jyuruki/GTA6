import test from 'node:test';
import assert from 'node:assert/strict';
import library from '../studio-avenue.js';
import {studioMesh} from '../studio-mesh.js';
import {furnish,lightPosition,streetMesh,visitStreet,projectStreet} from '../avenue.js';
import {cycleSeconds,lensLit,lensMaterial,signalState} from '../road-signals.js';

function separatingEdge(a,b){
  // A shared edge or vertex is fine. Only positive common area can fight.
  return a.some(([x,y],i)=>{
    const [u,v]=a[(i+1)%3],axis=([s,t])=>(s-x)*(v-y)-(t-y)*(u-x);
    const p=a.map(axis),q=b.map(axis);
    return Math.max(...p)<=Math.min(...q)+1e-9||Math.max(...q)<=Math.min(...p)+1e-9;
  });
}

function register(planes,a,b,c,name){
  const [x,y,z]=b.map((v,i)=>v-a[i]),[u,v,w]=c.map((v,i)=>v-a[i]);
  const n=[y*w-z*v,z*u-x*w,x*v-y*u],len=Math.hypot(...n);
  assert.ok(len>1e-9,name+' has a degenerate triangle');
  const axes=n.map(Math.abs),k=axes.indexOf(Math.max(...axes));
  const normal=n.map(t=>t/(len*Math.sign(n[k])));
  const h=normal.reduce((s,t,i)=>s+t*a[i],0);
  const key=[...normal,h].map(t=>Math.round(t*1e5)).join(',');
  if(!planes.has(key))planes.set(key,[]);
  const face=[a,b,c].map(p=>p.filter((_,i)=>i!==k));
  const group=planes.get(key);
  for(const other of group)assert.ok(separatingEdge(face,other)||separatingEdge(other,face),name+' overlaps plane '+key);
  group.push(face);
}

test('all three layers of each exported model have non-overlapping faces after quantization',()=>{
  assert.equal(Object.keys(library).length,13);
  for(const [key,model] of Object.entries(library)){
    const planes=new Map(),levels=new Set();let contacts=0;
    for(const {vertices,faces,occlusion,bone} of studioMesh(model)){
      levels.add(bone);
      if(occlusion){
        assert.equal(occlusion.length,vertices.length);
        for(const value of occlusion){assert.ok(value>=0&&value<=15);if(value)contacts++}
      }
      for(const {ids,slot} of faces){
        assert.ok(model.palette[slot],key+'/'+slot);
        const [a,b,c,d]=ids.map(i=>vertices[i]);
        register(planes,a,b,c,key);
        if(d)register(planes,a,c,d,key);
      }
    }
    assert.ok(contacts>0,key);
    assert.deepEqual([...levels].sort(),[0,1,2]);
  }
});

function places(kind,values={}){
  const entries=[];
  furnish({street:p=>entries.push(p)},{kind,x:4300,y:1.4,z:-2870,a:2.8,...values},0);
  return entries;
}
const mast={head:{x:4292,y:6.4,z:-2870},arm:{group:0,offset:28}};
test('caster and wall bounds include hardware and all shade panels, even on long signal spans',()=>{
  const street=['lamp','beachLamp','bench','bin','parasol','shelter','tree','guide','bend'].flatMap(kind=>places(kind));
  street.push(...places('lamp',{h:8.8}),...places('signal',mast));
  assert.deepEqual(new Set(street.map(p=>p.model.name)),new Set(Object.keys(library)));
  for(const {model:m} of street)for(const p of studioMesh(m.model)){
    for(const [x,y,z] of p.vertices){
      const radial=Math.hypot(x*m.scale,z);
      assert.ok(radial<=m.width,m.name+' horizontal bound '+radial);
      assert.ok(Math.hypot(radial,y-m.y)<=m.r,m.name+' sphere '+Math.hypot(radial,y-m.y));
    }
  }
});

test('the head has three real lens surfaces at every detail, keyed to each phase of the same road clock',()=>{
  for(let i=0;i<cycleSeconds;i++){
    const arm={group:i%2,offset:i},e=places('signal',{...mast,arm,wire:true});
    assert.equal(e.length,2);
    for(const level of [0,1,2]){
      const lenses=new Set();
      streetMesh({tri(a,b,c,color,mat){if(mat>=40)lenses.add(mat)}},e[1].model.key,level);
      assert.deepEqual(lenses,new Set([0,1,2].map(k=>lensMaterial(arm,k))));
      for(let t=-1;t<=cycleSeconds;t++){
        const active=[...lenses].filter(mat=>lensLit(mat,t)).map(mat=>['red','yellow','green'][(mat-40)%3]);
        assert.deepEqual(active,[signalState(t,arm.offset,arm.group)]);
      }
    }
  }
});

test('the bulb and light source turn together and culled or fallen fixtures never draw upright',()=>{
  for(const p of [...places('lamp',{h:8.8}),...places('lamp',{h:7.2}),...places('beachLamp')]){
    const {x,y,z,a,model,item}=p;
    const [u,h,w]=model.model.meta.light;
    assert.deepEqual(lightPosition(item),{x:x+u*Math.cos(a)-w*Math.sin(a),y:y+h,z:z+u*Math.sin(a)+w*Math.cos(a)});
    const stream=[{street:[p]}],eye=[x,y+1,z];
    for(const pass of ['colour','sun','canvas']){
      const levels=[];
      const take=(key,n)=>levels.push(n);
      visitStreet(stream,{},eye,()=>true,take,pass);
      assert.deepEqual(levels,[pass==='sun'?1:2]);
      visitStreet(stream,{},eye,()=>false,take,pass);
      visitStreet(stream,{},[0,0,0],()=>true,take,pass);
      assert.equal(levels.length,1);
    }
    let faces=0;
    const paint=()=>faces++;
    projectStreet(stream,{},eye,()=>true,paint);assert.ok(faces>100);
    item.loose={};
    const stable=faces;
    projectStreet(stream,{},eye,()=>true,paint);
    visitStreet(stream,{},eye,()=>true,paint);
    visitStreet(stream,{},eye,()=>true,paint,'sun');
    assert.equal(faces,stable);
  }
});
