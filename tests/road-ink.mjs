import test from 'node:test';
import assert from 'node:assert/strict';
import {roadInk} from '../road-ink.js';
import {pavementPoint,joinPavement} from '../road-joints.js';
import {canvasRoad} from '../canvas-road.js';
import {boundary} from '../bridge-surface.js';
import {packMesh} from '../mesh-buffer.js';

function road(x1,z1,x2,z2,w){
  return {x1,z1,x2,z2,w,lengthMetres:Math.hypot(x2-x1,z2-z1),roadClass:'highway',medianWidth:0,shoulder:1.1,laneWidth:3.5,lanes:1};
}
function rectangle(r){
  const corner=(i,j)=>pavementPoint(r,i*r.lengthMetres,j*r.w/2,.035);
  return [corner(0,1),corner(1,1),corner(1,-1),corner(0,-1)];
}
function area(poly){
  let a=0;
  for(let i=0;i<poly.length;i++)a+=poly[i][2]*poly.at(i-1)[0]-poly[i][0]*poly.at(i-1)[2];
  return Math.abs(a)/2;
}

test('paint coordinates survive the 20-byte world format on all five road profiles',()=>{
  const r=road(-5162.2,7524.7,-3629.4,5806.9,29.1);
  let vertices=0;
  for(const [kind,roadClass,lanes] of [[0,'ramp',1],[1,'highway',1],[2,'arterial',2],[3,'freeway',2],[4,'freeway',3]]){
    const ink=roadInk({...r,roadClass,lanes},3.25);
    for(let i=-2.2;i<=r.lengthMetres;i+=9.33)for(const v of [-14.55,-.33,0,.106,3.65,14.55]){
      const p=pavementPoint(r,i,v,30);
      const bytes=packMesh([...p,0,1,0,...ink.encode(p)]);
      const color=new Uint8Array(bytes,15,3),bits=new Int16Array(bytes,18,1)[0]-8192;
      const side=(color[0]+256*(bits%64)-8192)/512;
      const station=(color[1]+256*color[2]+65536*(Math.floor(bits/64)%8)-16384)/128;
      assert.equal(Math.floor(bits/512),kind);
      assert.ok(Math.abs(side-v)<.001);
      assert.ok(Math.abs(station-(i-3.25))<.004);
      vertices++;
    }
  }
  assert.ok(vertices>7000);
});

test('two repeated endpoints cannot remove the corner of a road triangle',()=>{
  const [a,b,c,d]=rectangle(road(7,-3,35,42,9.2));
  const middle=a.map((x,i)=>(x+b[i])/2);
  assert.deepEqual(boundary([a,a,middle,b,c,c,d,a]),[a,b,c,d]);
  assert.deepEqual(boundary([a,a,b,c,c]),[a,b,c]);
});

test('crossing and merging roads have a single top surface, independent of insertion order',()=>{
  const a=road(-60,0,60,0,16),b=road(0,-60,0,60,9),c=road(-38,-18,-38,18,7);
  const expected=area(rectangle(a))+area(rectangle(b))+area(rectangle(c))-16*(9+7);
  for(const roads of [[a,b,c],[b,c,a],[c,a,b]]){
    const visible=joinPavement(roads,new Map());
    const result=roads.flatMap(r=>visible(r,rectangle(r)));
    assert.equal(result.reduce((sum,p)=>sum+area(p),0),expected);
    assert.deepEqual(visible(a,rectangle(a)),[rectangle(a)]);
  }
});

