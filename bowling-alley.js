// Coordinates for the simulation are right, up, forward. Blender's local
// +Z faces the player. Keep a single rotation for seats, lamps and solids.
import hall from './studio-lanes.js';
import {onRail} from './lane-cycle.js';
import {laneDisplay} from './lane-score.js';
import {resinColor,laneTags} from './lane-finish.js';
import {fixtureKit} from './fixture-model.js';
import {panelGeometry} from './court-paint.js';
import {equipment} from './sport-art.js';
import {studioMesh} from './studio-mesh.js';
import recreation from './studio-recreation.js';

export const foul=-9.3,headPin=foul+18.288,laneY=.149;
export function rack(){
  const pins=[];
  for(let row=0;row<4;row++)for(let j=0;j<=row;j++){
    pins.push({id:pins.length+1,x:(j-.5*row)*.3048,z:headPin+row*.3048*Math.sqrt(.75)});
  }
  return pins;
}

const finishes=[{},{
  lagoon:'#32638b',petrol:'#233f66',aqua:'#6c91b4',mint:'#ddd1f1',clay:'#965382',
  velvet:'#545c95',leather:'#3c477b',pink:'#ff9e9f',ice:'#b2e1ff',walnut:'#694742',oak:'#a56758'
},{
  lagoon:'#317253',petrol:'#164641',aqua:'#74b787',cap:'#573942',ice:'#fff2a3',
  velvet:'#c16145',leather:'#974431',acoustic:'#463541',fig:'#573643',rose:'#b45639'
}];
const metal=new Set(['aluminium','chrome','brass','gold','steel','sheet']);
const glow=new Set(['tube','ice','sherbet','pink','lemon','ember']);
function finish(slot){
  return glow.has(slot)?4:metal.has(slot)?1:slot==='glass'?2:0;
}
const kit=fixtureKit(hall,finishes,finish,panelGeometry);
export const laneKey=kit.key;
const spots=rack();

export function bowlingAlley(g,site,world){
  const yaw=site.a+Math.PI,c=Math.cos(yaw),s=Math.sin(yaw);
  const at=(x,y,z)=>[site.x+c*x-s*z,site.baseY+y,site.z+s*x+c*z];
  const dye=site.id==='bayside-lanes'?1:site.id==='gellhorn-lanes'?2:0;
  const {parts,entry}=hall.Mariner.meta;
  g.rainRoof?.(...at(0,5.445,1.04),14.47,28.746,yaw);
  g.rainRoof?.(...at(0,5.245,15.275),14.55,3.05,yaw);
  const house=site.house={c,s,dye,parts:[],seats:[],returns:[],heads:[]};
  const add=(model,u,v,w,a=0)=>{
    const [x,y,z]=at(u,v,w),angle=yaw+a,ca=Math.cos(angle),sa=Math.sin(angle);
    const meta=hall[model]?.meta;
    const [ox,oy,oz,r]=meta?.bounds||(model==='RackBall'?[0,0,0,.11]:[0,.195,-.396,.837]);
    const part={x,y,z,c:ca,s:sa,a:angle,model,dye,extents:meta?.extents,
      cx:x+ca*ox-sa*oz,cy:y+oy,cz:z+sa*ox+ca*oz,r};
    house.parts.push(part);
    return part;
  };
  for(const record of parts){
    const {model,x,y,z,a,row,move}=record;
    const part=add(model,x,y,z,a);
    part.row=row;part.move=move;
    const meta=hall[model].meta;
    for(const [dx,dy,dz,w,h,d] of meta.solids||[]){
      world.solids.push({x:part.x+part.c*dx-part.s*dz,z:part.z+part.s*dx+part.c*dz,
        baseY:part.y+dy,w,d,h,a:part.a});
    }
    if(model==='CoralClub')house.seats.push(part);
    if(model==='Backspin'){
      house.returns.push(part);
      for(let i=0;i<3;i++){
        const [,dy,dz]=onRail(i);
        const spare=add('RackBall',x,y+dy,z+dz,1.4*i+row*.643);
        spare.row=row;spare.slot=i;
        spare.colors=Array.from({length:4},(_,dye)=>({...spare,dye}));
      }
    }
    if(model==='Moonstone')house.heads.push(part);
    if(model==='SugarMaple'){
      const w=meta.width/2;
      g.pave?.(at(x-w,laneY,meta.start),at(x+w,laneY,meta.start),
        at(x+w,laneY,meta.end),at(x-w,laneY,meta.end),true);
      add('Rack',x,laneY,-headPin).row=row;
    }
  }
  // Register the remaining deck for ordinary walk-up interactions.
  g.pave?.(at(-6.74,.1115,9.301),at(6.74,.1115,9.301),
    at(6.74,.1115,15.51),at(-6.74,.1115,15.51));
  for(const w of [-8.527,-2.69,3.07,9.31,13.491]){
    const [x,y,z]=at(0,4.55,w);
    world.lights?.push({x,y,z,alley:true});
  }
  const [x,,z]=at(0,0,entry);
  return {x,z};
}

