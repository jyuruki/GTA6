// Bones use model-space pivots with optional parents. Both renderers receive
// exactly the same posed triangles, including folded wings and grazing necks.
const tau=Math.PI*2;
export function faunaRig(detail){
  const verts=[],joints=[],tris=[],points=[];
  function vertex(p,b){const i=verts.length;verts.push({p:[p[0],p[1],p[2]],b});points.push([0,0,0]);return i;}
  function face(ids,c){for(let j=1;j+1<ids.length;j++)tris.push([ids[0],ids[j],ids[j+1],c]);}
  function poly(pts,c,b=-1){face(pts.map(p=>vertex(p,b)),c);}
  function loft(rows,col,b=-1,caps=true){
    const rings=rows.map(row=>row.map(p=>vertex(p,b))),n=rings[0].length;
    if(caps)face(rings[0],typeof col==='string'?col:col[0]);
    for(let j=0;j+1<rings.length;j++)for(let i=0;i<n;i++){
      const q=(i+1)%n,shade=typeof col==='string'?col:col[i%col.length];
      face([rings[j][i],rings[j+1][i],rings[j+1][q],rings[j][q]],shade);}
    if(caps)face(rings.at(-1).slice().reverse(),typeof col==='string'?col:col[0]);
  }
  function ell(x,y,z,rx,ry,rz,c,b=-1,n=7){
    if(!detail){
      const row=[[x+rx,y,z],[x,y+ry,z],[x-rx,y,z],[x,y-ry,z]].map(p=>vertex(p,b));
      const tail=vertex([x,y,z-rz],b),nose=vertex([x,y,z+rz],b);
      for(let j=0;j<4;j++){const next=row[(j+1)%4];face([row[j],next,nose],c);face([next,row[j],tail],c);}
      return;
    }
    const ys=n<=6?[[-.98,.19],[-.42,.91],[.41,.91],[.98,.17]]:[[-.98,.21],[-.57,.83],[.13,1],[.68,.72],[.98,.18]];
    loft(ys.map(([v,r])=>Array.from({length:n},(_,i)=>{const a=(i+.16)*tau/n;
      return [x+rx*Math.cos(a)*r,y+ry*Math.sin(a)*r,z+v*rz];})),c,b,detail);
  }
  function limb(a,b,r,s,c,bone=-1,n=5){
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],len=Math.hypot(dx,dy,dz)||1;
    const ux=dx/len,uy=dy/len,uz=dz/len,flat=Math.hypot(ux,uz);
    const nx=flat?uz/flat:1,nz=flat?-ux/flat:0,mx=uy*nz,my=uz*nx-ux*nz,mz=-uy*nx;
    n=detail?n:3;
    loft([[a,r],[b,s]].map(([p,r])=>Array.from({length:n},(_,j)=>{const cs=r*Math.cos(j*tau/n),sn=r*Math.sin(j*tau/n);
      return [p[0]+cs*nx+sn*mx,p[1]+sn*my,p[2]+cs*nz+sn*mz];})),c,bone,false);
  }
  const joint=(o,move,parent=-1)=>{joints.push({o,move,parent,m:new Float64Array(12)});return joints.length-1;};
  return {detail,verts,tris,joints,points,ell,loft,poly,limb,joint};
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
  for(let i=0;i<rig.verts.length;i++){
    const v=rig.verts[i];let [x,y,z]=v.p;
    if(v.b>=0){const m=rig.joints[v.b].m;const a=m[0]*x+m[1]*y+m[2]*z+m[3],b=m[4]*x+m[5]*y+m[6]*z+m[7];
      z=m[8]*x+m[9]*y+m[10]*z+m[11];x=a;y=b;}
    const xx=root[0]*x+root[1]*y+root[2]*z,yy=root[4]*x+root[5]*y+root[6]*z,zz=root[8]*x+root[9]*y+root[10]*z;
    const p=rig.points[i];p[0]=animal.x+scale*(xx*cy+zz*sy);p[1]=animal.y+scale*yy;p[2]=animal.z+scale*(zz*cy-xx*sy);
    if(normals){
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
  for(const [a,b,c,col] of rig.tris){
    if(normals){
      const {corners,current}=normals;
      corners[0]=current[a];corners[1]=current[b];corners[2]=current[c];
      emit(rig.points[a],rig.points[b],rig.points[c],col,0,corners);
    }else emit(rig.points[a],rig.points[b],rig.points[c],col);
  }
  return rig.tris.length;
}
export function eyes(m,x,y,z,sz,b=-1){
  if(!m.detail)return;
  for(const s of [-1,1])m.poly([[s*x,y+sz,z],[s*(x+.018),y,z+sz*1.28],[s*x,y-sz,z],[s*(x+.01),y,z-sz]],'#221e1b',b);
}
export const stride=a=>a.gaitWeight??(a.behavior==='flee'?1.65:a.behavior==='walk'||a.behavior==='swim'?1:a.behavior==='forage'?.22:.045);
export const stepTime=(t,a)=>a.gaitPhase===undefined?t:a.gaitPhase+(a.phase||0);
export const forage=a=>a.forageWeight??(a.behavior==='forage'?1:0);
