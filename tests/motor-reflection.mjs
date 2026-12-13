import test from 'node:test';
import assert from 'node:assert/strict';
import {streetReflection} from '../street-reflection.js';
import {motorLight,reflectionSubject} from '../motor-polish.js';
import {canvasMotor,panelFrame} from '../canvas-motor.js';
import {followProjection} from '../motor-shadow.js';

const empty=()=>({blocks:[]});
const wall=(x,z,w,d,h=12)=>({x,z,w,d,h});
const trace=(map,x,y)=>Array.from(map.data.subarray((y*map.width+x)*4,(y*map.width+x)*4+4));
const alpha=(map,x,y)=>trace(map,x,y)[3];
const stream=items=>({forEach:fn=>items.forEach(fn)});

test('four cardinal walls and a clear sky meet across the rear seam',()=>{
  const map=streetReflection({blocks:[
    wall(9,0,4,6),wall(0,13,6,4),wall(-18,0,4,6),wall(0,-23,6,4)
  ]});
  assert.equal(map.collect(0,1,0),true);
  for(const [column,depth] of [[256,7],[384,11],[0,16],[511,16],[128,21]]){
    assert.equal(alpha(map,column,25),255);
    assert.equal(alpha(map,column,122),0);
    assert.ok(Math.abs(trace(map,column,0)[0]-Math.round(3.71*255/depth))<=1);
  }
  for(const gap of [64,192,320,448])assert.equal(alpha(map,gap,25),0);
  assert.deepEqual(trace(map,0,0),trace(map,511,0));
});

test('the closest panel wins, and a taller building can rise above it',()=>{
  const near=wall(8,0,4,6,3),far=wall(22,0,4,13,18);
  const maps=[[near],[far],[near,far],[far,near]].map(blocks=>{
    const m=streetReflection({blocks});m.collect(0,1,0);return m;
  });
  assert.deepEqual(maps[2].data,maps[3].data);
  assert.equal(trace(maps[2],256,0)[0],trace(maps[0],256,0)[0]);
  assert.equal(trace(maps[2],256,0)[2],trace(maps[1],256,0)[2]);
  assert.equal(alpha(maps[0],256,70),0);
  assert.equal(alpha(maps[2],256,70),255);
  assert.equal(maps[2].collect(.169,1.1,.117),false);
  assert.equal(maps[2].collect(.37,1,0),true);
  assert.equal(maps[2].collect(.37,22,0),true);
  assert.equal(alpha(maps[2],256,25),0);
});

test('a distant stream update is free, local crowns and lamps appear and leave in place',()=>{
  const m=streetReflection(empty()),items=[],tiles=stream(items);
  assert.equal(m.collect(0,1,0,tiles),true);
  const tree=x=>({trees:[{name:'sabal',root:[x,0,0,1,1,0]}]});
  items.push(tree(1000));
  assert.equal(m.collect(0,1,0,tiles),false);
  items.push(tree(14));
  assert.equal(m.collect(0,1,0,tiles),true);
  assert.equal(alpha(m,256,27),255);
  assert.equal(m.collect(0,1,0,tiles),false);
  items[1]={street:[{x:0,z:12,y:0,a:0,model:{name:'Local',model:{meta:{light:[-2.6,7.24,0]}}}}]};
  assert.equal(m.collect(0,1,0,tiles),true);
  assert.equal(alpha(m,256,27),0);
  assert.equal(alpha(m,384,32),255);
  const lens=Math.floor(256+Math.atan2(12,-2.6)*512/(2*Math.PI));
  assert.ok([69,70,71].some(row=>trace(m,lens,row)[0]>240));
  items.pop();
  assert.equal(m.collect(0,1,0,tiles),true);
  assert.equal(alpha(m,384,32),0);
});

test('streamed Canvas cells and permanent WebGL buildings share placement and storey colour',()=>{
  const site={root:[18,0,3,0,.8,.6,1,1,.7,.5,.23,1,.8,.2,.4,56],eaves:12,storey:3.7};
  const gl=streetReflection({},[site]);
  const canvas=streetReflection({});
  gl.collect(1,1,1);
  canvas.collect(1,1,1,stream([{cells:new Map([[0,{buildings:[site]}]])}]));
  assert.ok(alpha(gl,266,28));
  assert.ok(canvas.data.every((v,i)=>v===gl.data[i]));
});

test('an occupied road car takes priority over traffic, boats and aircraft',()=>{
  const car={x:6,z:0,style:'sport'},taxi={x:17,z:8,style:'taxi',occupied:true};
  const port=['boat','seaplane','plane'].map(style=>({x:1,z:1,style,occupied:true}));
  assert.equal(reflectionSubject([car,taxi],[1,2,0]),taxi);
  assert.equal(reflectionSubject([...port,car],[1,2,0]),car);
  assert.equal(reflectionSubject(port,[1,2,0]),null);
  assert.equal(reflectionSubject([car,taxi],[155,2,0]),null);
});

