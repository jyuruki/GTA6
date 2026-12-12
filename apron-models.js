import {entranceFraction} from './apron-passengers.js';
import library from './studio-ramp.js';
import {studioMesh} from './studio-mesh.js';

// Object bounds in model metres. The bridge pivot is at the terminal wall.
// Leave the carts detachable so empty ones can share the exact same chassis.
const bounds={
  AutoDoor:[0,1.6,0,1.724],
  Plover:[0,1,0,1.96],Roller:[0,.75,.15,1.62],CheckedBags:[0,.84,0,.96],
  HeadHouse:[0,3.44,-3,20.22],Lookout:[0,9.39,0,10.19],Sweep:[0,.36,0,1.89],
  Skyway:[5.14,1.64,0,5.62]
};

export function groundService(f,site){
  const items=site.ramp=[];
  function add(model,x,y,z,yaw=0,dye=0){
    const p=f.at(x,z,site.a+yaw);
    const [u,v,w,r]=bounds[model],c=Math.cos(p.a),s=Math.sin(p.a);
    const contact=model==='Plover'?[.98,1.526]:model==='Roller'?[.857,1.066]:null;
    items.push({...p,y,model,dye,c,s,cx:p.x+u*c-w*s,cz:p.z+u*s+w*c,cy:y+v,r,contact});
  }
  const {fore}=site;
  add('HeadHouse',0,0,fore);
  for(const sign of [-1,1]){
    add('AutoDoor',sign*library.AutoDoor.meta.center,0,fore-.019);
    items.at(-1).leaf=sign;
  }
  for(const x of library.HeadHouse.meta.posts)f.pole(x,fore-5.28,.177,4.31);
  // The old rectangular slab registered a roof implicitly. Follow the
  // leading edge of the new canopy with adjacent strips, including its ends.
  for(let i=-9;i<=9;i++){
    const x=i*2.04;
    const depth=5.837+.304*Math.cos(x*Math.PI/19.65)-.0045*Math.max(0,Math.abs(x)-13)**2;
    f.rainRoof(x,4.39+.137*Math.cos(x*Math.PI/9.86)+.0014*x*x,fore-depth/2,2.045,depth);
  }
  const deck=.078;
  for(const [i,wing] of site.footprints.filter(p=>p.id.startsWith('concourse')).entries()){
    for(const side of [-1,1]){
      const z=wing.cv,hand=side>0?0:Math.PI;
      const dye=(i+(side>0?1:0))%2;
      add('Skyway',side*27,deck,z-5.57,hand,dye);
      f.block(side*32.02,z-5.57,9.99,2.17,3.33);
      f.rainRoof(side*32.02,3.24,z-5.57,9.99,2.12);
      const x=side*33.7,head=z+5.8;
      add('Plover',x,deck,head,0,dye);
      f.block(x,head,1.54,2.67,2.004);
      const {socket,tongue}=library.Roller.meta;
      let at=head+library.Plover.meta.socket-tongue;
      for(let n=0;n<3;n++){
        add('Roller',x,deck,at,0,dye);
        if(n!==2||!dye)add('CheckedBags',x,deck,at,0,(n+dye)%3);
        f.block(x,at,1.42,1.804,1.549);
        at+=socket-tongue;
      }
    }
  }
  add('Lookout',-42,.066,45);
  add('Sweep',-42,17.685,45);
  f.block(-42,45,3.23,3.23,16);
}

const tint=[{},{
  body:'#d97d4a',step:'#a1573c',lip:'#f8ba78',marine:'#994c39',paint:'#b5694e',
  lipblue:'#ffd799',wine:'#876162',dusk:'#538c92',deck:'#303f51'
},{body:'#55808b',step:'#384c59',deck:'#8e543f',dusk:'#dc9568',wine:'#b18346'}];
const metal=new Set(['metal','chrome','rail','steel','buckle','alloy']);
const glow=new Set(['lamp','light','amber','sunset']);
const glass=new Set(['glass','sky']);
const detail=new Map();
export const rampKey=(part,level)=>part.model+'|'+part.dye+'|'+level;

