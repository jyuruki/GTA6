import test from 'node:test';
import assert from 'node:assert/strict';
import {wallSpan,wallVisibility} from '../wall-visibility.js';
import {buildingAt,drawBuildingMesh} from '../building-models.js';
import {createBuildings} from '../building-render.js';
import {storefront} from '../shop-displays.js';

const tower=(opts={})=>buildingAt({x:0,z:0,w:14,d:12,h:24,...opts},'Mariner');
function shop(style,w=14,d=12,h=25,variant=2,extra={}){
  const sites=[];
  storefront({architecture:s=>sites.push(s)},
    {x:0,z:0,c:1,s:0,a:0,baseY:0,w,h,d,variant,style,interior:{furniture:[]},...extra},
    'BOOKS','#faccaf','#317473');
  return sites.find(s=>s.fitting==='portal');
}

// A projection is only valid on the shared part of a vertical wall,
// including when balconies, window frames and signs have disappeared.
function checkShell(s){
  const span=wallSpan(s),all=[];
  const add=(...args)=>all.push(args.slice(0,-2));
  drawBuildingMesh({quad:add,tri:add},s,2);
  if(s.upper)drawBuildingMesh({quad:add,tri:add},s.upper,2);
  for(const fixed of [0,2])for(const sign of [-1,1]){
    const long=2-fixed,edge=(fixed?span.d:span.w)*sign;
    const extent=(fixed?span.w:span.d)*(1-span.bevel/(fixed?7:6))-.132;
    const ranges=[];
    // Collect full rectangles, ignoring arches and individual piers.
    for(const p of all){
      if(p.length!==4||p.some(q=>Math.abs(q[fixed]-edge)>.002))continue;
      const low=Math.min(...p.map(q=>q[1])),high=Math.max(...p.map(q=>q[1]));
      if(low===high)continue;
      if([low,high].some(y=>[-1,1].some(side=>!p.some(q=>q[1]===y&&side*q[long]>=extent))))continue;
      ranges.push([low,high]);
    }
    let cursor=fixed===2&&sign===1?span.front:span.low;
    for(const [lo,hi] of ranges.sort((a,b)=>a[0]-b[0])){
      if(lo>cursor+.002)break;
      cursor=Math.max(cursor,hi);
    }
    assert.ok(cursor>=span.high,[s.design,s.upper?.design,edge,cursor,span.high].join(' '));
  }
}

test('all wall spans lie inside continuous opaque panels of the actual coarsest Blender shell',()=>{
  for(const [w,d] of [[9.8,8.1],[14,12],[18.3,13.2],[18,8.18],[9.86,13.2]]){
    for(const design of ['Houseboat','Alameda','Breakwater','Crescent','Mariner','Meridian']){
      checkShell(buildingAt({x:0,z:0,w,d,h:8.4},design));
      checkShell(buildingAt({x:0,z:0,w,d,h:48.5},design));
    }
    for(const style of ['office','deco','market','port']){
      for(const variant of [1,2])checkShell(shop(style,w,d,14.7,variant));
      checkShell(shop(style,w,d,5.18));
      checkShell(shop(style,w,d,36.8,2,{tower:true}));
    }
  }
});

test('the near plane, live tile set, glass opening and cutaway are respected',()=>{
  const s=shop('deco'),prepare=wallVisibility([]);
  const tile={buildings:[s,s.upper]},land={forEach(fn){fn(tile)}};
  const cam={x:0,y:1.58,z:11,fov:74};
  assert.equal(prepare(cam,null,1.6),null);
  assert.equal(prepare({...cam,streetClip:{a:1}},land,1.6),null);
  assert.equal(prepare({...cam,y:119},land,1.6),null);
  const hidden=prepare(cam,land,1.6);
  assert.ok(!hidden(-2,1,2,3,2.77,.1),'furniture seen through the display');
  assert.ok(hidden(-2,-19,2,-13,5.3,-.2),'directly behind the rear wall');
  assert.ok(!hidden(-2,-19,2,-13,198,-.2),'above the cornice');
  assert.ok(!hidden(-2,-19,2,-13,2.8,-41),'under the floor');
  assert.ok(!hidden(-15,-19,15,-13,2.8,0),'beyond the jamb');
  assert.ok(!hidden(-2,-19,2,-13,2.8),'unknown lower limit');
  const near=prepare({...cam,z:-5.83},land,3.15);
  assert.ok(!near(-2,-19,2,-13,2.8,0));
  assert.equal(prepare(cam,{forEach(){}},1.6),null);
});

test('the angular shortlist never culls a straddling corner or an exposed roof at any yaw',()=>{
  const base=[4193.35,-8813.78];
  for(let i=0;i<=196;i++){
    const a=(i/97-.316)*Math.PI,c=Math.cos(a),s=Math.sin(a);
    const site=tower({x:base[0],z:base[1],a});
    function local(u,t){return [base[0]+c*u-s*t,base[1]+s*u+c*t]}
    const [x,z]=local(0,22);
    const hidden=wallVisibility([site])({x,z,y:2},null,16/9);
    function covered(u,v,r,h=5){
      const [p,q]=local(u,v);
      return hidden(p-r,q-r,p+r,q+r,h,0);
    }
    assert.ok(covered(1,-88,1.3));
    assert.ok(!covered(0,9,1.3));
    assert.ok(!covered(0,-88,1.3,243));
    assert.ok(!covered(27,-88,24));
    assert.ok(!covered(-37,-88,12));
  }
});

test('live attributes get the right buffer in the shadow pass with or without instancing',()=>{
  for(const instanced of [true,false])for(const retain of [true,false]){
    let bound,draws=0;
    const pointers=new Map(),sizes=new Map(),noop=()=>{};
    function draw(){
      draws++;
      assert.ok(pointers.has(0));
      if(retain)for(const [location,offset] of [[1,16],[2,20],[3,24]]){
        const pos=pointers.get(0),attr=pointers.get(location);
        assert.equal(attr?.buffer,pos.buffer);
        assert.equal(attr.stride,32);assert.equal(attr.offset,offset);
        assert.ok(sizes.has(attr.buffer));
      }
    }
    const gl={getExtension:()=>instanced?{vertexAttribDivisorANGLE:noop,drawElementsInstancedANGLE:draw}:null,
      createBuffer:()=>({}),bindBuffer(k,b){bound=b},bufferData(k,d){sizes.set(bound,d.byteLength??d)},
      vertexAttribPointer(id,n,t,f,stride,offset){pointers.set(id,{buffer:bound,stride,offset})},
      drawElements:draw,bufferSubData:noop,uniformMatrix4fv:noop,uniform3f:noop,uniform4fv:noop,
      deleteBuffer:noop,deleteProgram:noop};
    const a={aPoint:0,aColor:2};
    if(retain)Object.assign(a,{aFace:1,aUv:3});
    if(instanced)Object.assign(a,{aRoot:4,aShape:5,aPaint:6,aBand:7});
    const blocks=createBuildings(gl,[tower()],{createProgram:()=>({p:{},a,u:{}}),
      bindProgram:noop,volumeVisible:()=>true,lightCode:'',shadowCode:'',depthFrag:''});
    blocks.draw(null,[],[0,1.5,8],{},{depth:true,view:[]});
    assert.equal(draws,2);
    blocks.dispose();
  }
});
