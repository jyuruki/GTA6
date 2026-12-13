import assert from 'node:assert/strict';
import test from 'node:test';
import {terrainSampler} from '../terrain-sampler.js';
import {createSurfaceTexture} from '../render.js';
import {waveTile} from '../coastal-light.js';

const tile=createSurfaceTexture();
const {sampleTile,reliefTone}=terrainSampler(tile);
const close=(a,b,tolerance=1e-8)=>assert.ok(Math.abs(a-b)<tolerance,a+' vs '+b);

test('the same bilinear terrain sample wraps on all four edges and works with the separate sea tile',()=>{
  for(const {size:n,data} of [tile,waveTile()]){
    for(let k=0;k<=2;k++){
      for(const [x,z] of [[0,0],[-1,-128],[24,50],[39,127],[126,127],[127,127]]){
        const pixel=(i,j)=>data[((i&127)+(j&127)*n)*4+k];
        const v=(pixel(x,z)+pixel(x+1,z)+pixel(x,z+1)+pixel(x+1,z+1))/4;
        for(const u of [-128,0,128])for(const w of [-128,0,128]){
          close(sampleTile(x+.5+u,z+.5+w,k,data),v);
        }
      }
    }
  }
});

test('mountain detail stays finite and continuous across texels, mip levels, slope changes and the far cutoff',()=>{
  for(let i=0;i<184;i++){
    const x=-4900+i*23,z=-8450+i*49;
    for(const d of [1,57,96,105,139,140,202]){
      const t=reliefTone(x,z,d,d*d/734);
      assert.ok(t>.73&&t<1.27);
      if(d>=140)assert.equal(t,1);
      close(t,reliefTone(x+.000001,z-.000001,d+.000001,d*d/734),.00001);
      for(const width of [1,2,4,8,16,32,64,128]){
        const span=width/7;
        close(reliefTone(x,z,d,span*(1-1e-7)),reliefTone(x,z,d,span*(1+1e-7)),1e-7);
      }
    }
  }
});

test('the projected footprint suppresses shimmer across the grain of a distant walking path',()=>{
  const changes=footprint=>{
    let sum=0;
    for(let i=0;i<4096;i++){
      const x=-900+i*.064,z=-5318+Math.sin(i*.13);
      const read=u=>reliefTone(x+u,z,43,footprint);
      sum+=Math.abs(read(-.023)+read(.023)-2*read(0));
    }
    return sum;
  };
  const near=changes(.002),far=changes(1.33);
  assert.ok(near>1&&far<near*.055,near+' vs '+far);
});
