import test from 'node:test';
import assert from 'node:assert/strict';
import {contactTiles,canvasShade,axleShade,axleMask,wheelShadow} from '../street-shade.js';
import {wheelFit} from '../studio-motor.js';

function view(world,size=512){
  const grid=contactTiles(world,size);
  const data=new Uint8Array(4*size*size),rate=size/128;
  function move(x,z){
    let calls=0;
    grid.update(x,z,(i,j,n,b)=>{
      calls++;
      assert.ok(i>=0&&j>=0&&i+n<=size&&j+n<=size);
      for(let r=0;r<n;r++){
        const k=r*n*4;
        data.set(b.subarray(k,k+4*n),4*(i+(j+r)*size));
      }
    });
    return calls;
  }
  function at(x,z){
    const i=Math.floor(x*rate)&(size-1),j=Math.floor(z*rate)&(size-1);
    const k=4*(j*size+i);
    return [data[k],data[k+1],(data[k+2]+256*data[k+3])/64-8];
  }
  return {data,move,at};
}

test('sidewalk shadows rotate with the building, respect its elevation and stop when a prop moves',()=>{
  const lamp={kind:'lamp'},world={
    blocks:[{x:-77,z:-131,w:1.5,d:9,h:6,a:Math.PI/2,baseY:21.875}],
    solids:[{x:-65,z:-131,r:.18,h:5.6,prop:lamp,baseY:0}],
    roadProps:{revision:0}
  };
  const gl=view(world),cpu=canvasShade(world);
  gl.move(-76,-132);
  cpu.update(-76,-132);
  assert.ok(gl.at(-73,-131)[0]>200);
  assert.equal(gl.at(-73,-131)[2],21.875);
  assert.equal(gl.at(-77,-126)[0],0);
  assert.equal(cpu.sample(-73,-131),0,'a raised room cannot darken the street below');
  assert.ok(gl.at(-65,-131)[0]>125);
  assert.ok(cpu.sample(-65,-131)>60);
  lamp.loose=true;
  world.roadProps.revision++;
  gl.move(-76,-132);cpu.update(-76,-132);
  assert.equal(gl.at(-65,-131)[0],0);
  assert.equal(cpu.sample(-65,-131),0);
});

test('joins between streamed shadows are stable during a head turn, long drive and return trip',()=>{
  const world={blocks:[],solids:[],visitSceneryRoots(x0,z0,x1,z1,visit){
    for(let i=Math.ceil(x0/17);i<=x1/17;i++)
      for(let j=Math.ceil(z0/19);j<=z1/19;j++)
        visit({x:17*i,z:19*j,h:8,r:.36,baseY:.05});
  }};
  for(let i=-75;i<75;i++)world.blocks.push({x:11*i,z:5*i,w:5,d:11,a:i*.721,h:4+i*i%9});
  const rolling=view(world);
  rolling.move(0,0);
  for(const p of [7.9,8.1,7.99,8.01,9.2,-9.2])assert.equal(rolling.move(p,p),0);
  assert.equal(rolling.move(11,0),8);
  assert.equal(rolling.move(8,0),0);
  for(const [x,z] of [[16,0],[32,16],[160,0],[-112,96],[0,0],[4096,-4096],[-16,-16]]){
    const check=view(world);
    check.move(x,z);
    rolling.move(x,z);
    assert.ok(check.data.every((v,i)=>rolling.data[i]===v),'full rebuild at '+[x,z]);
  }
  const empty=view({});
  assert.equal(empty.move(0,0),0);
  assert.equal(empty.move(832,-48),0);
});

test('four tyre contacts follow the Blender wheels, road plane and lens projection',()=>{
  for(const style of ['sport','coupe','van','suv','sedan'])for(const a of [0,.91,3.46]){
    const fit=wheelFit(style),pose={height:.032,pitch:.08,bank:.03};
    const v={x:15,z:-13,style,a};
    const camera={w:1024,h:640,lens:564,cam:{x:15,y:9,z:-13},right:[1,0,0],forward:[0,-1,0],up:[0,0,-1]};
    let count=0;
    axleShade(v,pose,fit,[15,9,-13],(x,y,z,ux,uy,uz,vx,vy,vz,dye,alpha,kind)=>{
      count++;
      const mask=axleMask(camera,x,z,ux,uz,vx,vz);
      assert.ok(alpha>.7);
      assert.equal(kind,-6);
      for(const i of [-1,1])for(const j of [-.59,.58]){
        const u=.6*i,t=j*.75;
        const dx=ux*u+vx*t,dz=uz*u+vz*t;
        const localX=i*(fit.w-.076),localZ=j*fit.half;
        assert.ok(Math.abs(dx-Math.cos(a)*localX+Math.sin(a)*localZ)<1e-9);
        assert.ok(Math.abs(dz-Math.sin(a)*localX-Math.cos(a)*localZ)<1e-9);
        const height=y+uy*u+vy*t;
        assert.ok(Math.abs(height-(pose.height+.071-localX*pose.bank-localZ*pose.pitch))<1e-9);
        const inv=1/(9-height);
        assert.equal(mask(512+564*dx*inv,320+564*dz*inv,inv),1);
      }
    });
    assert.equal(count,1);
    axleShade({...v,y:.41},pose,fit,[15,9,-13],()=>count++);
    axleShade(v,pose,fit,[15,1,-56],()=>count++);
    assert.equal(count,1);
    assert.equal(wheelShadow(0,0),.785);
    assert.equal(wheelShadow(0,1),0);
    assert.equal(wheelShadow(-1,0),0);
  }
});
