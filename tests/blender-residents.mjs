import {test} from 'node:test';
import assert from 'node:assert/strict';
import residents from '../studio-residents.js';
import leads from '../studio-actors.js';
import {studioMesh} from '../studio-mesh.js';
import {actorColor} from '../human-appearance.js';
import {actorGeometry,actorKey,actorMovement,articulatePoint} from '../actor-model.js';
import {residentStyle} from '../resident-style.js';
import {seatedActors,driverIdentity} from '../vehicle-cabin.js';
import {createCastDetail} from '../cast-detail.js';

const portraits=Object.keys(residents).filter(k=>residents[k].meta?.name===k);
const levels=[true,'mid',false];
const dye=/^#[a-f0-9]{6}$/i;
const tri=m=>m.faces.reduce((n,f)=>n+f.ids.length-2,0);

test('Blender resident kit is indexed, bounded, lit and complete at every distance',()=>{
  assert.equal(portraits.length,8);
  assert(JSON.stringify(residents).length<650000);
  const cuts=Object.keys(residents).filter(k=>!residents[k].meta&&residents[k+'Lo']);
  assert.equal(cuts.length,14);
  for(const [key,model] of Object.entries({...leads,...residents})){
    const parts=studioMesh(model);
    assert(parts.length>0);
    assert.equal(parts,studioMesh(model));
    for(const part of parts){
      const {vertices,faces,occlusion}=part;
      assert(vertices.length&&faces.length,key);
      for(const v of vertices)assert(v.every(t=>Number.isFinite(t)&&Math.abs(t)<2),key);
      if(occlusion){
        assert.equal(occlusion.length,vertices.length);
        assert(occlusion.every(v=>v>=0&&v<=15));
      }
      for(const face of faces){
        assert(face.ids.every(i=>i>=0&&i<vertices.length));
        assert.equal(face.ids.length,new Set(face.ids).size,key);
        assert.match(model.palette[face.slot]||face.slot,dye);
      }
    }
  }
  for(const k of [...cuts,...portraits,'Classic','Slim']){
    assert(residents[k+'Lo']&&residents[k+'Md'],k);
  }
  for(const p of [...portraits.map(portrait=>({portrait})),{lead:'Lucia'},{lead:'Jason'}]){
    const body=actorGeometry(p);
    assert(body.occlusion?.some(n=>n>1));
    assert(body.faces.some(f=>actorColor(body,f)!==f.color));
    assert.equal(actorGeometry(p,false).occlusion,null);
  }
});

test('wardrobe selections and alternate cuts survive pose changes, driving and reload',()=>{
  for(const [role,layer] of Object.entries({gateAgent:'wings',keeper:'field',cashier:'apron',
    athlete:'marina',paramedic:'clinic',concierge:'blazer',owner:'apron',deckhand:'utility'})){
    const p={id:'shift-1',role,color:'#45826c',life:{key:1234}};
    const a=residentStyle(p);
    assert(a.layers.includes(layer),role);
    assert.equal(a,residentStyle({...p,x:33,z:511,pose:'wave'}));
    assert.deepEqual(a,residentStyle(JSON.parse(JSON.stringify(p))));
    const [hi,mid,far]=levels.map(l=>actorGeometry(p,l));
    assert(tri(hi)>7000&&tri(mid)<2200&&tri(far)<650);
    assert.equal(new Set([hi,mid,far].map(m=>m.key)).size,3);
    assert.deepEqual(hi.pivots,mid.pivots);
    assert.deepEqual(hi.pivots,far.pivots);
    for(const m of [hi,mid,far])assert(m.faces.every(f=>dye.test(f.color)));
  }
  const v={id:54,x:0,z:0,a:0,style:'sedan',driver:'traffic'};
  const [rider]=seatedActors(v,[2,1,4],{height:0,pitch:0,bank:0});
  assert.equal(residentStyle(rider),residentStyle(driverIdentity(v)));
  assert.notEqual(actorKey({...rider,portrait:portraits[1]}),actorKey({...rider,portrait:portraits[2]}));
});

