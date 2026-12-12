import test from 'node:test';
import assert from 'node:assert/strict';
import {buildingAt,buildingMesh,buildingLevel,drawBuildingMesh,portalAxis} from '../building-models.js';
import {buildingBuffers} from '../building-render.js';
import {buildStateWorld} from '../state-world.js';
import {frontagePoint} from '../frontage-interior.js';
import {createCollisionWorld} from '../physics.js';
import {enclosedShop} from '../shop-visibility.js';
import shops from '../studio-arcade.js';

const sink={box(){},quad(){},tri(){},cyl(){},material(){},water(){},architecture(){}};
const close=(u,v,eps=.00001)=>assert.ok(Math.abs(u-v)<eps,u+' vs '+v);

test('all shop displays and cast signs have valid indexed geometry and a lighter distance level',()=>{
  const names=Object.keys(shops);
  for(const [prefix,size] of Object.entries({'Sign-':24,'Hotel-':5,'Arcade-':4,'Island-':11,'Rack-':6})){
    assert.equal(names.filter(k=>k.startsWith(prefix)).length,size);
  }
  for(const [name,{meta}] of Object.entries(shops)){
    const site=buildingAt({x:13,z:-1,w:meta.width||14,d:meta.depth||12,h:meta.height},name);
    for(const level of [0,1,2]){
      const faces=buildingMesh(site,level),{data,indices}=buildingBuffers(faces);
      assert.ok(faces.length&&indices.length&&indices.every(i=>i<data.byteLength/32),name);
      for(const f of faces){
        assert.ok(f.v.flat().every(Number.isFinite)&&f.color.every(Number.isFinite),name);
        close(Math.hypot(...f.normal),1);
      }
    }
    assert.ok(buildingMesh(site,2).length<buildingMesh(site,0).length,name);
    assert.equal(buildingLevel(site,13,2,-1),0);
    if(['stock','merch','plaque'].includes(meta.fitting))assert.equal(buildingLevel(site,500,2,0),3);
  }
});

test('fixed jambs preserve the entry and 24 cm walls at both ends of the lot size range',()=>{
  for(const [w,d] of [[9.8,8.1],[14,12],[18.3,13.2],[18,8.18],[9.86,13.2]]){
    for(const dir of [-1,1]){
      close(portalAxis(1.05*dir,w/14),1.05*dir);
      close(portalAxis(6.76*dir,w/14),dir*(w/2-.24));
      close(portalAxis(5.76*dir,d/12,6,0,4.5),dir*(d/2-.24));
    }
    for(const style of ['deco','office','market','port']){
      const shell=buildingAt({x:0,z:0,w,d,h:5.18},'Arcade-'+style);
      assert.equal(shell.root[11],-1);
      for(const level of [0,1,2]){
        let floor=0,lintel=0;
        function face(...args){
          args.splice(-2);
          const [x,y,z]=[0,1,2].map(i=>args.map(p=>p[i]));
          if(y.every(v=>Math.abs(v-.105)<.0001)&&Math.min(...x)<-4&&Math.max(...x)>4)floor++;
          if(y.every(v=>Math.abs(v-3.3)<.0001)&&Math.min(...x)<-4&&Math.max(...x)>4)lintel++;
          if(Math.max(...z)<d/2-.26||Math.min(...x)>=1.0499||Math.max(...x)<=-1.0499)return;
          assert.ok(Math.min(...y)>2.65||Math.max(...y)<.18,style+' doorway at detail '+level);
        }
        drawBuildingMesh({tri:face,quad:face},shell,level);
        assert.ok(floor&&lintel,style+' needs floor and ceiling');
      }
    }
  }
});

test('regional stores have dry, unobstructed thresholds, supported stairs and clear merchandise aisles',()=>{
  const world=buildStateWorld(sink),spatial=createCollisionWorld(world),stock=new Set();
  let steps=0;
  assert.ok(world.frontageInteriors.length>2700);
  for(const b of world.frontageInteriors){
    const {furniture}=b.interior,front=b.d/2;
    if(b.steps>1)steps++;
    for(const u of [-.67,0,.67])for(const v of [front+1.12,front+.02,front-.24,0]){
      const p=frontagePoint(b,u,v);
      close(world.walkHeightAt(p.x,p.z),b.baseY+.105);
      assert.ok(!spatial.hit(p,.34),b.id+' entrance');
    }
    for(const u of [-.47,0,.47])for(const v of [-.47,0,.47]){
      const p=frontagePoint(b,b.w*u,b.d*v);
      assert.ok(world.landHeightAt(p.x,p.z)<b.baseY+.095,b.id+' foundation');
    }
    for(const [i,[a,m,c,d]] of b.approach.entries()){
      for(const [p,q,r] of [[a,m,c],[a,c,d]]){
        const [x,y,z]=p.map((v,j)=>(v+q[j]+r[j])/3);
        close(world.walkHeightAt(x,z),y);
        assert.equal(world.surface(x,z),'paved');
      }
      if(b.steps>1&&i){
        const cols=(b.approach.length-1)/b.steps;
        const previous=i>cols?b.approach[i-cols][1][1]:b.baseY+.105;
        assert.ok(Math.hypot(a[0]-m[0],a[2]-m[2])>.24);
        assert.ok(Math.abs(a[1]-previous)<.161);
        close(a[1],m[1]);
      }
    }
    for(const [i,p] of furniture.entries()){
      if(p.product)stock.add(p.product);
      assert.ok(Math.abs(p.u)-p.w*.5>.44);
      assert.ok(Math.abs(p.u)+p.w*.5<b.w*.5-.24&&Math.abs(p.v)+p.d*.5<front-.24);
      for(const q of furniture.slice(i+1)){
        assert.ok(Math.abs(p.u-q.u)>(p.w+q.w)/2||Math.abs(p.v-q.v)>(p.d+q.d)/2,b.id);
      }
    }
  }
  assert.ok(steps>=40);
  assert.equal(stock.size,11);
});

test('street geometry remains visible through doors and windows, with wide lenses and while streaming',()=>{
  const room={x:13,z:-7,baseY:1,w:14,d:12,c:1,s:0};
  const world={frontageInteriorAt:()=>room},tile={buildings:[{shop:room,fitting:'portal'}]};
  const view={x:13,z:-3,y:2.65,tx:13,tz:-9,ty:2.65,fov:62};
  const inside=(o={},terrain=[tile],aspect=16/9,planes=[])=>enclosedShop(world,{...view,...o},planes,terrain,aspect);
  assert.equal(inside(),room);
  assert.equal(inside({tx:16}),room);
  assert.equal(inside({tx:18,fov:95},[tile],2.4),null);
  assert.equal(inside({tx:19,tz:-1.7}),null);
  assert.equal(inside({tz:2}),null);
  assert.equal(inside({tz:2,streetClip:{}}),null);
  assert.equal(inside({streetClip:{}}),null);
  assert.equal(inside({y:1.31}),null);
  assert.equal(inside({x:19.64}),null);
  assert.equal(inside({z:-1.13}),null);
  assert.equal(inside({},[]),null);
  assert.equal(inside({},[{buildings:[{shop:room,fitting:'stock'}]}]),null);
  assert.equal(inside({},[{buildings:[{shop:{...room},fitting:'portal'}]}]),null);
  assert.equal(inside({},null),null);
  assert.equal(inside({tx:20,tz:-3},[tile],1,[[0,0,-1,-2]]),room);
});
