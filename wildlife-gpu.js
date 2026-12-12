// The street shader already has 16 mat4 uniforms for articulated figures.
// Partition larger skeletons at rigid part boundaries so the same vertex
// buffers work on WebGL 1 and the lightweight depth pass.
const capacity=16;
function faceNormal(a,b,c){
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];
  const u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2];
  const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u,len=Math.hypot(nx,ny,nz)||1;
  return [nx/len,ny/len,nz/len];
}
export function wildlifeParts(rig,smooth,rgb){
  const result=[];
  let bones=[],vertices=[];
  function finish(){
    if(vertices.length)result.push({bones,vertices:new Float32Array(vertices)});
    vertices=[];bones=[];
  }
  for(const [a,b,c,color] of rig.tris){
    const va=rig.verts[a],vb=rig.verts[b],vc=rig.verts[c];
    if(va.b!==vb.b||va.b!==vc.b)throw Error('An animal face spans rigid groups');
    let index=bones.indexOf(va.b);
    if(index<0){
      if(bones.length===capacity)finish();
      index=bones.length;bones.push(va.b);
    }
    const tint=rgb(color),flat=smooth?null:faceNormal(va.p,vb.p,vc.p);
    for(const i of [a,b,c]){
      const p=rig.verts[i].p,n=smooth?smooth[i]:flat;
      vertices.push(p[0],p[1],p[2],n[0],n[1],n[2],tint[0],tint[1],tint[2],-index-1);
    }
  }
  finish();
  return result;
}

// Convert the composed 3x4 row-major skeleton to GLSL columns. Include the
// animal's size and lean, leaving camera translation in uModel.
export function jointPalette(target,bones,joints,root,scale){
  for(let j=0;j<bones.length;j++){
    const id=bones[j],m=id<0?null:joints[id].m,base=16*j;
    for(let row=0;row<3;row++){
      const k=row*4,x=root[k]*scale,y=root[k+1]*scale,z=root[k+2]*scale;
      target[base+row]=m?x*m[0]+y*m[4]+z*m[8]:x;
      target[base+4+row]=m?x*m[1]+y*m[5]+z*m[9]:y;
      target[base+8+row]=m?x*m[2]+y*m[6]+z*m[10]:z;
      target[base+12+row]=m?x*m[3]+y*m[7]+z*m[11]:0;
    }
    target[base+3]=target[base+7]=target[base+11]=0;
    target[base+15]=1;
  }
  return target;
}

export function createWildlifeBatch(gl,{storeMesh,drawMesh,releaseModel,rgb}){
  const pages=new Map(),queue=[];
  let count=0,frame=0;
  function begin(){
    count=0;frame++;
    if(frame%120!==0)return;
    for(const [rig,entry] of pages){
      if(frame-entry.last<=300)continue;
      for(const page of entry.parts)releaseModel(page);
      pages.delete(rig);
    }
  }
  function submit(rig,animal,root,normals){
    let entry=pages.get(rig);
    if(!entry){
      const parts=wildlifeParts(rig,normals,rgb).map(({bones,vertices})=>{
        const mesh={bones,buffer:gl.createBuffer(),packed:true,count:vertices.length/10};
        storeMesh(mesh,vertices,true);
        return mesh;
      });
      entry={parts,last:frame};
      pages.set(rig,entry);
    }
    entry.last=frame;
    for(const part of entry.parts){
      // Snapshot each palette before another member of the herd reuses the rig.
      const q=queue[count++]??={};
      q.part=part;
      q.x=animal.x;q.y=animal.y;q.z=animal.z;q.a=-(animal.a||0);
      q.material=animal.surfaceMaterial||-.125;
      const n=part.bones.length*16;
      if(!q.slab)q.slab=new Float32Array(capacity*16);
      if(q.palette?.length!==n)q.palette=q.slab.subarray(0,n);
      jointPalette(q.palette,part.bones,rig.joints,root,animal.scale||1);
    }
  }
  function draw(program,eye=[0,0,0]){
    if(!count)return;
    const u=program.u;
    let last=0;
    for(let i=0;i<count;i++){
      const q=queue[i];
      if(q.material!==last&&u.uAnimal){
        gl.uniform1f(u.uAnimal,q.material);
        last=q.material;
      }
      gl.uniformMatrix4fv(u['uJoint[0]'],false,q.palette);
      gl.uniform4f(u.uModel,q.x-eye[0],q.y-eye[1],q.z-eye[2],q.a);
      drawMesh(program,q.part);
    }
    if(u.uAnimal)gl.uniform1f(u.uAnimal,0);
  }
  function dispose(){
    for(const entry of pages.values())for(const part of entry.parts)releaseModel(part);
    pages.clear();queue.length=count=0;
  }
  return {begin,submit,draw,dispose};
}