// A full, unplayed lane is one indexed mesh. The active rack is replaced
// by the exact simulated pins in both renderers until the player leaves.
export function laneMesh(g,part,level){
  if(part.model==='RackBall'){
    equipment(g,part.model,p=>p,part.dye);return g;
  }
  if(part.model!=='Rack')return kit.mesh(g,part,level);
  for(const p of spots)equipment(g,level===2?'Pin':'LanePin',
    ([x,y,z])=>[x+p.x,y,z+headPin-p.z]);
  return g;
}
const pinSets=new WeakMap();
function projectRack(part,draw,project){
  let faces=pinSets.get(part);
  if(!faces){
    faces=[];
    const spare=part.model==='RackBall',mesh=spare?recreation.RackBall:recreation.LanePin;
    for(const p of spare?[{x:0,z:headPin}]:spots)for(const block of studioMesh(mesh)){
      const pts=block.vertices.map(([x,y,z])=>{
        const u=x+p.x,v=z+headPin-p.z;
        return [part.x+part.c*u-part.s*v,part.y+y,part.z+part.s*u+part.c*v];
      });
      for(const {slot,ids} of block.faces){
        const color=spare&&resinColor(slot,part.dye)||mesh.palette[slot];
        faces.push({vertices:ids.map(i=>pts[i]),color,mat:spare?laneTags.resin+part.dye:laneTags.pin});
      }
    }
    pinSets.set(part,faces);
  }
  for(const f of faces)draw(f.vertices,f.color,f.mat,project&&f.vertices.map(project),f);
}
export function projectLane(part,level,draw,project,display){
  if(part.model==='Rack'||part.model==='RackBall')return projectRack(part,draw,project);
  kit.project(part,level,part.a,draw,project);
  if(display)for(const f of display.faces)draw(f.vertices,f.color,4,project&&f.vertices.map(project),f);
}

export function lanePosition(site,point){
  const {c,s}=site.house,dx=point[0]-site.x,dz=point[2]-site.z;
  return [c*dx+s*dz,point[1]-site.baseY,c*dz-s*dx];
}
export function laneLight(sites,eye){
  if(!sites)return null;
  for(const site of sites){
    if(!site.house||Math.abs(eye[0]-site.x)>64||Math.abs(eye[2]-site.z)>64)continue;
    const [x,y,z]=lanePosition(site,eye);
    if(Math.abs(x)<=36&&y<=24&&z<53&&z>-23)return site;
  }
  return null;
}

