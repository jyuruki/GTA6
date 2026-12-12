import {craftPose,craftPoint,isWatercraft} from './harbor-motion.js';
// Shared Blender meshes. Keep the paint-specific GPU buffers static. The
// independent propeller and both rotors use the Blender spindle locations.
import models from './studio-harbor.js';
import {studioMesh,panelShading} from './studio-mesh.js';
import {tint} from './human-appearance.js';

export function assembleHarbor(g,style,paint,far=false){
  const model=models[(style==='boat'?'Gull18':'Skipper')+(far?'Lo':'')];
  const palette={...model.palette};
  if(paint&&!(style!=='boat'&&paint==='#d8cdb1')){
    palette.paint=paint;
    palette.shadow=tint(paint,.59);
    palette.shine=tint(paint,1.16);
  }
  for(const part of studioMesh(model)){
    for(const {ids,slot,corners,n} of panelShading(part)){
      const v=part.vertices;
      for(let i=1;i+1<ids.length;i++)g.tri(v[ids[0]],v[ids[i]],v[ids[i+1]],palette[slot],part.bone,n,
        [corners[0],corners[i],corners[i+1]]);
    }
  }
  return g;
}

const reduced=new WeakSet();
const index=new WeakMap();
function batches(model){
  if(index.has(model))return index.get(model);
  const result=studioMesh(model).map(part=>{
    const triangles=[];
    for(const {ids,slot} of part.faces){
      for(let i=1;i+1<ids.length;i++)triangles.push([ids[0],ids[i],ids[i+1],model.palette[slot]]);
    }
    return {...part,triangles,points:part.vertices.map(()=>[0,0,0])};
  });
  index.set(model,result);
  return result;
}
function draw(part,tri){
  const pts=part.points;
  for(const [i,j,k,col] of part.triangles)tri(pts[i],pts[j],pts[k],col,part.bone);
}
export function visitAirSupport(units,eye,triangle,visible){
  for(const u of units||[]){
    const pad=u.base;
    if(Math.hypot(pad.x-eye[0],pad.z-eye[2])<190&&(!visible||visible(pad.x,pad.y,pad.z,6.4))){
      for(const part of batches(models.Landing)){
        part.vertices.forEach(([x,y,z],i)=>{part.points[i]=[x+pad.x,y+pad.y,z+pad.z]});
        draw(part,triangle);
      }
    }
    const d=Math.hypot(u.x-eye[0],u.y-eye[1],u.z-eye[2]);
    if(d>370||visible&&!visible(u.x,u.y+1.6,u.z,7.6))continue;
    const far=d>(reduced.has(u)?53:65);
    if(far)reduced.add(u);else reduced.delete(u);
    const c=Math.cos(u.a),s=Math.sin(u.a),cr=Math.cos(u.roll||0),sr=Math.sin(u.roll||0);
    for(const part of batches(far?models.PipitLo:models.Pipit)){
      const fan=part.variants==='fan',main=part.variants==='rotor';
      const spin=(u.rotor||0)*(fan?-1.97:1),ct=Math.cos(spin),st=Math.sin(spin);
      part.vertices.forEach(([x,y,z],i)=>{
        if(main)[x,z]=[ct*x-st*(z+.27),st*x+ct*(z+.27)-.27];
        if(fan)[z,y]=[ct*(z-6.27)-st*(y-2.62)+6.27,st*(z-6.27)+ct*(y-2.62)+2.62];
        const right=cr*x-sr*y;
        part.points[i]=[u.x+c*right-s*z,u.y+sr*x+cr*y+.09,u.z+s*right+c*z];
      });
      draw(part,triangle);
    }
  }
}

// Display data in the same order as the gauge sockets in Blender. The
// speed, heading and attitude indicators follow this vehicle, including
// during a bank or a slow approach to the mooring.
export function indications(v){
  const speed=Math.abs(v.speed||0),heading=v.a||0,level=v.y||0;
  if(v.style==='boat')return [speed/24,.5+(v.helmTurn||0)*.46,heading/(2*Math.PI)];
  return [speed/42,.5-(v.pitch||0)*2.8,level/47,heading/(2*Math.PI),
    .5+(v.bank||0)*.85,.5+(v.helmTurn||0)*.42,v.occupied?.42+Math.min(.43,speed/86):0,
    .5+(v.climbRate||0)/18];
}
export function visitInstruments(frame,eye,triangle){
  for(const v of frame.cars||[]){
    if(!isWatercraft(v.style)||Math.abs(v.x-eye[0])>2.6||Math.abs(v.z-eye[2])>2.6||
       Math.abs((v.y||0)+1-eye[1])>2.4)continue;
    const boat=v.style==='boat',q=craftPose(v,frame);
    const sockets=(boat?models.Gull18:models.Skipper).meta.gauges,values=indications(v);
    const co=Math.cos(v.a),si=Math.sin(v.a);
    for(let j=0;j<sockets.length;j++){
      const [x,y,z,r]=sockets[j],value=values[j];
      const angle=j===(boat?2:3)?value*2*Math.PI:(Math.max(0,Math.min(1,value))-.5)*4.617;
      for(const part of batches(models.Gauge)){
        const sweep=part.variants==='sweep',c=sweep?Math.cos(angle):1,s=sweep?Math.sin(angle):0;
        part.vertices.forEach(([a,b,d],i)=>{
          const [u,h,w]=craftPoint(q,x+r*(a*c+b*s),y+r*(b*c-a*s),z+d*r);
          part.points[i]=[v.x+co*u-si*w,q.y+h,v.z+si*u+co*w];
        });
        draw(part,triangle);
      }
    }
  }
}
