import test from 'node:test';
import assert from 'node:assert/strict';
import {visibleSurfaces} from '../terrain-surfaces.js';
import {coastIndex} from '../coastline.js';
import {buildStateWorld} from '../state-world.js';
import {strand,waterline} from '../strand.js';
import {bankBrush} from '../bank-light.js';

const rect=(l,t,r,b)=>[l,t,l,b,r,b,r,t].map(v=>v*4);

test('shore cells preserve lakes, narrow spits, nested islands and shared corners',()=>{
  const layers=[
    {rings:[rect(1,1,47,51),rect(8,8,39,31),rect(16,13,20,26)],id:1},
    {rings:[rect(27,17,62,22)],id:2},
    {rings:[rect(47,22,48,40),rect(47,40,48,49)],id:3},
    {rings:[[0,100,8,80,8,120]],id:3}
  ];
  const walls=[],grid={cols:8,rows:8,dx:8,dz:8,x0:0,z0:0,wx:x=>x,wz:z=>z};
  const coast=coastIndex(layers,grid,(x,z,u,v)=>walls.push({x,z,u,v}));
  visibleSurfaces(layers,()=>{},coast.strip);
  coast.finish();
  assert(coast.crosses(24,31.2,.201));
  assert(!coast.crosses(24,31.2,.199));
  assert(coast.crosses(48.3,29,.301));
  assert(!coast.crosses(48.3,29,.299));
  assert(coast.crosses(31,16.6,.405));
  assert(!coast.crosses(31,16.6,.395));
  function ground(x,z){
    const main=x>=1&&x<47&&z>=1&&z<51;
    const lake=x>=8&&x<39&&z>=8&&z<31;
    const island=x>=16&&x<20&&z>=13&&z<26;
    const spur=x>=27&&x<62&&z>=17&&z<22;
    const beach=x>=47&&x<48&&z>=22&&z<49;
    const cap=x>=0&&x<2&&Math.abs(z-25)<2.5*x;
    return main&&!lake||island||spur||beach||cap;
  }
  for(let z=.08;z<64;z+=.163)for(let x=.049;x<64;x+=.109){
    const i=Math.floor(x/8),j=Math.floor(z/8);
    const base=ground(8*i+4,8*j+4)?1:0;
    assert.equal(!!coast.refine(x,z,i+8*j,j,base),ground(x,z));
  }
  for(const {x,z,u,v} of walls){
    const l=Math.hypot(u-x,v-z);
    assert(l>0);
    for(const t of [.04,.27,.65,.96]){
      const a=x+(u-x)*t,b=z+(v-z)*t,dx=.0001*(v-z)/l,dz=.0001*(x-u)/l;
      assert(ground(a-dx,b-dz));
      assert(!ground(a+dx,b+dz));
    }
  }
});

const walls=[];
let state;
function chart(){
  return state??=buildStateWorld({quad(){},box(){},cyl(){},water(){},tri(a,b,c,color,tag){
    if(tag===203&&a[1]===-.038&&b[1]===-.038&&c[1]===-.62)walls.push([a,b]);
  }});
}

test('every coastal face looks out to water and connects at both ends, including the two graded beach joins',()=>{
  const w=chart(),balance=new Map();
  const end=(x,z,d)=>{
    const key=x.toFixed(5)+','+z.toFixed(5);
    balance.set(key,(balance.get(key)||0)+d);
  };
  let length=0,count=0;
  for(const [[x,,z],[u,,v]] of walls){
    const l=Math.hypot(x-u,z-v);
    assert(l>.005);
    length+=l;
    end(x,z,1);end(u,v,-1);
    const steps=Math.max(4,Math.ceil(l/.3));
    const nx=(v-z)/l*.002,nz=(x-u)/l*.002;
    for(let i=0;i<steps;i++){
      const t=(i+.5)/steps,a=x+(u-x)*t,b=z+(v-z)*t;
      assert.equal(w.terrain(a+nx,b+nz),'water');
      assert.notEqual(w.terrain(a-nx,b-nz),'water');
      count++;
    }
  }
  end(waterline(strand.top),strand.top,1);
  end(waterline(strand.bottom),strand.bottom,-1);
  assert.deepEqual([...balance].filter(([,value])=>value),[]);
  assert.equal(walls.length,3540);
  assert(length>326005&&length<326006&&count>1088000);
});

test('streamed trees and loose rocks stay on dry land around the exposed perimeter',()=>{
  const w=chart(),size=w.sceneryTileSize,tiles=new Set();
  for(const [[x,,z],[u,,v]] of walls){
    const steps=Math.ceil(Math.hypot(u-x,v-z)/(size*.4));
    for(let k=0;k<=steps;k++){
      tiles.add(Math.floor((x+(u-x)*k/steps)/size)+','+Math.floor((z+(v-z)*k/steps)/size));
    }
  }
  let roots=0;
  for(const tile of tiles){
    const [i,j]=tile.split(',').map(Number);
    w.visitScenerySolids(i*size,j*size,(i+1)*size,(j+1)*size,p=>{
      if(Math.floor(p.x/size)!==i||Math.floor(p.z/size)!==j)return;
      assert.notEqual(w.terrain(p.x,p.z),'water');
      roots++;
    });
  }
  assert(tiles.size>1500&&roots>40000);
});

test('Canvas shades a distant bank by fragment depth without a colour step on the diagonal',()=>{
  const cam={y:-.03},axis={x:0,z:0,a:1,b:0,c:0,d:0,e:0,f:1};
  const lens=220;
  const brush=bankBrush({cam,w:420,h:240,forward:[1,0,0],right:[0,0,1],up:[0,1,0],lens,
    travel:[0,0,.037]},{axis,scale:.001},()=>128,[1,0,0],1,2,false,[168,208,234],17);
  const at=(d,h)=>brush(210,120+(cam.y-h)*lens/d,1/d,0xff507596);
  const channel=(p,index)=>p>>index&255;
  for(const y of [-.038,-.24,-.36,-.52,-.6]){
    const near=at(8,y),far=at(600,y),start=at(59.9999,y),end=at(60.0001,y);
    assert.equal(near>>>24,255);
    assert(channel(far,16)>channel(near,16));
    for(const i of [0,8,16])assert(Math.abs(channel(start,i)-channel(end,i))<=1);
  }
});
