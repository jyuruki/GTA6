import test from 'node:test';
import assert from 'node:assert/strict';
import {buildStateWorld} from '../state-world.js';
import {roadInk} from '../road-ink.js';
import {walkwayIndex} from '../walk-surfaces.js';
import {bankMask} from '../canvas-coast.js';
import {meadowBrush,meadowPaint,meadowField} from '../canvas-meadow.js';
import {reliefOutline} from '../relief-outline.js';

const hills=[],banks=[],paving=walkwayIndex();
function tri(a,b,c,col,tag){
  if(tag===203&&a[1]===b[1])banks.push([a,b]);
  if(tag===36||tag===37)hills.push([a,b,c]);
  if(col?.encode||col==='#545767'||col==='#565967')paving.triangle(a,b,c);
}
let state;
function world(){
  return state??=buildStateWorld({box(){},cyl(){},water(){},material(){},tri,roadInk,terrainTri:tri,
    quad(a,b,c,d,col){tri(a,b,c,col);tri(a,c,d,col)}
  });
}

test('all surveyed mountain triangles and cut road shoulders stay clear of open water',()=>{
  const w=world(),probes=[[0,0],[1,0],[0,1],[.5,.5],[.5,0],[0,.5],[.25,.25],[.5,.25],[.25,.5],[.33,.34]];
  assert(hills.length>82000);
  for(const [a,b,c] of hills)for(const [s,t] of probes){
    const x=a[0]+(b[0]-a[0])*s+(c[0]-a[0])*t;
    const z=a[2]+(b[2]-a[2])*s+(c[2]-a[2])*t;
    assert.notEqual(w.terrain(x,z),'water');
  }
});

test('the lake bed stays flat from the bank to the middle of each mountain channel',()=>{
  const w=world();
  let count=0;
  for(const [[x,,z],[u,,v]] of banks){
    if(z> -1100||z< -10090)continue;
    const len=Math.hypot(u-x,v-z),steps=Math.ceil(len);
    const dx=(v-z)/len,dz=(x-u)/len;
    for(let k=0;k<steps;k++){
      const t=(k+.5)/steps,px=x+t*(u-x),pz=z+t*(v-z);
      assert(w.landHeightAt(px,pz)<1e-7);
      for(const offset of [.01,1,5,18,34,72,128]){
        const a=px+dx*offset,b=pz+dz*offset;
        if(w.terrain(a,b)!=='water')continue;
        assert(w.landHeightAt(a,b)<1e-7);
        count++;
      }
    }
  }
  assert(count>740000);
});

test('the six roads at reshaped banks have continuous asphalt under both tyres and shoulders',()=>{
  const w=world();
  let count=0;
  for(const i of [237,238,572,654,1385,1386]){
    const r=w.roads[i],steps=Math.ceil(r.lengthMetres/.25);
    const dx=(r.x2-r.x1)/r.lengthMetres,dz=(r.z2-r.z1)/r.lengthMetres;
    for(const bias of [-.42,-.36,-.27,-.17,0,.17,.27,.36,.42]){
      let last;
      for(let k=0;k<=steps;k++){
        const t=k/steps;
        const x=r.x1+t*(r.x2-r.x1)-dz*r.w*bias,z=r.z1+t*(r.z2-r.z1)+dx*r.w*bias;
        const h=paving.height(x,z,-Infinity),y=w.heightAt(x,z);
        assert(Math.abs(h-y-.035)<1e-6);
        if(k)assert(Math.abs(y-last)<.052);
        last=y;
        count++;
      }
    }
  }
  assert.equal(count,58428);
});

