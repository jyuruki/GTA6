import court from './studio-hardcourt.js';
import {panelGeometry} from './court-paint.js';
import {studioMesh} from './studio-mesh.js';
import {fixtureKit} from './fixture-model.js';
import {cordPoint} from './court-net.js';
import {scoreLights,displaySegments} from './court-score.js';
import {rigidTag} from './actor-light.js';
import {order} from './actor-skin.js';

export const finishes=[{},{
  boundary:'#3f3d69',perimeter:'#454769',three:'#62669b',inside:'#7b84af',
  box:'#4aa7a2',apron:'#383c60',sun:'#ffb469',sea:'#583f72',wave:'#9b7289',
  tide:'#755786',peach:'#ffa679',surf:'#83cec0',dark:'#2f3458',
  ocean:'#4a4d80',wake:'#886e94',deep:'#313c5c',teal:'#614b65'
},{
  boundary:'#333d45',perimeter:'#904337',three:'#b96043',inside:'#ca7957',
  box:'#446963',apron:'#493e38',sun:'#ffe378',sea:'#26574c',wave:'#467267',
  tide:'#726448',peach:'#c06545',surf:'#e3bc77',dark:'#303e41',
  ocean:'#975c43',wake:'#bf7958',deep:'#303f3d',teal:'#4c5546'
}];
const metal=new Set(['shale','steel','metal','trim','rail']);
const light=new Set(['tube','halo','emerald']);
function material(slot,model){
  if(model==='Breakwater'&&slot!=='shale')return 35;
  return metal.has(slot)?1:light.has(slot)?4:slot==='glass'||slot==='shine'?2:0;
}
const kit=fixtureKit(court,finishes,material,panelGeometry);

export function mountCourt(g,site,solids,lights){
  const c=Math.cos(site.a),s=Math.sin(site.a),{baseY}=site;
  const at=(x,y,z)=>[site.x+x*c-z*s,baseY+y,site.z+x*s+z*c];
  const dye=site.id==='bayside-court'?1:site.id==='gellhorn-court'?2:0;
  const parts=site.park=[];
  const {width,length,deck,park}=court.Breakwater.meta;
  const l=width*.5,t=length*.5;
  g.pave?.(at(-l,deck,-t),at(-l,deck,t),at(l,deck,t),at(l,deck,-t));
  for(const [model,u,v,w,yaw] of park){
    // Model -Z points towards the scoring basket. The placement axes
    // used by the roadside parcel point towards the other baseline.
    const [x,y,z]=at(-u,v,-w),a=site.a+Math.PI+yaw;
    const ca=Math.cos(a),sa=Math.sin(a);
    const point=(dx,dz)=>({x:x+ca*dx-sa*dz,z:z+sa*dx+ca*dz});
    const meta=court[model].meta,[ox,oy,oz,r]=meta.bounds,center=point(ox,oz);
    const part={model,dye,x,y,z,a,c:ca,s:sa,cx:center.x,cy:y+oy,cz:center.z,r,
      goal:model==='Cotton12'&&w<0};
    parts.push(part);
    const post=(dx,dz,r,h)=>solids.push({...point(dx,dz),r,h,baseY});
    const block=(dx,dz,w,d,h)=>solids.push({...point(dx,dz),w,d,h,a,baseY});
    switch(model){
      case 'HighWater':post(0,meta.post,.248,3.61);break;
      case 'Beacon':{
        post(0,0,.191,6.81);
        const [u,v,w]=meta.lens;
        lights?.push({...point(u,w),y:y+v,court:true});
        break;
      }
      case 'EveningTide':block(0,0,16.62,.29,3.24);break;
      case 'Foxtail':post(0,0,.837,.56);break;
      case 'GateSix':post(0,0,.166,3.43);break;
      case 'Promenade':block(0,.096,5.46,2.38,1.52);break;
      case 'HalfTime':block(.204,0,1.996,.513,.69);break;
      case 'Circuit':for(const side of [-1,1])post(1.2*side,-2,.119,2.54);break;
    }
  }
  return (u,v)=>{const [x,,z]=at(u,0,v);return {x,z}};
}