test('a translated car reuses its projection until steering, doors, mesh, sunlight or tilt changes',()=>{
  const track=followProjection(),model={};
  const sun=new Float32Array([.8/46,0,.6/325,0,0,1/46,0,0,-.6/46,0,.8/325,0,-50,0,-7,1]);
  const origin=[0,0,0,0,0,0,0,0];
  const initial=track(sun,1200,.26,1100,model,origin);
  assert.equal(initial.redraw,true);
  const first=initial.offset.slice(),tile=initial.tile.slice();
  const next=track(sun,1207,.27,1097,model,origin);
  assert.equal(next.redraw,false);
  assert.deepEqual(tile,next.tile);
  assert.notDeepEqual(first,next.offset);
  const dx=1.12,dy=.58,dz=-2.09;
  for(let k=0;k<3;k++){
    const p=tile[k]*dx+tile[k+4]*dy+tile[k+8]*dz+tile[k+12];
    const q=sun[k]*(1207+dx)+sun[k+4]*(.27+dy)+sun[k+8]*(1097+dz)+sun[k+12];
    assert.ok(Math.abs(p-(q+1-2*next.offset[k])*(k===2?1:12))<.00005);
  }
  const moving=pose=>track(sun,1207,.27,1097,model,pose).redraw;
  for(let i=0;i<origin.length;i++){
    const pose=origin.slice();
    pose[i]=.0002;
    assert.equal(moving(pose),false);
    pose[i]=.005;
    assert.equal(moving(pose),true);
    assert.equal(moving(origin),true);
  }
  sun[1]+=.003/46;
  assert.equal(moving(origin),true);
  model.crush=[.48];
  assert.equal(moving(origin),true);
  assert.equal(moving(origin),false);
  assert.equal(track(sun,1207,.27,1097,{},origin).redraw,true);
});

test('parked cars reuse a single panorama and return the texture unit after glass and paint',()=>{
  const events=[];
  const gl={MAX_TEXTURE_SIZE:1,getParameter(){return 512},
    TEXTURE0:10,TEXTURE3:13,createTexture:()=>({}),texParameteri(){},uniform1i(){},bindTexture(){},
    uniform4f(_,x,y,z,w){events.push(['offset',x,y,z,w])},
    activeTexture(unit){events.push(['active',unit])},
    texImage2D(){events.push(['create'])},texSubImage2D(...a){events.push(['update',a.at(-1).length])},
    generateMipmap(){events.push(['filter'])},deleteTexture(){events.push(['drop'])}};
  const car={x:1,z:0,occupied:true,style:'sedan'},eye=[0,2,1];
  const light=motorLight(gl,empty(),[],null,()=>0);
  light.prepare({},eye,[],false);
  assert.equal(events.length,0);
  for(let i=0;i<6;i++){
    car.x=1+i*.1;
    light.prepare({},eye,[car],true);
    assert.deepEqual(events.at(-1),['active',10]);
    light.release({});
    light.bind({},eye);
    assert.equal(events.at(-2).at(-1),2);
    light.release({});
  }
  light.dispose();
  assert.equal(events.filter(e=>e[0]==='create').length,1);
  assert.deepEqual(events.filter(e=>e[0]==='update'),[['update',512*128*4],['update',512*128*4]]);
  assert.equal(events.filter(e=>e[0]==='filter').length,2);
  assert.equal(events.filter(e=>e[0]==='drop').length,1);
});

test('the reflected Canvas normal follows the suspension, hillside and yaw',()=>{
  const frame=panelFrame(-.64,.09,-.105,.17,.091);
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){
    let dot=0;
    for(let k=0;k<3;k++)dot+=frame[3*i+k]*frame[3*j+k];
    assert.ok(Math.abs(dot-Number(i===j))<1e-10);
  }
  const level=panelFrame(Math.PI/2,0,0,0,0);
  assert.ok(Math.abs(level[0])<1e-10&&Math.abs(level[2]-1)<1e-10);
  const uphill=panelFrame(0,0,0,0,.21);
  assert.ok(Math.abs(uphill[5]-Math.sin(.21))<1e-10);
});

test('a glass triangle spanning the Canvas seam uses adjacent columns and responds to twilight',()=>{
  // Use three storefront bays so the seam crosses the middle of a pane.
  const canvas=canvasMotor({blocks:[wall(-7,0,3,8)]},{tiles:new Map()},null,()=>0);
  const car={x:0,z:0,style:'sport'},view=[-5,1,0];
  const frame=panelFrame(0,0,0,0,0);
  const f=[1,0,0],body={face:{n:f,n1:f,n2:f,mat:38},weight:1,rotation:0,basis:frame};
  const pts=[[0,1,-.02],[0,1,.02],[0,1.02,-.02]];
  const draw=day=>{
    const lighting={sun:[0,0,1],horizon:[125,165,164],zenith:[67,85,104],light:day,dusk:0};
    assert.ok(canvas.prepare([car],view,lighting,0,day));
    const sample=canvas.paint(body,pts,[0,0,41,0,0,41],[.2,.2,.2]);
    return [1,11,21,31].map(x=>sample(x,2,.2,0xff333333)&255);
  };
  const bright=draw(1),dark=draw(0);
  assert.ok(Math.max(...bright)-Math.min(...bright)<=2);
  assert.ok(dark.every((v,i)=>v<bright[i]));
});
