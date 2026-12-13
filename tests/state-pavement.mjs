import test from 'node:test';
import assert from 'node:assert/strict';
import {buildStateWorld} from '../state-world.js';
import {roadInk} from '../road-ink.js';
import {pavementPoint} from '../road-joints.js';
import {roadbedHeight} from '../state-roadbed.js';

const slopes=new Map();
const faces=[],index=new Map(),paint=new Set(),bin=64;
const cell=(x,z)=>Math.floor(x/bin)+2048*Math.floor(z/bin);
const cross=(a,b,x,z)=>(b[0]-a[0])*(z-a[2])-(b[2]-a[2])*(x-a[0]);
function tri(a,b,c,col,tag){
  const bank=tag===36&&Math.max(a[1],b[1],c[1])>0;
  if(!bank&&!col?.encode&&col!=='#545767')return;
  if(col?.encode)paint.add(col.r);
  const area=cross(a,b,c[0],c[2]);
  if(Math.abs(area)<1e-8)return;
  const face={a,b,c,area};
  if(!bank)faces.push(face);
  const map=bank?slopes:index;
  for(let i=Math.floor(Math.min(a[0],b[0],c[0])/bin);i<=Math.floor(Math.max(a[0],b[0],c[0])/bin);i++){
    for(let j=Math.floor(Math.min(a[2],b[2],c[2])/bin);j<=Math.floor(Math.max(a[2],b[2],c[2])/bin);j++){
      const k=i+2048*j;
      if(!map.has(k))map.set(k,[]);
      map.get(k).push(face);
    }
  }
}
const w=buildStateWorld({roadInk,box(){},water(){},cyl(){},tri,
  quad(a,b,c,d,col){tri(a,b,c,col);tri(a,c,d,col)}});

test('the visible pavement matches wheel height on straights, shoulders and every sloping fork',()=>{
  let worst=0,samples=0;
  for(const {a,b,c} of faces){
    for(const [m,n] of [[1/3,1/3],[.5,.5],[.5,0],[0,.5]]){
      const u=1-m-n,x=u*a[0]+m*b[0]+n*c[0],z=u*a[2]+m*b[2]+n*c[2];
      const h=u*a[1]+m*b[1]+n*c[1];
      worst=Math.max(worst,Math.abs(w.heightAt(x,z)+.035-h));
      samples++;
    }
  }
  assert.ok(worst<1e-5,'Maximum deviation in metres '+worst);
  assert.ok(samples>40000&&paint.size>1200);
});

test('every road keeps its footprint through joins without a second coplanar road surface',()=>{
  let probes=0,missing=0,duplicate=0;
  for(const r of w.roads){
    // Probe off the common diagonals, near both ends as well as mid-block.
    for(const t of [.0023,.083,.341,.5643,.886,.9987])for(const u of [-.497,-.214,.023,.315,.496]){
      const s=u*r.w,[a,,b]=pavementPoint(r,0,s,0),[c,,d]=pavementPoint(r,r.lengthMetres,s,0);
      const x=a+t*(c-a),z=b+t*(d-b);
      let inside=0,atEdge=false;
      for(const {a,b,c,area} of index.get(cell(x,z))||[]){
        const m=cross(a,b,x,z)/area,n=cross(b,c,x,z)/area;
        const distance=Math.min(m,n,1-m-n);
        if(distance>1e-7)inside++;
        else if(distance>=-1e-7)atEdge=true;
      }
      if(!atEdge&&!inside)missing++;
      if(inside>1)duplicate++;
      probes++;
    }
  }
  assert.ok(probes>75000);
  assert.equal(missing,0,'uncovered pavement samples');
  assert.equal(duplicate,0,'overlapping pavement samples');
});

test('a shallow view under a mountain shoulder meets the bank before the valley below',()=>{
  let total=0,open=0;
  for(const r of w.roads){
    if(!r.bed)continue;
    for(const sign of [-1,1])for(let d=2.57;d<r.lengthMetres-2;d+=4.23){
      // Five centimetres in from the outer gravel edge, beneath the
      // paved surface. Only count a raised bank, never the natural hill.
      const [x,,z]=pavementPoint(r,d,sign*(r.w/2+.85),0);
      const ground=w.landHeightAt(x,z),level=roadbedHeight(r,x,z,ground);
      if(level<ground+.04)continue;
      let top=-Infinity;
      for(const {a,b,c,area} of slopes.get(cell(x,z))||[]){
        const m=cross(b,c,x,z)/area,n=cross(c,a,x,z)/area,u=1-m-n;
        if(Math.min(m,n,u)>=-1e-7)top=Math.max(top,m*a[1]+n*b[1]+u*c[1]);
      }
      total++;
      if(top<level-.0061)open++;
    }
  }
  assert.ok(total>13000);
  assert.equal(open,0);
});