// Each distinct height of the net can use one affine bone. Include the
// small knots and both sides of each hem so their interpolation agrees
// with the editable shape keys. Never rebuild the mesh during a swish.
let heights;
const poseCache=new WeakMap(),rest=[];
function netHeights(){
  if(!heights){
    const unique=new Set();
    for(const piece of studioMesh(court.Cotton12))for(const p of piece.vertices)unique.add(p[1]);
    heights=[...unique].sort((a,b)=>b-a);
    if(heights.length>order.length)throw Error('Net exceeds the joint palette');
  }
  return heights;
}
function netTag(p){return rigidTag(netHeights().indexOf(p[1]),0)}
export function netBones(rows){
  const key=rows||rest;
  if(poseCache.has(key))return poseCache.get(key);
  const levels=netHeights(),palette=new Float32Array(levels.length*16);
  for(const [i,h] of levels.entries()){
    const off=i*16;
    const [x,y,z]=cordPoint([0,h,0],rows);
    const scale=cordPoint([1,h,0],rows)[0]-x;
    palette[off]=palette[off+10]=scale;
    palette[off+5]=palette[off+15]=1;
    palette[off+12]=x;palette[off+13]=y-h;palette[off+14]=z;
  }
  poseCache.set(key,palette);
  return palette;
}

const idle={score:[0,0],shotClock:14};
const segments=displaySegments(),lit=new WeakMap();
function board(part,match){
  const lamps=scoreLights(match||idle),code=lamps.join('.');
  const previous=lit.get(part);
  if(previous?.code===code)return previous;
  const faces=[];
  for(const lamp of segments){
    if(!(lamps[lamp.digit]&lamp.bit))continue;
    const color=court.Tally.palette[lamp.color];
    const vertices=lamp.pts.map(([x,y,z])=>[part.x+part.c*x-part.s*z,part.y+y,part.z+part.s*x+part.c*z]);
    faces.push({pts:lamp.pts,vertices,color});
  }
  const state={code,faces};
  lit.set(part,state);
  return state;
}

export function visitCourts(sites,eye,frame,visible,software,visit,cover){
  if(!sites)return;
  const far=software?152:360;
  for(const site of sites){
    if(!site.park||Math.abs(eye[0]-site.x)>far+24||Math.abs(eye[2]-site.z)>far+24)continue;
    if(!visible(site.x,site.baseY+3,site.z,23))continue;
    const match=frame.sport?.court?.id===site.id?frame.sport.court:null;
    for(const part of site.park){
      const {cx,cy,cz,model}=part;
      const rows=part.goal&&match?.net;
      const r=part.r+(rows?.length ? .29 : 0);
      if(!visible(cx,cy,cz,r)||cover&&cover(cx-r,cz-r,cx+r,cz+r,cy+r,cy-r))continue;
      const d=Math.max(0,Math.hypot(cx-eye[0],cy-eye[1],cz-eye[2])-r);
      if(d>far||model==='Cotton12'&&d>(software?28:76)||model==='HalfTime'&&d>(software?42:104))continue;
      const level=d<(software?3.86:18)?2:d<(software?10:48)?1:0;
      const display=model==='Tally'&&d<(software?52:116)?board(part,match):null;
      visit(part,level,rows,display);
    }
  }
}
export const courtKey=kit.key;
export function courtMesh(g,part,level){
  return kit.mesh(g,part,level,part.model==='Cotton12'?netTag:null);
}
export function lampMesh(g,display){
  for(const {pts:[a,b,c,d],color} of display.faces)g.quad(a,b,c,d,color,4);
  return g;
}
export function projectCourt(part,level,rows,display,draw,project){
  kit.project(part,level,part.a,draw,project,rows?v=>cordPoint(v,rows):null);
  if(display)for(const f of display.faces)draw(f.vertices,f.color,4,project&&f.vertices.map(project),f);
}

// Combine the four inward-aimed lights in court coordinates. The road
// lamp budget can still be used on the adjacent street. Fade at the park
// boundary and at the end of the lighting range, including aerial views.
export function parkLight(sites,eye,light,rain){
  const strength=Math.max(0,1-light,rain*.42);
  if(!sites||strength<.003)return null;
  let best=null,distance=125;
  for(const p of sites){
    if(!p.park||Math.abs(p.x-eye[0])>distance||Math.abs(p.z-eye[2])>distance)continue;
    const d=Math.hypot(p.x-eye[0],p.baseY-eye[1],p.z-eye[2]);
    if(d>=distance)continue;
    best=p;distance=d;
  }
  if(!best)return null;
  const {x,z,baseY:y,a}=best;
  return {x,y,z,c:Math.cos(a),s:Math.sin(a),power:strength*Math.min(1,(125-distance)/34)};
}
export function parkExposure(p,point,floor=false){
  const x=point[0]-p.x,y=point[1]-p.y,z=point[2]-p.z;
  if(y<-.12||y>7.15||Math.abs(x)>23||Math.abs(z)>23)return 0;
  const u=Math.abs(x*p.c+z*p.s),v=Math.abs(z*p.c-x*p.s);
  const edge=Math.max(0,Math.min(1,(13.6-u)/4.2,(19.1-v)/3.1,(7.15-y)/3));
  const bright=floor ? .84 : .66+.31*Math.max(0,1-((u-5)**2+(v-9)**2)/108);
  return edge*bright*p.power;
}