test('head and body proportions vary without breaking facial movement or ground contact',()=>{
  const heights=new Set();
  for(const portrait of portraits){
    const p={portrait,pose:'talk'},m=actorGeometry(p);
    const state=actorMovement(p,.11,m);
    assert(m.vertices.every(v=>articulatePoint(v,state).every(Number.isFinite)));
    const chin=m.vertices.filter(v=>v[3]===32);
    heights.add(Math.round(Math.min(...chin.map(v=>v[1]))*1000));
    assert(m.faces.some(f=>f.bone===37)&&m.faces.some(f=>f.bone===38));
    assert.deepEqual(m.hands.right,[.23,1.28,-.284]);
    p.pose='walk';p.speed=1.76;
    const walking=actorGeometry(p);
    for(let i=0;i<16;i++){
      p.walk=.001+Math.PI*i/8;
      const pose=actorMovement(p,i/30,walking);
      const y=Math.min(...walking.soles.map(v=>articulatePoint(v,pose)[1]));
      assert(Math.abs(y-.024)<1e-5,portrait);
    }
  }
  assert(heights.size>=7);
});

test('all eight builds have shoe clearance in all five passenger cabin fits',()=>{
  for(const style of ['sport','coupe','sedan','suv','van']){
    const v={style,id:4,x:0,z:0,a:0,driver:'traffic'};
    const [rider]=seatedActors(v,[1,1,3],{height:0,pitch:0,bank:0});
    for(const portrait of portraits){
      const p={...rider,portrait},pose=actorMovement(p,1);
      for(const detail of levels){
        const m=actorGeometry(p,detail);
        const y=Math.min(...m.soles.map(v=>articulatePoint(v,pose)[1]+p.y));
        assert(y>.30,style+' / '+portrait+' / '+detail+' / '+y);
      }
    }
  }
});

test('a distant observer can approach and back up without oscillating between resident meshes',()=>{
  for(const software of [false,true]){
    const select=createCastDetail(software),p={id:4,role:'local'};
    const inner=software?4.2:6.1,outer=software?20:32;
    const at=r=>select({...p},r*r,{});
    assert.equal(at(1),true);
    for(let j=0;j<5;j++)assert.equal(at(inner+(j%2?-.02:.02)),true);
    assert.equal(at(inner*1.4),'mid');
    for(let j=0;j<5;j++)assert.equal(at(inner+(j%2?-.02:.02)),'mid');
    assert.equal(at(outer*1.3),false);
    for(let j=0;j<5;j++)assert.equal(at(outer+(j%2?-.02:.02)),false);
    assert.equal(at(outer*.8),'mid');
    assert.equal(select({...p},(2*inner)**2,{optics:true,fov:21}),true);
    assert.equal(at(1),true);
  }
});

// Sample interior points as well as edges. A straight chord between two
// raised endpoints can still disappear into a curved shirt.
test('screen prints, trim and pockets stay outside the actual garment triangles',()=>{
  const xy=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const triangles=(p,f)=>{
    const pts=f.ids.map(i=>p.vertices[i]);
    return pts.slice(2).map((c,i)=>[pts[0],pts[i+1],c]);
  };
  for(const body of ['Slim','Classic']){
    const torso=studioMesh(residents[body]).filter(p=>p.bone===33);
    const shirt=torso.find(p=>p.variants==='all');
    const cloth=shirt.faces.filter(f=>f.slot==='coat').flatMap(f=>triangles(shirt,f))
      .map(([a,b,c])=>({a,b,c,area:xy(a,b,c),low:Math.min(a[1],b[1],c[1]),high:Math.max(a[1],b[1],c[1])}));
    for(const p of torso.filter(p=>p.variants!=='all')){
      let checked=0,gap=Infinity;
      for(const f of p.faces)for(const [a,b,c] of triangles(p,f)){
        for(let i=0;i<=4;i++)for(let j=0;j<=4-i;j++){
          const pt=a.map((x,k)=>x+((b[k]-x)*i+(c[k]-x)*j)*.25);
          const side=Math.sign(pt[2]);
          for(const t of cloth){
            if(pt[1]<t.low||pt[1]>t.high||t.area*side<1e-9)continue;
            const u=xy(t.a,pt,t.c)/t.area,v=xy(t.a,t.b,pt)/t.area;
            if(u<0||v<0||u+v>1)continue;
            const z=t.a[2]*(1-u-v)+t.b[2]*u+t.c[2]*v;
            gap=Math.min(gap,side*(pt[2]-z));
            checked++;
          }
        }
      }
      assert(checked>50&&gap>.001,body+' '+p.variants+' '+checked+' '+gap);
    }
  }
});
