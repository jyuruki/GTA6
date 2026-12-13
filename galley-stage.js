// Isolated insert camera for the paused kitchen. The room is in cook-local
// space to keep sub-millimetre details close to the origin on mobile GPUs.
import {cookingPose,utensil} from './galley-action.js';
import {apartmentLayout,apartmentModel} from './bayside.js';
import {add,axes,cross,dot,piece,unit} from './galley-food.js';
import {actorGeometry,actorMovement} from './actor-model.js';
import {studioMesh,panelShading} from './studio-mesh.js';

export const cookLight=unit([-.628,.887,-.431]);
export const roomAnchor=station=>[5.127,0,station==='pan'?.923:-.46];
const rooms=new Map();
export function galleyRoom(station){
  const heat=station==='pan';
  if(rooms.has(heat))return rooms.get(heat);
  const [x,,z]=roomAnchor(station);
  const items=[];
  for(const p of apartmentLayout){
    if(heat&&p.model==='Café')continue;
    if(p.grocery&&(heat?p.model==='Skillet':p.model!=='Skillet'&&p.model!=='Plate'))continue;
    const node=piece(p.model,[p.z-z,p.y,x-p.x],
      [p.width||1,p.height||1,p.depth||1],axes((p.a||0)-Math.PI/2));
    node.source=apartmentModel(p);
    items.push(node);
  }
  for(const model of ['Shell','Across the water']){
    items.push({...piece(model,[-z,0,x],1,axes(-Math.PI/2)),source:utensil(model)});
  }
  rooms.set(heat,items);return items;
}
export function kitchenFrame(id,step,time,lead,outfit,angle=0,day=.38){
  const f=cookingPose(id,step,time,lead,outfit);
  const {person,station,work,ready}=f;
  const actor=piece('Cook',[0,0,0]);
  actor.source=actorGeometry(person,true);
  actor.motion=actorMovement(person,time,actor.source);
  f.items.push(actor);
  for(const p of f.items)p.source??=utensil(p.model);
  const tight=angle===1;
  const focus=ready?.091:.119;
  if(tight){
    const distance=ready?.754:.954;
    f.eye=add(work,[.363*distance,.765*distance,.338*distance]);
    f.at=add(work,[0,focus,0]);
    f.fov=ready?37:40;
  }else if(angle===2){
    f.eye=add(work,[-.351,.482,-.468]);
    f.at=add(work,[.018,focus,.01]);f.fov=ready?29:36;
  }else{
    f.eye=[.897,1.617,-1.131];
    f.at=[.012,1.339,-.269];f.fov=48.25;
  }
  f.daylight=Math.max(0,Math.min(1,Math.sin((day-.231)*Math.PI*2)*1.18+.07));
  f.room=galleyRoom(station);
  f.angle=angle;
  return f;
}
export function kitchenView(frame,aspect=1.75,lamp=false){
  const {eye,at,fov,work}=frame;
  const forward=lamp?cookLight.map(n=>-n):unit(add(at,eye,-1));
  const right=unit(cross(forward,[0,1,0])),up=unit(cross(right,forward));
  const pos=lamp?add(work,cookLight,2):eye;
  const h=lamp?1.035:Math.tan(fov*Math.PI/360),w=lamp?h:h*aspect;
  const near=lamp?.05:.045,far=lamp?3.93:64;
  const a=lamp?2/(far-near):(far+near)/(far-near);
  const b=lamp?-(far+near)/(far-near):-2*far*near/(far-near);
  const matrix=new Float32Array(16);
  for(let i=0;i<3;i++)matrix.set([right[i]/w,up[i]/h,forward[i]*a,lamp?0:forward[i]],i*4);
  const depth=-dot(pos,forward);
  matrix.set([-dot(pos,right)/w,-dot(pos,up)/h,depth*a+b,lamp?1:depth],12);
  return {pos,right,up,forward,w,h,near,far,matrix};
}

const metal=new Set(['brass','nickel','gold','metal','alloy','steel','chrome']);
const glazed=new Set(['teal','glaze','jade','ceramic','porcelain','jasper','vermilion','pale']);
const converted=new WeakMap();
export function kitchenModel(source){
  if(converted.has(source))return converted.get(source);
  const actor=!!source.pivots;
  const parts=(actor?[source]:studioMesh(source)).map(part=>{
    const {vertices,occlusion}=part;
    const faces=panelShading(part).map((f,i)=>{
      const face=part.faces[i],slot=face.slot||'';
      const finish=actor?face.finish||0:metal.has(slot)?4:slot==='lamp'||slot==='aqua'?6:
        glazed.has(slot)||slot==='#227c77'?5:slot==='yolk'||slot==='tomato'||slot==='bean'?7:0;
      const code=actor?face.color:source.palette[slot]||slot;
      const color=parseInt(code.slice(1),16);
      return {...f,finish,bone:face.bone,rgb:[color>>16,(color>>8)&255,color&255]};
    });
    return {vertices,faces,occlusion};
  });
  converted.set(source,parts);return parts;
}

const boxes=new WeakMap();
function bounds(source){
  if(boxes.has(source))return boxes.get(source);
  const lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x);
  for(const part of studioMesh(source))for(const v of part.vertices)for(let i=0;i<3;i++){
    lo[i]=Math.min(lo[i],v[i]);hi[i]=Math.max(hi[i],v[i]);
  }
  const middle=lo.map((n,k)=>(n+hi[k])*.5);
  const result={middle,radius:middle.map((n,k)=>hi[k]-n)};
  boxes.set(source,result);return result;
}
// Reject a whole cabinet, plate or fruit before expanding the mesh.
export function itemVisible(obj,view){
  if(obj.motion)return true;
  const {pos,basis,scale}=obj;
  const {middle,radius}=bounds(obj.source);
  const u=add(pos,view.pos,-1);
  for(let j=0;j<3;j++){
    const v=scale[j]*middle[j];
    for(let i=0;i<3;i++)u[i]+=basis[j][i]*v;
  }
  const d=dot(view.forward,u);
  const r=Math.hypot(radius[0]*scale[0],radius[1]*scale[1],radius[2]*scale[2]);
  if(d+r<view.near)return false;
  const {w,h}=view;
  return Math.abs(dot(view.up,u))<=h*d+r*Math.sqrt(1+h*h)&&
    Math.abs(dot(view.right,u))<=w*d+r*Math.sqrt(1+w*w);
}
