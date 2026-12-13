import {test} from 'node:test';
import assert from 'node:assert/strict';
import {coastField,sampleCoast} from '../coast-field.js';
import {visibleSurfaces} from '../terrain-surfaces.js';
import {buildStateWorld} from '../state-world.js';

const near=(x,y,margin=1e-7)=>assert(Math.abs(x-y)<margin,x+' vs '+y);
const rect=(l,t,r,b)=>[l,t,l,b,r,b,r,t].map(n=>n*4);

test('the coast field keeps dry terrain types together and filters both sides of a channel',()=>{
  const width=12,height=5,bounds={minX:-6,minZ:0,maxX:6,maxZ:5};
  const row=[1,1,2,2,3,0,0,0,0,3,2,1];
  const source={width,height,data:new Uint8Array(Array(height).fill(row).flat())};
  const field=coastField(source,bounds);
  assert.deepEqual([...source.data],[...Array(height).fill(row).flat()]);
  assert.equal(field.field.length,width*height);
  near(sampleCoast(field,-1,1.5),128);
  near(sampleCoast(field,3,1.5),128);
  assert(sampleCoast(field,-6,1)<sampleCoast(field,-3,1));
  assert(sampleCoast(field,.91,1)>sampleCoast(field,-.35,1));
  near(sampleCoast(field,10000,-600),sampleCoast(field,6,0));
  const down=coastField(source,bounds,6);
  assert.equal(down.width,6);assert.equal(down.height,3);
  assert(down.field[0]<128&&down.field[3]>128);
});

test('a diagonal shore bisecting a town creates shared edges with no stacked surfaces',()=>{
  const layers=[{name:'land',rings:[rect(0,0,10,10),rect(3,3,7,7)]},
    {name:'city',rings:[rect(1,1,4,8)]},{name:'sand',rings:[[0,0,40,0,40,40]]}];
  const panels=[];
  visibleSurfaces(layers,({name},a,b,l,m,r,s)=>{
    assert(r>=l-1e-8&&s>=m-1e-8&&b>a);
    panels.push({name,a,b,l,m,r,s});
  });
  for(let y=.061;y<10;y+=.123)for(let x=.023;x<10;x+=.109){
    const city=x>=1&&x<4&&y>=1&&y<8,hole=x>=3&&x<7&&y>=3&&y<7;
    const expected=x>=y?'sand':city?'city':hole?'':'land';
    const found=panels.filter(p=>{
      if(y<p.a||y>=p.b)return false;
      const f=(y-p.a)/(p.b-p.a);
      return x>=p.l+(p.m-p.l)*f&&x<p.r+(p.s-p.r)*f;
    });
    assert.equal(found.length,expected?1:0);
    assert.equal(found[0]?.name||'',expected);
  }
  const identical=[{rings:[rect(0,0,1,1)]},{rings:[rect(0,0,1,1)]}];
  let emitted=0;
  visibleSurfaces(identical,l=>{emitted++;assert.equal(l,identical[1])});
  assert.equal(emitted,1);
});

test('distant islands do not split the full coast, and the playable state has one continuous ground skin',()=>{
  const islands=[rect(0,0,1,500)];
  for(let i=0;i<240;i++)islands.push(rect(3,i*2,5,i*2+1));
  let count=0;
  visibleSurfaces([{rings:islands}],()=>count++);
  assert.equal(count,241);
  let triangles=0,area=0,relief=0,sand=0,roads=false;
  function panel(a,b,c){
    const n=(b[2]-a[2])*(c[0]-a[0])-(c[2]-a[2])*(b[0]-a[0]);
    assert(n>0);
    return n*.5;
  }
  const w=buildStateWorld({box(){},cyl(){},water(){},material(){},
    tri(a,b,c,col,tag){
      if(tag===202){sand+=panel(a,b,c);roads=true;return}
      if(![a,b,c].every(p=>p[1]===-.038))return;
      area+=panel(a,b,c);triangles++;
    },
    terrainTri(a,b,c,col,tag){
      // Raised shoulders are applied after the complete land survey.
      if(!roads&&(tag===36||tag===37))relief+=panel(a,b,c);
    }
  });
  assert(triangles>8000&&triangles<15000);
  assert(relief>19e6&&sand>190000);
  // Exact plan area of the chart, including the sculpted beach. A
  // residual copy of the old flat hills would add 19.58 km² here.
  near(area+relief+sand,124972129.071,.01);
  near((area+relief+sand)/1e6,125,.4);
  const field=coastField(w.coastMask,w.bounds,1024);
  assert(field.field.length<600000);
  for(const q of [w.spawn,...Object.values(w.airports)])assert(sampleCoast(field,q.x,q.z)<128);
});
