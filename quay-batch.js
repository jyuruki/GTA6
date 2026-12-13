import {visitQuays} from './quay-art.js';

// The gangway and lens are submitted with their current poses too.
// One instance is four floats. Store camera-relative positions exactly
// as in the single-placement path to keep seams still while panning.
export function quayBatch(gl,world,{get,bind,draw}){
  const ext=world.quays&&gl.getExtension('ANGLE_instanced_arrays');
  const stream=ext?gl.createBuffer():null;
  const pool=new Map(),groups=[];
  let data=new Float32Array(0),eye;
  function append(name,level,x,y,z,a){
    const key=name+level;
    let group=pool.get(key);
    if(!group){
      group={name,level,placements:[],offset:0};
      pool.set(key,group);
    }
    const poses=group.placements;
    if(!poses.length)groups.push(group);
    poses.push(x-eye[0],y-eye[1],z-eye[2],a);
  }
  function submit(shader,frame,origin,visible,mode){
    const u=shader.u,slot=shader.a.aPierModel;
    if(!ext||slot===undefined){
      visitQuays(world,frame,origin,visible,(name,level,x,y,z,a)=>{
        gl.uniform4f(u.uModel,x-origin[0],y-origin[1],z-origin[2],a);
        draw(shader,get(name,level));
      },mode);
      return;
    }
    eye=origin;
    visitQuays(world,frame,eye,visible,append,mode);
    if(!groups.length)return;
    let used=0,largest=0;
    for(const g of groups){
      g.offset=used;used+=g.placements.length;
      largest=Math.max(largest,g.placements.length);
    }
    const batch=largest>4;
    if(batch){
      gl.bindBuffer(gl.ARRAY_BUFFER,stream);
      if(data.length<used){
        data=new Float32Array(2**Math.ceil(Math.log2(Math.max(64,used))));
        gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
      }
      for(const g of groups)data.set(g.placements,g.offset);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,data.subarray(0,used));
      gl.uniform4f(u.uModel,0,0,0,0);
      gl.enableVertexAttribArray(slot);
      ext.vertexAttribDivisorANGLE(slot,1);
    }
    for(const group of groups){
      const {placements:p,name,level,offset}=group,mesh=get(name,level);
      if(batch){
        gl.bindBuffer(gl.ARRAY_BUFFER,stream);
        gl.vertexAttribPointer(slot,4,gl.FLOAT,false,16,offset*4);
        bind(shader,mesh);
        if(mesh.elements){
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.elements);
          ext.drawElementsInstancedANGLE(gl.TRIANGLES,mesh.count,gl.UNSIGNED_SHORT,0,p.length/4);
        }else ext.drawArraysInstancedANGLE(gl.TRIANGLES,0,mesh.count,p.length/4);
      }else{
        gl.uniform4f(u.uModel,p[0],p[1],p[2],p[3]);
        draw(shader,mesh);
      }
      p.length=0;
    }
    if(batch){
      ext.vertexAttribDivisorANGLE(slot,0);
      gl.disableVertexAttribArray(slot);
      gl.vertexAttrib4f(slot,0,0,0,0);
    }
    groups.length=0;
  }
  return {submit,dispose(){if(stream)gl.deleteBuffer(stream)}};
}