test('a 4:1 change of grade resolution cancels shared edges while preserving a gap and both diagonals',()=>{
  const out=reliefOutline(-310,-425,1,1,1);
  out.add(0,0,4,true,true);
  for(let j=0;j<4;j++)out.add(4,j,1,j!==3,j!==2);
  out.add(6,2,1,true,false);
  const rows=out.rings().map(r=>r.map(t=>t/4));
  assert.deepEqual(rows,[
    [0,0,0,1,5,1,5,0],
    [0,1,0,2,5,2,5,1],
    [0,2,0,3,4,3,5,2],
    [6,2,6,3,6,3,7,2],
    [0,3,0,4,4,4,4,3],
    [5,3,4,4,5,4,5,3]
  ]);
});

test('the sparse Canvas lookup includes both sides of the complete coast and clips to a local map',()=>{
  const w=world(),{minX,minZ,maxX,maxZ}=w.bounds;
  const s=Math.sqrt(3900000/((maxX-minX)*(maxZ-minZ)));
  const width=Math.ceil((maxX-minX)*s),height=Math.ceil((maxZ-minZ)*s);
  const bank=bankMask(banks,minX,minZ,width,height,s);
  let checks=0,marked=0;
  for(const m of bank)for(let k=m;k;k&=k-1)marked++;
  assert(marked<width*height*.12);
  for(const [[x,,z],[u,,v]] of banks){
    const l=Math.hypot(u-x,v-z),steps=Math.ceil(l*s*6);
    for(let j=0;j<=steps;j++){
      for(const d of [-1.42,0,1.42]){
        const a=Math.floor((x+(u-x)*j/steps-minX)*s+d*(v-z)/l);
        const b=Math.floor((z+(v-z)*j/steps-minZ)*s-d*(u-x)/l);
        if(a<0||b<0||a>=width||b>=height)continue;
        const i=a+b*width;
        assert(bank[i>>3]&(1<<(i&7)));
        checks++;
      }
    }
  }
  assert(checks>410000);
  assert(!bankMask(banks,20100,20000,630,630,2.1));
  const local=bankMask([[[-15000,0,18],[15000,0,18]]],13,0,480,480,2.1);
  for(let i=0;i<480;i++){
    const k=i+480*37;
    assert(local[k>>3]&(1<<(k&7)));
  }
});

test('a Canvas hillside fades into the exact map-space grass pigment at different viewing distances',()=>{
  const field=meadowField((x,z)=>128+40*Math.sin(x)*Math.cos(z));
  const paint=meadowPaint(field,0xff658871,[180,207,236],.002);
  const camera={cam:{x:-30,y:7,z:246},w:400,h:200,lens:230,forward:[0,0,1],up:[0,1,0],right:[1,0,0]};
  const brush=meadowBrush(camera,paint),earth={axis:{x:0,z:0,a:0,b:0,c:1,d:1,e:0,f:0,read:()=>.72},scale:.0003};
  for(const d of [30,75,139,233,541]){
    const v=100+(7+.038)*230/d;
    const pixel=brush(200,v,1/d,0xff392627,earth);
    const flat=paint(-30,246+d,d,Math.max(d/230,d*d*.0003));
    for(const s of [0,8,16])assert(Math.abs((pixel>>s&255)-(flat>>s&255))<=1);
    assert.equal(pixel>>>24,255);
  }
});

test('grass wraps over negative map coordinates and the finest grain fades at a jog',()=>{
  const field=meadowField((x,z)=>128+19*Math.cos(z*.37)+29*Math.sin(x*.165));
  const period=256/.564;
  for(const x of [-9204.25,-period,-41.4,-2.81,0,51.38,1704]){
    const z=x*.713;
    for(const du of [-1,0,1])for(const dv of [-1,0,1]){
      const turning=field(x,z,190,.63);
      assert(Math.abs(field(x+du*period,z+dv*period,190,.63)-turning)<1e-9);
      assert(Math.abs(field(x,z,16,.593)-turning)<1e-9);
    }
    for(const span of [.17,.56,2,17]){
      assert(Math.abs(field(x,z,64,span-1e-8)-field(x,z,64,span+1e-8))<1e-7);
    }
  }
});
