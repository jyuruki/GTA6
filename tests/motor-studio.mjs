import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {motorCatalog,availableColors} from '../motor-catalog.js';
import {loadWheels} from '../wheel-detail.js';
import {displayCar,drawStudio,studioBuffer,studioLens,lightMap,reflectMap} from '../motor-studio.js';

const coral=availableColors[0][1],coupe=motorCatalog.find(s=>s.name==='Orsa Berlinetta');
const width=864,height=516;
const close=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' vs '+b);

test('a missing room, sky and wheel download still gives an opaque, rotatable car',()=>{
  const car=displayCar(coupe,coral),s=studioBuffer(288,172);
  const colors=new Set(car.types.slice(1).map(t=>t.kind));
  assert(colors.has(4)&&colors.has(3)&&!colors.has(9));
  const front=drawStudio(s,car,1.09,0,[null,null]).slice();
  assert(front.every(value=>value>>>24===255));
  const rear=drawStudio(s,car,4.23,0);
  assert(front.filter((value,i)=>value!==rear[i]).length>9000);
  assert.deepEqual(drawStudio(s,car,1.09,0),front);
});

test('every rental fits the Blender stage throughout a full turn',async()=>{
  assert(await loadWheels());
  const tested=new Set();
  for(const spec of motorCatalog){
    const key=spec.shell+'/'+spec.trim;
    if(tested.has(key))continue;
    tested.add(key);
    const mesh=displayCar(spec,coral);
    assert(mesh.types.length<256&&mesh.types.slice(1).every(t=>t.base.every(Number.isFinite)));
    assert(mesh.faces.length>3000&&mesh.glass.length>0,key);
    let edge=Infinity;
    for(let i=0;i<48;i++){
      const view=studioLens(width,height,i*Math.PI/24,mesh.fit,0);
      for(const p of mesh.points){
        const [x,y]=view.project(p);
        edge=Math.min(edge,x,y,width-x,height-y);
        if(x<144&&y>427)assert.fail(key+' sits under the inspection button');
      }
    }
    assert(edge>30,key+' edge '+edge);
  }
  assert(tested.size>=46);
});

test('the camera matches the 58 mm catalogue lens and centres each hub as it orbits',async()=>{
  await loadWheels();
  const all=displayCar(coupe,coral);
  const lens=studioLens(width,height,0,all.fit,0),[x,y,r]=lens.project([0,.942,0]);
  close(x,432);close(y,258);
  close(r,1/Math.hypot(10.15,2.56-.92));
  close(lens.project([-1,.942,0])[0],432+r*width*58/36);
  for(const spec of [coupe,motorCatalog.find(s=>s.style==='van'),motorCatalog.find(s=>s.style==='sedan')]){
    const car=displayCar(spec,coral);
    for(const end of [-1,1]){
      const shot=displayCar(spec,coral,end);
      assert(shot.faces.length>car.faces.length);
      const {w,r,half}=shot.fit;
      const z=half*(end<0?-.59:.58);
      const parts=shot.faces.filter(f=>f.type.kind===9);
      assert(parts.length&&parts.every(f=>[f.a,f.b,f.c].every(i=>
        shot.points[i][0]<0&&Math.sign(shot.points[i][2])===end)));
      for(let i=0;i<=24;i++){
        const camera=studioLens(width,height,.7+i*(2.49-.7)/24,shot.fit,end);
        const [cx,cy]=camera.project([.076-w,r+.022,z]);
        close(cx,432);close(cy,258);
        for(let j=0;j<72;j++){
          const a=j*Math.PI/36;
          const [u,v]=camera.project([.076-w,r+.022+r*Math.sin(a),z+r*Math.cos(a)]);
          assert(u>165&&u<699&&v>32&&v<484);
        }
      }
    }
  }
});

test('opaque panels hide the far windows, glass shows the cabin, repainting leaves the floor intact',async()=>{
  await loadWheels();
  const mesh=displayCar(coupe,coral),surface=studioBuffer(288,172);
  const draw=(car,photos)=>drawStudio(surface,car,1.14,0,photos).slice();
  const hall={width:1,height:1,data:new Uint32Array([0xffbd8256])};
  const sky={width:1,height:1,data:new Uint32Array([0xff998960])};
  const red=draw(mesh,[hall,sky]);
  const depth=surface.depth.slice(),glazing=surface.marks.slice();
  assert.equal(red[0],hall.data[0]);
  assert(depth.every(d=>d>=0&&Number.isFinite(d)));
  const bare=draw({...mesh,glass:[]},[hall,sky]);
  let cabin=0,seen=0;
  for(let i=0;i<red.length;i++){
    if(glazing[i]){
      seen++;
      if(surface.depth[i]>0&&red[i]!==bare[i])cabin++;
    }else if(red[i]!==bare[i])assert.fail('glass changed a covered panel');
  }
  assert(seen>400&&cabin>180);
  const blue=draw(displayCar(coupe,availableColors[5][1]),[hall,sky]);
  assert(red.filter((pixel,i)=>pixel!==blue[i]).length>2800);
  assert(blue.every((pixel,i)=>pixel===red[i]||depth[i]>0));
  assert.deepEqual(red,draw(mesh,[hall,sky]));
});

test('reflections keep the sky upright and interpolate between narrow streaks of light',()=>{
  const env={width:64,height:32,data:Uint32Array.from({length:2048},(_,i)=>i<1024?0xffab8045:0xff407139)};
  const map=lightMap(env);
  assert.equal(lightMap(env),map);
  assert.equal(reflectMap(map,0,0,1),0xab8045);
  assert.equal(reflectMap(map,0,0,-1),0x407139);
  const stripes=Uint32Array.from({length:65536},(_,i)=>i%2?0xfff14798:0xff156baa);
  const middle=reflectMap(stripes,0,0,1);
  assert.equal(middle,0x8359a1);
  let old=middle;
  for(let j=1;j<500;j++){
    const v=reflectMap(stripes,.0001*j,0,1);
    for(let k=0;k<24;k+=8)assert(Math.abs((v>>k&255)-(old>>k&255))<=4);
    old=v;
  }
});

test('the two hashed WebP plates stay under 250 KiB combined and match their cameras',()=>{
  const js=readFileSync(new URL('../motor-studio.js',import.meta.url),'utf8');
  const matches=[...js.matchAll(/\.\/art\/salon-(set|sky)-([a-f0-9]{12})\.webp/g)];
  assert.equal(matches.length,2);
  let bytes=0;
  for(const [name,key,id] of matches){
    const image=readFileSync(new URL('../'+name,import.meta.url));
    assert.equal(createHash('sha256').update(image).digest('hex').slice(0,12),id);
    assert.equal(image.toString('ascii',8,16),'WEBPVP8 ');
    assert.deepEqual([image.readUInt16LE(26),image.readUInt16LE(28)],
      key==='set'?[1440,860]:[1024,512]);
    bytes+=image.length;
  }
  assert(bytes<250*1024);
});
