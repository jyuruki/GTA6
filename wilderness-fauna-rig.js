import {studioMesh} from './studio-mesh.js';
import {wildlifeChannel} from './wildlife-motion.js';

// Decode each Blender mesh once and reuse its bind coordinates and buffers.
// Each rigid group has a single pivot in the same space as its parent.
export function faunaRig(source,resolve=wildlifeChannel){
  const verts=[],tris=[],points=[];
  for(const {bone,vertices,faces} of studioMesh(source)){
    const offset=verts.length;
    for(const p of vertices){
      verts.push({p,b:bone});
      points.push([0,0,0]);
    }
    for(const {ids,slot} of faces){
      const color=source.palette[slot]||slot;
      for(let i=2;i<ids.length;i++)tris.push([offset+ids[0],offset+ids[i-1],offset+ids[i],color]);
    }
  }
  const joints=source.meta.rig.map(([o,parent,channel])=>({o,parent,move:resolve(channel),m:new Float64Array(12)}));
  const feet=[];
  for(const [index,[,,channel]] of source.meta.rig.entries()){
    if(!['paw','waderLeg','rabbitBack','rabbitFront','lizardLeg','turtlePaddle','otterLeg','frogLeg'].includes(channel[0]))continue;
    const ids=[];
    for(let k=0;k<verts.length;k++)if(verts[k].b===index)ids.push(k);
    if(!ids.length)continue;
    const low=Math.min(...ids.map(k=>verts[k].p[1]));
    const tolerance=Math.max(.005,Math.min(.028,(source.meta.rig[index][0][1]-low)*.13));
    feet.push(ids.filter(k=>verts[k].p[1]<=low+tolerance));
  }
  return {verts,tris,points,joints,feet};
}
const product=new Float64Array(12);
function transform(m,x,y,z,a,b,c){
  const cx=Math.cos(a),sx=Math.sin(a),cy=Math.cos(b),sy=Math.sin(b),cz=Math.cos(c),sz=Math.sin(c);
  m[0]=cz*cy;m[1]=cz*sy*sx-sz*cx;m[2]=cz*sy*cx+sz*sx;
  m[4]=sz*cy;m[5]=sz*sy*sx+cz*cx;m[6]=sz*sy*cx-cz*sx;
  m[8]=-sy;m[9]=cy*sx;m[10]=cy*cx;
  m[3]=x-m[0]*x-m[1]*y-m[2]*z;m[7]=y-m[4]*x-m[5]*y-m[6]*z;m[11]=z-m[8]*x-m[9]*y-m[10]*z;
}
function compose(m,p){
  for(let i=0;i<3;i++){const r=i*4;
    for(let j=0;j<3;j++)product[r+j]=p[r]*m[j]+p[r+1]*m[4+j]+p[r+2]*m[8+j];
    product[r+3]=p[r]*m[3]+p[r+1]*m[7]+p[r+2]*m[11]+p[r+3];}m.set(product);
}
const root=new Float64Array(12);
// Joined sections share normals. Detached feathers, markings and the
// edges of a fin use distinct vertices and retain a sharp silhouette.
// Build the normals just once per species, then rotate with the same joints.
function buildNormals(rig){
  const sums=rig.verts.map(()=>[0,0,0]);
  for(const [a,b,c] of rig.tris){
    const A=rig.verts[a].p,B=rig.verts[b].p,C=rig.verts[c].p;
    const x=B[0]-A[0],y=B[1]-A[1],z=B[2]-A[2],u=C[0]-A[0],v=C[1]-A[1],w=C[2]-A[2];
    const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;
    for(const i of [a,b,c]){
      sums[i][0]+=nx;sums[i][1]+=ny;sums[i][2]+=nz;
    }
  }
  for(const v of sums){
    const len=Math.hypot(...v);
    if(len<1e-12){v[1]=1;continue}
    v[0]/=len;v[1]/=len;v[2]/=len;
  }
  return {bind:sums,current:sums.map(()=>[0,0,0]),corners:[]};
}
export function poseFauna(rig,animal,time,emit,smooth=false){
  const t=(animal.poseTime??time)+(animal.phase||0),scale=animal.scale||1;
  const yaw=animal.a||0,cy=Math.cos(yaw),sy=Math.sin(yaw),tilt=animal.pitch||0,bank=animal.roll||0;
  transform(root,0,0,0,tilt,0,bank);
  const normals=smooth?(rig.normals??=buildNormals(rig)):null;
  for(const j of rig.joints){
    const r=j.move(t,animal);transform(j.m,j.o[0],j.o[1],j.o[2],r[0],r[1],r[2]);
    if(j.parent>=0)compose(j.m,rig.joints[j.parent].m);
  }
  function position(i){
    const v=rig.verts[i];let [x,y,z]=v.p;
    if(v.b>=0){const m=rig.joints[v.b].m;const a=m[0]*x+m[1]*y+m[2]*z+m[3],b=m[4]*x+m[5]*y+m[6]*z+m[7];
      z=m[8]*x+m[9]*y+m[10]*z+m[11];x=a;y=b;}
    const xx=root[0]*x+root[1]*y+root[2]*z,yy=root[4]*x+root[5]*y+root[6]*z,zz=root[8]*x+root[9]*y+root[10]*z;
    const p=rig.points[i];p[0]=animal.x+scale*(xx*cy+zz*sy);p[1]=animal.y+scale*yy;p[2]=animal.z+scale*(zz*cy-xx*sy);
  }
  if(emit?.submitRig){
    emit.submitRig(rig,animal,root,normals?.bind);
    // Contact patches still need the world-space positions of the soles.
    for(const sole of rig.feet)for(const i of sole)position(i);
    return rig.tris.length;
  }
  for(let i=0;i<rig.verts.length;i++){
    position(i);
    if(normals){
      const v=rig.verts[i];
      let [u,w,d]=normals.bind[i];
      if(v.b>=0){
        const m=rig.joints[v.b].m;
        const a=m[0]*u+m[1]*w+m[2]*d,b=m[4]*u+m[5]*w+m[6]*d;
        d=m[8]*u+m[9]*w+m[10]*d;u=a;w=b;
      }
      const nx=root[0]*u+root[1]*w+root[2]*d,nz=root[8]*u+root[9]*w+root[10]*d;
      const n=normals.current[i];
      n[0]=nx*cy+nz*sy;n[1]=root[4]*u+root[5]*w+root[6]*d;n[2]=nz*cy-nx*sy;
    }
  }
  if(!emit)return rig.points;
  const mat=animal.surfaceMaterial||0;
  for(const [a,b,c,col] of rig.tris){
    if(normals){
      const {corners,current}=normals;
      corners[0]=current[a];corners[1]=current[b];corners[2]=current[c];
      emit(rig.points[a],rig.points[b],rig.points[c],col,mat,corners);
    }else emit(rig.points[a],rig.points[b],rig.points[c],col,mat);
  }
  return rig.tris.length;
}