test('adjacent road ribbons meet on one cross-section through a gentle bend',()=>{
  const a=road(0,0,98,0,9.2),b=road(98,0,198,28,9.2);
  const arms=[{r:a,rev:true,n:98,dx:-1,dz:0},{r:b,rev:false,n:b.lengthMetres,dx:100/b.lengthMetres,dz:28/b.lengthMetres}];
  const j={count:2,w:a.w,arms};
  const visible=joinPavement([a,b],new Map([['bend',j]]));
  for(const offset of [-5.5,-.15,0,.15,5.5]){
    const p=pavementPoint(a,98,offset,.035),q=pavementPoint(b,0,offset,.035);
    assert.ok(Math.hypot(p[0]-q[0],p[2]-q[2])<1e-8);
  }
  for(const r of [a,b])assert.ok(Math.abs(area(visible(r,rectangle(r))[0])-r.lengthMetres*r.w)<1e-6);
});

test('Canvas integrates a narrow stripe across a pixel and preserves both yellow lines',()=>{
  const r=road(0,0,100,0,9.2);
  const camera={cam:{x:30,y:4,z:0},w:400,h:400,lens:400,right:[0,0,1],up:[1,0,0],forward:[0,-1,0]};
  const swatch={white:0xffffffff,yellow:0xff00ffff};
  const sample=canvasRoad(roadInk(r),camera,[0,0,0],[0,1,0],swatch);
  const read=x=>sample(200+x*100,200,.25,0xff000000)>>>0;
  assert.equal(read(.15),swatch.yellow);assert.equal(read(-.15),swatch.yellow);
  assert.equal(read(0),0xff000000);assert.equal(read(3.764),swatch.white);
  const edge=read(.215)&255;
  assert.ok(edge>=126&&edge<=129);
});

test('terrain culling retains the visible end of a long thin triangle and skips a screened slope',async()=>{
  const {reliefBatches,visibleRelief}=await import('../canvas-terrain.js');
  function face(id,points){
    const [cx,cy,cz]=points[0].map((_,i)=>points.reduce((s,p)=>s+p[i],0)/points.length);
    const rad=Math.max(...points.map(([x,y,z])=>Math.hypot(x-cx,y-cy,z-cz)));
    return {id,points,cx,cy,cz,rad};
  }
  const near=face('near',[[-2,0,-73],[2,0,-73],[0,0,9]]);
  const left=face('left',[[-100,0,4],[-101,0,5],[-100,1,5]]);
  const far=face('ridge',[[20,0,275],[26,0,279],[34,3,279]]);
  const batches=reliefBatches(new Map([[0,{faces:[near,left,far]}]]));
  const view=hidden=>{
    const ids=[];
    visibleRelief(batches,{x:0,y:2,z:0},[0,0,1],[1,0,0],[0,1,0],1,.6,.24,4000,hidden,p=>ids.push(p.id));
    return ids;
  };
  assert.deepEqual(view(null),['near','ridge']);
  assert.deepEqual(view((x,z)=>z>100),['near']);
});

test('street buffer order puts neighbouring survey cells in consecutive runs',async()=>{
  const {streetOrder}=await import('../mesh-buffer.js');
  const points=[];
  for(let i=0;i<16;i++)for(let j=0;j<16;j++){
    const min=[(i-16)*64,0,j*64];
    points.push({i,j,d:streetOrder({min,max:min})});
  }
  points.sort((a,b)=>a.d-b.d);
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    assert.equal(a.d+1,b.d);
    assert.equal(Math.abs(a.i-b.i)+Math.abs(a.j-b.j),1);
  }
});

test('a half-covered leaf blends in front of the road without darkening the uncovered half',async()=>{
  const {textureTriangle}=await import('../room-filter.js');
  const z=new Float32Array(4).fill(.2);
  const colors=new Uint32Array(4).fill(0xff404040);
  const poly={foliage:true,xy:[0,0,2,0,2,2,0,2],iz:[1,1,1,1],uv:[0,0,1,0,1,1,0,1],
    texture:{pixels:new Uint32Array([0x80008000]),w:1,h:1}};
  for(const i of [1,2])textureTriangle(poly,i,2,2,z,colors);
  for(const value of colors){
    assert.equal(value>>>24,255);
    assert.ok(Math.abs((value>>8&255)-160)<=1);
    assert.ok(Math.abs((value&255)-32)<=1);
  }
});
