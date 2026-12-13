import test from 'node:test';
import assert from 'node:assert/strict';
import {createLampGrid,lampGlows,lampPower,packLampGrid,storeLights,streetLighting} from '../lamp-grid.js';
import {buildStateWorld} from '../state-world.js';
import {buildWorld} from '../world.js';
import {portalAxis} from '../building-models.js';

function district(sources){
  let version=0,visits=0;
  const lighting=createLampGrid((x0,z0,x1,z1,add)=>{
    visits++;
    for(const p of sources)if(p.x>=x0&&p.x<=x1&&p.z>=z0&&p.z<=z1)add(p);
  },()=>version);
  return {lighting,change(){version++},get visited(){return visits}};
}

test('entering an illuminated block from opposite sides gives identical lamps at the same position',()=>{
  const sources=Array.from({length:14},(_,i)=>({x:-11522+i*2,z:32+Math.sin(i)*12,y:4+i*.235,family:2}));
  const road=district(sources.reverse());
  const point=[-11510,32];
  const focus=(x,z)=>road.lighting(x,z).at(...point);
  const first=focus(-11548,.02).slice();
  assert.equal(first.length,14);
  assert.deepEqual(focus(-11485,62.3),first);
  assert.deepEqual(focus(...point),first);
  const grid=road.lighting(...point);
  assert.equal(grid.version,3);
  assert.deepEqual(grid.at(-9500,10),[]);
  assert.ok(first.every((p,i)=>!i||p.x>=first[i-1].x));
  const old=sources.pop();road.change();
  assert.ok(!focus(...point).includes(old));
  assert.equal(road.visited,4);
});

test('byte and float textures encode the same submillimetre XZ coordinates, heights, lamp families and final record',()=>{
  const sources=Array.from({length:15},(_,i)=>({
    x:5196.425+1.092*i,y:i?i*10.14127:-2.863,z:-12329.8+Math.cos(i)*9.499,family:i%7+1
  }));
  const grid=district(sources).lighting(5200,-12330);
  const rgba=packLampGrid(grid),wide=packLampGrid(grid,new Float32Array(rgba.length/2));
  const side=Math.sqrt(grid.cells.length),cap=rgba.length/grid.cells.length/8;
  let seen=0;
  for(let k=0;k<grid.cells.length;k++){
    const cell=grid.cells[k];
    const cx=grid.x+(k%side+.5)*8,cz=grid.z+(Math.floor(k/side)+.5)*8;
    if(!cell.length)continue;
    for(const [i,p] of cell.entries()){
      const a=(k*cap+i)*8,b=a/2;
      const x=(rgba[a]*256+rgba[a+4])/1024-32;
      const y=rgba[a+1]+rgba[a+5]/256-16;
      const z=(rgba[a+2]*256+rgba[a+6])/1024-32;
      assert.equal(rgba[a+3],p.family);
      assert.ok(Math.abs(cx+x-p.x)<=.5/1024&&Math.abs(cz+z-p.z)<=.5/1024);
      assert.ok(Math.abs(y-p.y)<=.5/256);
      assert.deepEqual([...wide.subarray(b,b+3)],[x,y,z]);
      assert.equal(Math.abs(wide[b+3]),p.family);
      assert.equal(wide[b+3]<0,i+1===cell.length);
      assert.equal(!rgba[a+7],i+1===cell.length);
      seen++;
    }
  }
  assert.ok(seen>80);
  const empty=district([]).lighting(5200,-12330);
  packLampGrid(empty,rgba);packLampGrid(empty,wide);
  assert.ok(!rgba.some(Boolean)&&!wide.some(Boolean));
});