function groups(part,level){
  const key=rampKey(part,level);
  if(detail.has(key))return detail.get(key);
  const source=library[part.model];
  const pieces=[];
  for(const {bone,vertices,faces,occlusion} of studioMesh(source)){
    if(bone>level)continue;
    const polygons=[];
    for(const {ids,slot} of faces){
      const color=tint[part.dye][slot]||source.palette[slot];
      const mat=metal.has(slot)?1:glow.has(slot)?4:glass.has(slot)?2:0;
      const light=occlusion?ids.map(i=>1-occlusion[i]/37.5):null;
      polygons.push({ids,color,mat,light});
    }
    pieces.push({vertices,polygons});
  }
  detail.set(key,pieces);
  return pieces;
}

// Both views submit the same grouping and rotation to shadow and colour passes.
// Keep the antenna phase tied to the simulation, including when paused.
export function visitRamp(site,eye,frame,visible,software,visit,cover){
  if(!site?.ramp||Math.abs(eye[0]-site.x)>609||Math.abs(eye[2]-site.z)>698)return;
  const time=frame.simTime??frame.time??0;
  const stroke=entranceFraction(site,frame,eye)*library.AutoDoor.meta.stroke;
  for(const parked of site.ramp){
    let part=parked;
    if(part.leaf&&stroke){
      const dx=part.leaf*stroke*part.c,dz=part.leaf*stroke*part.s;
      part={...part,x:part.x+dx,z:part.z+dz,cx:part.cx+dx,cz:part.cz+dz};
    }
    const {cx,cy,cz,r,model}=part;
    if(!visible(cx,cy,cz,r))continue;
    if(cover&&cover(cx-r,cz-r,cx+r,cz+r,cy+r,cy-r))continue;
    const distance=Math.max(0,Math.hypot(cx-eye[0],cy-eye[1],cz-eye[2])-r);
    const large=model==='Lookout'||model==='HeadHouse'||model==='Skyway'||model==='Sweep'||model==='AutoDoor';
    if(distance>(large?516:205))continue;
    const d=distance/(large?1.64:1);
    const level=d<(software?6.6:25)?2:d<(software?24:69)?1:0;
    const a=part.a+(model==='Sweep'?(time%5)*Math.PI*.4:0);
    visit(part,level,a);
  }
}
export function rampMesh(g,part,level){
  for(const {vertices,polygons} of groups(part,level)){
    for(const {ids,color,mat,light} of polygons){
      const [a,b,c,d]=ids.map(i=>vertices[i]);
      g.tri(a,b,c,color,mat,undefined,undefined,light);
      if(d)g.tri(a,c,d,color,mat,undefined,undefined,light&&[light[0],light[2],light[3]]);
    }
  }
  return g;
}
// A parked tractor, bridge or cart needs one transform per vertex
// when the detail level changes. Camera and light response stay live.
// Keep one transformed copy per stand. The moving leaves and antenna
// never enter this cache.
const mounted=new WeakMap();
function fit(part,level,angle){
  const fixed=!part.leaf&&part.model!=='Sweep';
  const saved=fixed&&mounted.get(part);
  if(saved&&saved.level===level)return saved.items;
  const c=Math.cos(angle),s=Math.sin(angle);
  const items=groups(part,level).map(({vertices,polygons})=>{
    const points=vertices.map(([x,y,z])=>[part.x+c*x-s*z,part.y+y,part.z+s*x+c*z]);
    return {points,polygons:polygons.map(({ids,color,mat})=>({ids,color,mat,
      vertices:ids.map(i=>points[i])}))};
  });
  if(fixed)mounted.set(part,{items,level});
  return items;
}
export function projectRamp(part,level,angle,draw,project){
  for(const {points,polygons} of fit(part,level,angle)){
    const view=project&&points.map(project);
    for(const face of polygons){
      const {ids,vertices,color,mat}=face;
      draw(vertices,color,mat,view&&ids.map(i=>view[i]),face);
    }
  }
}
