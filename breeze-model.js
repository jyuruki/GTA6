import source from './studio-breeze.js';
import {studioMesh,panelShading} from './studio-mesh.js';

// The modeller, timetable, seats and camera all use the same surveyed points.
export const breezeLayout=source.Breeze.meta;
const {radius,axles,track,step,pop,travel,column}=breezeLayout;
const groups=new Map();
const material={
  windscreen:38,windows:2,reflection:2,light:4,amber:4,led:4,red:4,
  metal:1,silver:1,steel:1,brand:1,paint:1,mint:1,rail:1,teal:1,
  vinyl:30,fabric:30,ceiling:30,weave:30,poppy:30
};
const ease=f=>f<0?0:f>1?1:f*f*(3-2*f);
const wheelOrigin=[-1,1,-1,1].map((s,i)=>[s*track,radius,axles[i>>1]]);
const tilt=Math.hypot(.142,.225),up=.142/tilt,rake=-.225/tilt;

export function shutter(open){
  // Pop clear of the body before sliding over the fixed windows. Bring the
  // tread out only once the inside edges of the doors are moving away.
  return {lift:pop*ease(open*5),slide:travel*ease((open-.2)/.8),
    tread:step*ease((open-.1)/.63)};
}

export function breezeGroups(v,detail,draw){
  if(!detail){draw('BreezeDistant',0,0);return}
  const name=detail==='street'?'BreezeStreet':'Breeze';
  const {lift,slide,tread}=shutter(v.open);
  draw(name,0,0);
  draw(name,1,-slide,lift);
  draw(name,2,slide,lift);
  draw(name,3,0,tread);
  const steer=v.steer||0,curve=Math.tan(.5*steer)/-axles[0];
  for(const [i,[x,y,z]] of wheelOrigin.entries()){
    const spin=-((v.roll?.[i]??v.travel??0)/radius%(2*Math.PI));
    const turn=Math.atan(-z*curve/(1-x*curve));
    draw(name,4+i,z,x,{spin,turn,y:v.hubs?.[i]??y});
  }
  if(name==='Breeze')draw(name,8,0,0,{column:[...column,-.75*steer]});
}

// The accelerator turns each wheel in its own local coordinates. For the
// CPU path rotate around exactly the same axle and tilted steering shaft.
export function breezeTurn(motion){
  if(!motion)return p=>p;
  if(motion.column){
    const [u,v,w,a]=motion.column,c=Math.cos(a),s=Math.sin(a);
    return ([x,y,z])=>{
      const h=(y-v)*up+(z-w)*rake,d=(x-u)*s+(c-1)*h;
      return [u+(x-u)*c-h*s,y+up*d,z+rake*d];
    };
  }
  const c=Math.cos(motion.spin),s=Math.sin(motion.spin);
  return ([x,y,z])=>[x,c*y-s*z+motion.y,s*y+c*z];
}

function section(name,group){
  const key=name+'/'+group;
  if(groups.has(key))return groups.get(key);
  const model=source[name],axle=wheelOrigin[group-4];
  const pieces=[];
  for(const part of studioMesh(model)){
    if(part.bone!==group)continue;
    const vertices=axle?part.vertices.map(p=>p.map((t,i)=>t-axle[i])):part.vertices;
    pieces.push({part,vertices});
  }
  groups.set(key,pieces);
  return pieces;
}

export function breezeMesh(g,name,group,project){
  const palette=source[name].palette;
  for(const {part,vertices} of section(name,group)){
    const vs=project?vertices.map(project):vertices;
    for(const {ids,slot,corners,n} of (project?part.faces:panelShading(part))){
      const co=palette[slot],tag=group===8?21:material[slot]||0;
      const [a,b,c,d]=ids;
      if(project){
        if(d!==undefined)g.quad(vs[a],vs[b],vs[c],vs[d],co,tag);
        else g.tri(vs[a],vs[b],vs[c],co,tag);
        continue;
      }
      const ambient=tag!==4&&tag!==38&&part.occlusion;
      const contact=ambient&&ids.map(i=>1-ambient[i]/37.5);
      g.tri(vs[a],vs[b],vs[c],co,tag,n,corners,contact);
      if(d!==undefined)g.tri(vs[a],vs[c],vs[d],co,tag,n,
        [corners[0],corners[2],corners[3]],contact&&[contact[0],contact[2],contact[3]]);
    }
  }
  return g;
}
