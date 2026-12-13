// Export the original survey to Blender. Skip the sculpted overlay so
// rebuilding a mountain never feeds last night's erosion back into the file.
import {buildStateWorld,stateTerrainCell} from '../../state-world.js';
import {trailSide} from '../../trail-width.js';
import {summits} from '../../state-mountains.js';

const sink={quad(){},box(){},cyl(){},tri(){},water(){}};
const world=buildStateWorld(sink,{survey:true});
const {landHeightAt:height}=world;
const dx=stateTerrainCell.width*2,dz=stateTerrainCell.depth*2;
const x0=(21-310)*dx,z0=(21-425)*dz;
const spacing=20.5;
function clearance(x,z,roads){
  let clearance=Infinity;
  for(const r of roads){
    const ax=x-r.x1,az=z-r.z1,u=r.x2-r.x1,v=r.z2-r.z1;
    const t=Math.max(0,Math.min(1,(ax*u+az*v)/(u*u+v*v)));
    clearance=Math.min(clearance,Math.hypot(ax-u*t,az-v*t)-r.w/2);
  }
  return clearance;
}
function survey(peak){
  const cx=(peak.u-310)*dx,cz=(peak.v-425)*dz,c=Math.cos(peak.angle),s=Math.sin(peak.angle);
  const trail=world.trails.find(t=>Math.hypot(cx-t.lookout.x,cz-t.lookout.z)<.01);
  const roads=world.roads.filter(r=>Math.hypot(cx-r.x1,cz-r.z1)<1020+r.lengthMetres);
  const points=trail.points.map(p=>[p.x-cx,p.z-cz,p.y,p.ox,p.oz,p.s,trailSide(p,-1),trailSide(p,1)]);
  const cells=[];
  const ir=Math.floor((cx-x0)/spacing),jr=Math.floor((cz-z0)/spacing);
  for(let j=jr-40;j<=jr+40;j++)for(let i=ir-40;i<=ir+40;i++){
    const x=x0+(i+.5)*spacing,z=z0+(j+.5)*spacing;
    const u=(x-cx)/dx,v=(z-cz)/dz;
    const r=Math.hypot((u*c+v*s)/peak.rx,(v*c-u*s)/peak.rz);
    if(r>1.73||clearance(x,z,roads)<46||world.survey.terrain(x,z)==='water')continue;
    if(world.blocks.some(b=>Math.abs(b.x-x)<18+b.w&&Math.abs(b.z-z)<18+b.d))continue;
    cells.push([i,j]);
  }
  // The approach roads split a few islands off the same contour.
  // Only sculpt cells connected to this summit.
  const all=new Map(cells.map(([i,j])=>[i+j*2048,[i,j]]));
  cells.length=0;
  function include(id){
    if(!all.has(id))return;
    cells.push(all.get(id));all.delete(id);
  }
  include(ir+jr*2048);
  for(const [i,j] of cells)for(const d of [-1,1,-2048,2048])include(i+j*2048+d);
  // Preserve the seed sequence across coast edits, including cells
  // removed when a bank runs through one of their corners.
  const sites=cells.slice();
  const dry=sites.filter(([i,j])=>!world.survey.wetCell(x0+(i+.5)*spacing,z0+(j+.5)*spacing,spacing*.5+.01));
  all.clear();
  for(const p of dry)all.set(p[0]+p[1]*2048,p);
  cells.length=0;
  include(ir+jr*2048);
  for(const [i,j] of cells)for(const d of [-1,1,-2048,2048])include(i+j*2048+d);
  const inCell=(x,z)=>cells.some(([i,j])=>i===Math.floor((x-x0)/spacing)&&j===Math.floor((z-z0)/spacing));
  let start=0;
  for(const [i,p] of trail.points.entries()){
    for(const u of [-5,5])for(const v of [-5,5]){
      if(!inCell(p.x+u,p.z+v))start=i+1;
    }
  }
  if(start>=points.length-10)throw Error('Lost the summit of '+peak.id);
  const samples=new Map();
  for(const [i,j] of cells)for(const a of [i,i+1])for(const b of [j,j+1]){
    const x=x0+spacing*a,z=z0+spacing*b;
    samples.set(a+b*2048,[a,b,height(x,z)]);
  }
  return {id:peak.id,name:peak.name,trail:trail.id,points,cells,sites,start,cx,cz,x0:x0-cx,z0:z0-cz,
    spacing,samples:[...samples.values()],lift:peak.rise,rx:peak.rx*dx,rz:peak.rz*dz,angle:peak.angle};
}
const parks=summits.map(survey);
const keys=parks.flatMap(t=>t.cells.map(([i,j])=>i+j*2048));
if(new Set(keys).size!==keys.length)throw Error('Overlapping summits');
process.stdout.write(JSON.stringify(parks));