for(const floats of [false,true])test('lamp texture uploads are event driven and released on disposal, floats '+floats,()=>{
  let uploads=0,deleted=0,bytes=0;
  const gl={
    FLOAT:1,UNSIGNED_BYTE:2,TEXTURE7:7,
    createTexture(){return {}},getExtension(){return floats},bindTexture(){},texParameteri(){},
    activeTexture(n){assert.equal(n,7)},uniform1i(){},uniform3f(){},
    texImage2D(_a,_b,_c,w,h,_d,_e,type){bytes=w*h*(floats?16:4);assert.equal(type,floats?1:2)},
    texSubImage2D(_a,_b,_c,_d,_e,_f,_g,_h,src){assert.equal(src.byteLength,bytes);uploads++},
    deleteTexture(){deleted++}
  };
  const road=district([{x:33.5,y:8.423,z:7}]),device=streetLighting(gl,road);
  const view=(x,light=0)=>device.set({},{x,z:1},lampPower(light,0));
  view(25,1);assert.equal(uploads,0);
  for(let i=0;i<32;i++)view(i);
  assert.equal(uploads,1);
  view(32);view(41);view(49);view(76);
  assert.equal(uploads,2);
  road.change();view(76);assert.equal(uploads,3);
  view(3000,1);assert.equal(uploads,3);
  device.dispose();assert.equal(deleted,1);
});

test('downlights follow all four fitted Blender shades and stop glowing at noon',()=>{
  const b={w:16,d:13.4,x:831,z:-310,c:0,s:1,baseY:58.11};
  const seen=[];
  storeLights({frontageInteriors:[b]},p=>seen.push(p));
  const opal=seen.filter(p=>p.family===7);
  assert.equal(opal.length,4);
  for(const u of [-3.32,3.32])for(const v of [-2.97,2.01]){
    const x=b.x-portalAxis(v,b.d/12,6,0,4.5),z=b.z+portalAxis(u,b.w/14);
    assert.ok(opal.some(p=>p.x===x&&p.z===z&&p.y===b.baseY+2.79));
  }
  const cam={x:835,y:59.75,z:-310},grid={lights:[...seen,{x:832,y:66,z:-310,family:4}]};
  const glows=light=>{
    const effects=[];
    lampGlows(grid,cam,[1,0,0],[0,1,0],lampPower(light,0),(...args)=>effects.push(args));
    return effects;
  };
  assert.deepEqual(glows(1),[]);assert.equal(glows(0).length,3);
  assert.ok(lampPower(.98,0)<.001&&lampPower(.6,0)<lampPower(.1,0));
});

const sink={box(){},cyl(){},material(){},tri(){},quad(){},water(){}};
for(const build of [buildWorld,buildStateWorld])test('every street, shop interior and platform fits the lighting grid in '+build.name,()=>{
  const world=build(sink),focus=world.roadside.lighting;
  const sites=[...world.roadside.lights,...world.siteLights];
  storeLights(world,p=>sites.push(p));
  const regions=new Map(),seen=new Set();
  for(const {x,z} of sites){
    const a=Math.floor(x/256)*256+128,b=Math.floor(z/256)*256+128;
    regions.set([a,b].join(','),[a,b]);
  }
  let maximum=0,grid;
  for(const [x,z] of regions.values()){
    grid=focus(x,z);
    for(const p of grid.lights)seen.add(p);
    for(const cell of grid.cells)maximum=Math.max(maximum,cell.length);
  }
  const limit=packLampGrid(grid).length/grid.cells.length/8;
  assert.ok(maximum<=limit,maximum+' lights in a cell of capacity '+limit);
  const count=family=>[...seen].filter(p=>p.family===family).length;
  assert.equal(count(2),world.roadside.counts.beachLamp);
  assert.equal(count(3),world.roadside.counts.shelter*2);
  assert.equal(count(4),world.roadside.counts.lamp);
  assert.equal(count(5),world.frontageInteriors.length);
  assert.equal(count(6),(world.hotelFrontages?.length||0)*2);
  assert.equal(count(7),world.frontageInteriors.length*4);
  for(const l of world.siteLights)assert.equal(seen.has(l),!l.court&&!l.alley);
  for(const shop of world.frontageInteriors.slice(0,35)){
    const found=[];
    world.shopContacts([shop.x,shop.baseY+1.4,shop.z],(x,z,w,d,a,opacity,y,b)=>{
      if(b!==shop)return;
      assert.equal(y,b.baseY+.105);assert.equal(a,b.a);
      assert.ok(opacity>0&&w>0&&d>0);
      found.push([x,z]);
    });
    assert.deepEqual(found,shop.interior.furniture.map(({u,v})=>[shop.x+shop.c*u-shop.s*v,shop.z+shop.s*u+shop.c*v]));
  }
});
