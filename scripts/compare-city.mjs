// Check a renderer optimization against a trusted local revision. Run each
// build in a new Node process so that heaps and caches are independent.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {appendFileSync,copyFileSync,mkdtempSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

async function measure(dir,wide){
  const source=name=>import(pathToFileURL(join(dir,name)));
  const {capture,addStreetDetails}=await source('render.js');
  const {captureRainRoofs}=await source('weather-effects.js');
  const {buildStateWorld}=await source('state-world.js');
  const {indexBlocks,streetOrder,vertexCount}=await source('mesh-buffer.js');
  const geometry=createHash('sha256'),digest=v=>geometry.update(JSON.stringify(v));
  function retained(){
    global.gc();
    const {heapUsed,arrayBuffers}=process.memoryUsage();
    return heapUsed+arrayBuffers;
  }
  const baseline=retained(),start=process.cpuUsage();
  const stage=capture(true);
  captureRainRoofs(stage);
  const world=buildStateWorld(stage);
  addStreetDetails(stage,world);
  stage.writer?.finish();
  const built=process.cpuUsage(start);
  const city=[],strand=[],castings=[];
  for(const part of stage.map.values())(part.sand?strand:part.foundry?castings:city).push(part);
  for(const part of city)part.order=streetOrder(part);
  city.sort((a,b)=>Number(a.ocean)-Number(b.ocean)||Number(b.paint)-Number(a.paint)||
    Number(b.fine)-Number(a.fine)||a.order-b.order);
  const retainedBytes=retained()-baseline;
  let corners=0,vertexBytes=0,indexBytes=0;
  for(const list of [city,strand,castings]){
    if(!wide&&list!==city)list.sort((a,b)=>streetOrder(a)-streetOrder(b));
    let total=0;
    for(const {v} of list)total+=vertexCount?vertexCount(v):v.length/10;
    const {pages,indices,bytes}=indexBlocks(list,wide&&total>65535);
    corners+=total;vertexBytes+=bytes;indexBytes+=indices.byteLength;
    digest([list.length,bytes,total]);
    for(const b of list)digest([b.first,b.count,b.min,b.max,b.fine,b.sand,b.foundry,b.paint,b.ocean]);
    for(const {first,end,base,vertices} of pages){
      digest([first,end,base]);geometry.update(vertices);
    }
    geometry.update(indices);
  }
  const blocks=stage.map.size;
  stage.map.clear();
  const peakKiB=process.resourceUsage().maxRSS;
  const startHeights=process.cpuUsage();
  const heights=new Float64Array(world.roads.length*512);
  let n=0;
  for(let i=0;i<256;i++)for(const r of world.roads){
    const t=i/256,x=r.x1+(r.x2-r.x1)*t,z=r.z1+(r.z2-r.z1)*t;
    heights[n++]=world.heightAt(x,z);
    heights[n++]=world.heightAt(x+12,z-18);
  }
  const sampled=process.cpuUsage(startHeights);
  assert.ok(heights.every(Number.isFinite));
  const data={blocks,corners,vertexBytes,indexBytes,geometry:geometry.digest('hex'),
    probes:n,heights:createHash('sha256').update(heights).digest('hex')};
  const cpu=period=>Math.round((period.user+period.system)/1000);
  console.log(JSON.stringify({data,peakKiB,retainedBytes,buildCPUms:cpu(built),heightCPUms:cpu(sampled)}));
}

function compare(ref){
  const root=fileURLToPath(new URL('../',import.meta.url));
  const git=(...args)=>execFileSync('git',args,{cwd:root,maxBuffer:16<<20});
  const commit=git('rev-parse','--verify','--end-of-options',ref+'^{commit}').toString().trim();
  const dirs=[];
  function checkout(before){
    const dir=mkdtempSync(join(tmpdir(),'city-'));
    dirs.push(dir);
    const files=before?git('ls-tree','--name-only',commit).toString().split('\n'):readdirSync(root);
    for(const name of files)if(/^[\w-]+\.js$/.test(name)){
      const out=join(dir,name);
      if(before)writeFileSync(out,git('show',commit+':'+name));
      else copyFileSync(join(root,name),out);
    }
    writeFileSync(join(dir,'package.json'),'{"type":"module"}');
    appendFileSync(join(dir,'render.js'),'\nexport {builder as capture};\n');
    return dir;
  }
  function sample(dir,mode){
    return JSON.parse(execFileSync(process.execPath,['--expose-gc',fileURLToPath(import.meta.url),
      '--measure',dir,mode],{encoding:'utf8'}));
  }
  try{
    const reference=checkout(true),current=checkout(false);
    for(const mode of ['wide','short']){
      const run=()=>sample(current,mode),control=()=>sample(reference,mode);
      const [a,b]=mode==='wide'?[control(),run()]:[run(),control()].reverse();
      assert.deepEqual(a.data,b.data,mode);
      const {data,...before}=a,{data:_,...after}=b;
      console.log(JSON.stringify({commit,mode,data,before,after},null,2));
    }
  }finally{
    for(const dir of dirs)rmSync(dir,{recursive:true,force:true});
  }
}

if(process.argv[2]==='--measure')await measure(process.argv[3],process.argv[4]==='wide');
else if(process.argv[2])compare(process.argv[2]);
else throw Error('Supply a trusted Git revision, for example node scripts/compare-city.mjs HEAD');