function inside(entryX,entryY,entryZ){
  return Math.abs(entryX)<7.1&&entryY<5.37&&entryZ>=-12.89&&entryZ<=15.428;
}
// Exterior cameras only need the inside if their rays could pass through
// the door. Conservatively project each part's bounding volume onto the
// opening, including a margin for camera motion and overhanging trim.
function throughDoor(x,y,z,u,v,w,r){
  if(w+r>=14.43)return true;
  const d=z-14.43;
  const h=z-w;
  const spread=r*(d+Math.abs(x-u)+Math.abs(y-v))/Math.max(.001,h-r);
  const side=x+d/h*(u-x),high=y+d/h*(v-y);
  return Math.abs(side)<3.15+spread&&high<3.79+spread;
}
const outer=new Set(['Mariner','Starlight']);
export function visitLanes(sites,eye,frame,visible,software,visit,cover,shadow=false,planes=null){
  if(!sites)return;
  const far=software?157:387;
  for(const site of sites){
    if(!site.house||Math.abs(site.x-eye[0])>far||Math.abs(site.z-eye[2])>far)continue;
    if(!visible(site.x,site.baseY+2.55,site.z,19.42))continue;
    const [x,y,z]=lanePosition(site,eye),near=inside(x,y,z);
    const dist=Math.hypot(x,y-2,z);
    const open=near||z>14.19&&dist<(software?53:112);
    const match=frame.sport?.lane?.id===site.id?frame.sport.lane:null;
    for(const source of site.house.parts){
      let part=source;
      const {model,cx,cy,cz,r,row}=part;
      if(!outer.has(model)){
        if(!open||shadow)continue;
        if(!near&&!throughDoor(x,y,z,...lanePosition(site,[cx,cy,cz]),r))continue;
      }
      if(model==='Rack'&&!row&&match)continue;
      const sphere=r+(part.move?2.41:0);
      if(!visible(cx,cy,cz,sphere)||cover&&cover(cx-sphere,cz-sphere,cx+sphere,cz+sphere,cy+sphere,cy-sphere))continue;
      if(planes&&!orientedFixtureVisible(planes,part))continue;
      const d=Math.max(0,Math.hypot(cx-eye[0],cy-eye[1],cz-eye[2])-r);
      if(d>far||model==='Rack'&&d>(software?26:56))continue;
      const level=shadow?0:d<(software?2.66:6.2)?2:d<(software?8.13:18)?1:0;
      if(part.move&&!row&&match?.cycle){
        const {y:dy,z:dz}=match.cycle[part.move];
        if(dy||dz)part={...part,mobile:true,x:part.x-part.s*dz,y:part.y+dy,z:part.z+part.c*dz};
      }
      if(model==='RackBall'){
        if(d>(software?11:21))continue;
        const dye=match?.dyes?.[row>0?0:1]??(row>0?0:2);
        part=part.colors[(dye+1+part.slot)%4];
      }
      const board=model==='HighScore'||model==='Moonstone';
      const display=board&&d<(software?23:55)?laneDisplay(part,match):null;
      visit(part,level,display,!outer.has(model));
    }
  }
}

// Reject only the exterior. The entrance is the one opening and the roof,
// sides and back are opaque even on the coarsest mesh. Leave room for the
// entire near plane at steep angles and ultrawide aspect ratios.
export function hallEnclosed(site,eye,forward,right,up,xlim,ylim){
  if(!site)return false;
  const [x,y,z]=lanePosition(site,eye);
  const buffer=.038+.24*Math.hypot(1,xlim,ylim);
  if(Math.abs(x)>6.806-buffer||y<.031+buffer||y>4.934-buffer||
    z< -12.532+buffer||z>16.32)return false;
  const {c,s}=site.house;
  if(z>=14.55){
    // The full-body approach camera sits just under the canopy. Only
    // reject the street if all four corner rays enter the central opening.
    if(Math.abs(x)>2.601||y>3.361||y<.17)return false;
    for(const u of [-xlim,xlim])for(const v of [-ylim,ylim]){
      const rx=forward[0]+u*right[0]+v*up[0],rz=forward[2]+u*right[2]+v*up[2];
      const ry=forward[1]+u*right[1]+v*up[1],along=rz*c-rx*s;
      if(along>=-.02)return false;
      const t=(14.439-z)/along;
      if(Math.abs(x+t*(rx*c+rz*s))>2.638||y+t*ry<.169||y+t*ry>3.379)return false;
    }
    return true;
  }
  const dot=v=>v[2]*c-v[0]*s;
  const straight=dot(forward);
  if(straight+Math.abs(dot(right))*xlim+Math.abs(dot(up))*ylim<-.008)return true;
  // Test the four sides and the forward half space. The opening is
  // deliberately widened to include the rounded jambs at high angles.
  if(z>14.55-buffer)return false;
  function outside(a,b,d){
    const nx=a*c+d*s,nz=d*c-a*s;
    return Math.abs(nx)*3.01+(b>0?3.855:0)*b-nx*x-b*y+nz*(14.693-z)<-.051;
  }
  if(outside(...forward))return true;
  for(const [v,k] of [[right,xlim],[up,ylim]])for(const sign of [-1,1]){
    if(outside(k*forward[0]+sign*v[0],k*forward[1]+sign*v[1],k*forward[2]+sign*v[2]))return true;
  }
  return false;
}

export function orientedFixtureVisible(planes,part){
  const {c,s,cx,cy,cz,extents}=part;
  if(!extents||part.move)return true;
  const [w,h,d]=extents;
  for(const [a,b,e,t] of planes){
    const r=Math.abs(a*c+e*s)*w+Math.abs(b)*h+Math.abs(e*c-a*s)*d;
    if(a*cx+b*cy+e*cz+t< -r-.008)return false;
  }
  return true;
}
