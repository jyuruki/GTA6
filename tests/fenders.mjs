import test from 'node:test';
import assert from 'node:assert/strict';
import {cabinDimensions,rotateDoor} from '../vehicle-cabin.js';
import {studioMesh} from '../studio-mesh.js';
import {wheelFit} from '../studio-motor.js';
import {motorCatalog} from '../motor-catalog.js';
import models from '../studio-motors.js';
import wheels from '../studio-wheels.js';

const bodies=new Map(motorCatalog.map(s=>[s.shell,s.style]));
bodies.set('Relay','van');

// Find all the faces touching any rolled return. Both the panel and the
// liner have to meet the rim. Exclude the underside of the sill and the
// decorative strips that sit on top of the paint.
function seam(model,style){
  const {w,half,r}=wheelFit(style),cy=r+.022,lip=w-.076+.375*r+.008;
  const ground=r>.4?.26:.207;
  const rings=[[lip-.004,.014],[lip,.006],[lip-.007,0]];
  const hubs=[-half*.59,half*.58];
  function ring([x,h,z]){
    if(Math.abs(Math.abs(x)-lip)>.008)return false;
    const v=Math.max(h-cy,0),d=Math.min(...hubs.map(k=>Math.abs(z-k)));
    const radial=Math.hypot(v,d)-1.084*r-(h<cy-.1?.018:0);
    return rings.some(([u,t])=>Math.abs(u-Math.abs(x))<.0001&&Math.abs(radial-t)<.00012);
  }
  const links=new Map();
  let count=0;
  for(const {faces,vertices} of studioMesh(model)){
    const names=vertices.map(a=>a.join(','));
    const mark=vertices.map(ring);
    count+=mark.filter(Boolean).length;
    for(const {ids} of faces){
      const include=ids.some(j=>mark[j]);
      for(let i=0;i<ids.length;i++){
        const a=ids[i],b=ids[(i+1)%ids.length];
        if(vertices[a][1]===ground&&vertices[b][1]===ground)continue;
        if(!include&&Math.max(Math.abs(vertices[a][0]),Math.abs(vertices[b][0]))<w-.55)continue;
        const p=names[a],q=names[b],key=p<q?p+' '+q:q+' '+p;
        const e=links.get(key)||{count:0,sum:0,check:false};
        e.count++;e.sum+=p<q?1:-1;
        if(include)e.check=true;
        links.set(key,e);
      }
    }
  }
  let checked=0,errors=[];
  for(const [key,e] of links)if(e.check){
    checked++;
    if(e.count!==2||e.sum)errors.push([key,e]);
  }
  return {count,checked,errors};
}

test('both sides of the rolled edge meet the body and liner with opposite winding',()=>{
  for(const [name,style] of bodies){
    const stats=seam(models[name],style);
    assert(stats.count>=360&&stats.checked>=730,name);
    assert.deepEqual(stats.errors,[],name);
  }
});

// These bounds cover any amount of rolling, including the traffic
// wheels used before the detail module arrives. The steered transverse
// projection has its only interior maximum at atan2(radius, |offset|).
test('all rolling and steering positions fit the tyre clearance bounds',()=>{
  const kits=[...Object.values(wheels),...['Five','Petal','Split','Turbine'].map(k=>models[k])];
  for(const model of kits)for(const p of studioMesh(model))for(const [x,y,z] of p.vertices){
    const r=Math.hypot(y,z),h=Math.abs(x),t=Math.min(.5,Math.atan2(r,h));
    assert(Math.hypot(x,y,z)<1.045);
    assert(x>=-.415&&x<=.466);
    assert(h*Math.cos(t)+r*Math.sin(t)<.84);
  }
});

// Exact closest distance from an axle centre to a triangle. Test its
// interior as well as the closest points on the three edges.
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const minus=([x,y,z],[a,b,c])=>[x-a,y-b,z-c];
const len=v=>Math.sqrt(dot(v,v));
const mix=(a,v,t)=>[a[0]+v[0]*t,a[1]+v[1]*t,a[2]+v[2]*t];
function edge(a,b){
  const v=minus(b,a),t=Math.max(0,Math.min(1,-dot(a,v)/dot(v,v)));
  return len(mix(a,v,t));
}
function tri(a,b,c){
  const u=minus(b,a),v=minus(c,a),w=minus([0,0,0],a);
  const aa=dot(u,u),bb=dot(v,v),ab=dot(u,v),wa=dot(w,u),wb=dot(w,v);
  const d=aa*bb-ab*ab;
  const s=(wa*bb-wb*ab)/d,t=(wb*aa-wa*ab)/d;
  if(s>=0&&t>=0&&s+t<=1)return len(mix(mix(a,u,s),v,t));
  return Math.min(edge(a,b),edge(b,c),edge(c,a));
}

function clear(name,style){
  const {half,w,r}=wheelFit(style),size=1.045*r,door=cabinDimensions(style);
  const parts=studioMesh(models[name]);
  let nearest=Infinity;
  for(const side of [-1,1])for(const front of [true,false]){
    const hub=[side*(w-.076),r+.022,half*(front?-.59:.58)];
    const inside=r*(front?.84:.415),outside=r*(front?.84:.466);
    for(const {bone,vertices,faces} of parts){
      const moving=bone===34||bone===39;
      for(let tick=0;tick<=(moving?42:0);tick++){
        const pts=vertices.map(([x,y,z])=>{
          if(!tick)return minus([x,y,z],hub);
          const sign=x<0?1:-1,[u,v]=rotateDoor(sign*x,z,door,tick/42*1.17);
          return minus([sign*u,y,v],hub);
        });
        for(const {ids} of faces){
          if(ids.every(i=>side*pts[i][0]<-inside)||ids.every(i=>side*pts[i][0]>outside))continue;
          if(ids.every(i=>pts[i][2]<-size-.028)||ids.every(i=>pts[i][2]>size+.028))continue;
          for(let i=1;i<ids.length-1;i++){
            const distance=tri(pts[ids[0]],pts[ids[i]],pts[ids[i+1]])-size;
            nearest=Math.min(nearest,distance);
          }
        }
      }
    }
  }
  return nearest;
}

test('all four wheel openings clear the doors, undertray, dashboard and seats from closed to full swing',()=>{
  assert(bodies.size>=20);
  for(const [name,style] of bodies){
    const gap=clear(name,style);
    assert(gap>.009&&gap<.03,name+' clearance '+gap);
  }
});
