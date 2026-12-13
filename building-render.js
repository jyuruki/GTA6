import {bindDistrict,lampProgram} from './lamp-grid.js';
import {buildingLevel,buildingMesh} from './building-models.js';
import {exteriorVertex,facadeUniforms,facadeLight} from './facade-light.js';

// An indexed template is shared by an entire district. Instance transforms
// are the only building data uploaded during a normal frame.
export function buildingBuffers(faces){
  let v=0,n=0;
  for(const f of faces){v+=f.v.length;n+=(f.v.length-2)*3;}
  if(v>65535)throw Error('Facade index limit');
  const data=new ArrayBuffer(v*32),coords=new Float32Array(data),signed=new Int8Array(data);
  const bytes=new Uint8Array(data),indices=new Uint16Array(n);
  let k=0,j=0;
  for(const f of faces){
    const base=k;
    for(let i=0;i<f.v.length;i++){
      coords.set(f.v[i],k*8);
      for(let a=0;a<3;a++){
        signed[k*32+16+a]=Math.round(f.normal[a]*127);
        bytes[k*32+20+a]=Math.round(f.color[a]*255);
      }
      signed[k*32+19]=f.type;
      bytes[k*32+23]=f.ink;
      if(f.uv)coords.set(f.uv[i],k*8+6);
      if(i>=2){indices[j++]=base;indices[j++]=k-1;indices[j++]=k;}
      k++;
    }
  }
  return {data,indices};
}

// Without ANGLE, pack a small set of repeated templates once. Four
// vec4s per site fit in half of WebGL 1's minimum vertex uniform budget.
// The two low bits of the tint selector stay available for the paint.
export function facadeArray(mesh,requested){
  const vertexCount=mesh.data.byteLength/32;
  const capacity=Math.min(16,Math.floor(65535/vertexCount),2**Math.ceil(Math.log2(requested)));
  const n=mesh.indices.length;
  if(!capacity||!n)throw Error('Invalid building template');
  if(capacity===1)return {...mesh,capacity};
  const first=new Uint8Array(mesh.data),bytes=new Uint8Array(first.length*capacity);
  const indices=new Uint16Array(n*capacity);
  for(let j=0;j<capacity;j++){
    const start=first.length*j;
    bytes.set(first,start);
    for(let i=0;i<vertexCount;i++)bytes[start+i*32+23]+=4*j;
    for(let i=0;i<n;i++)indices[j*n+i]=mesh.indices[i]+vertexCount*j;
  }
  return {data:bytes.buffer,indices,capacity};
}

const layout=['aRoot','aShape','aPaint','aBand'];
export function createBuildings(gl,permanent,{createProgram,bindProgram,volumeVisible,lightCode,shadowCode,depthFrag}){
  const ext=gl.getExtension('ANGLE_instanced_arrays');
  const vertex=ext?exteriorVertex:'#define FACADE_ARRAY\n'+exteriorVertex;
  const shader=createProgram(gl,vertex,lampProgram(gl,facadeUniforms+lightCode+shadowCode+facadeLight));
  const shadow=createProgram(gl,vertex,depthFrag);
  const batches=new Map(),instances=ext?gl.createBuffer():null;
  // From the pavement the upper track surface is never visible. Remove
  // those instances before traversing the permanent list in either pass.
  const street=permanent.filter(s=>s.fitting!=='ties');
  let deck=Infinity;
  for(const s of permanent)if(s.fitting==='ties')deck=Math.min(deck,s.root[1]);
  let stream=new Float32Array(0);
  function upload(target,data){
    const b=gl.createBuffer();
    gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW);
    return b;
  }
  function group(site,lod,tier){
    const mesh=buildingMesh(site,lod,tier);
    let batch=batches.get(mesh);
    if(!batch){
      const src=buildingBuffers(mesh);
      batch={v:upload(gl.ARRAY_BUFFER,src.data),i:upload(gl.ELEMENT_ARRAY_BUFFER,src.indices),
        n:src.indices.length,src:ext?null:src,capacity:1,sites:[],tier};
      batches.set(mesh,batch);
    }
    return batch;
  }
  function collect(terrain,planes,eye,hidden,room,zoom){
    let count=0;
    for(const b of batches.values())b.sites.length=0;
    function visit(sites){
      for(const s of sites){
        if(room&&s.shop!==room)continue;
        const root=s.root,x=root[0],z=root[2],r=s.r;
        if(s.fitting==='ties'&&(eye[1]<root[1]||Math.abs(x-eye[0])>94||Math.abs(z-eye[2])>94))continue;
        if(!volumeVisible(planes,x,s.mid,z,s.radius))continue;
        if(hidden&&hidden(x-r,z-r,x+r,z+r,s.top,s.bottom))continue;
        // Use projected size within the telescope frustum. Keep distant
        // interiors culled and preserve the street camera's LOD history.
        let level=buildingLevel(s,...eye);
        if(zoom>1&&level===2&&!s.fitting){
          const d2=(x-eye[0])**2+(z-eye[2])**2;
          if(d2<(s.r+Math.min(1140,zoom*135))**2)level=1;
        }
        if(level===3)continue;
        group(s,level,false).sites.push(s);
        count++;
        if(s.n&&level<2){group(s,level,true).sites.push(s);count+=s.n;}
      }
    }
    if(!room)visit(eye[1]<deck?street:permanent);
    terrain?.forEach(({buildings})=>visit(buildings));
    if(!count)return 0;
    if(count*16>stream.length){
      stream=new Float32Array(16*2**Math.ceil(Math.log2(Math.max(64,count))));
      if(ext){
        gl.bindBuffer(gl.ARRAY_BUFFER,instances);
        gl.bufferData(gl.ARRAY_BUFFER,stream.byteLength,gl.DYNAMIC_DRAW);
      }
    }
    let k=0;
    for(const b of batches.values()){
      b.first=k;
      for(const s of b.sites){
        for(let j=0;j<(b.tier?s.n:1);j++){
          stream.set(s.root,k);
          if(b.tier){
            stream[k+1]+=j*s.storey;
            stream[k+3]=s.storey-3.2;
          }
          k+=16;
        }
      }
      b.count=(k-b.first)/16;
    }
    if(ext){
      gl.bindBuffer(gl.ARRAY_BUFFER,instances);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,stream.subarray(0,k));
    }
    return count;
  }
  function draw(terrain,planes,eye,frame,pass,hidden){
    if(!collect(terrain,planes,eye,hidden,pass.room,pass.depth?1:frame.cam?.spyglass))return;
    const program=pass.depth?shadow:shader,{a,u}=program;
    bindProgram(program);
    gl.uniformMatrix4fv(u.uView,false,pass.view);
    if(pass.depth)gl.uniform3f(u.uOrigin,0,0,0);
    else{
      gl.uniform3fv(u.uOrigin,eye);gl.uniform3fv(u.uEye,eye);
      gl.uniform4f(u.uVelocity,...pass.motion,pass.pixelAngle);gl.uniform3fv(u.uSweep,pass.sweep);
      gl.uniformMatrix4fv(u.uSunMat,false,pass.sunMatrix);
      gl.uniform1i(u.uDepth,0);gl.uniform1i(u.uSurface,1);
      gl.uniform3fv(u.uSun,pass.sun);gl.uniform4fv(u.uWeather,pass.weather);
      gl.uniform1f(u.uLight,pass.light);gl.uniform1f(u.uDusk,pass.dusk);
      gl.uniform1f(u.uFogDensity,pass.fog);
      gl.uniform1f(u.uShadows,pass.shadows?1:0);gl.uniform1f(u.uShadowSize,pass.shadowSize);gl.uniform4fv(u.uMoving,pass.moving);
      bindDistrict(gl,u,pass);
      gl.uniform4fv(u.uHead,pass.head);gl.uniform1f(u.uHeadY,pass.headY);
      const clip=frame.cam.streetClip;
      if(clip){
        const x=Math.sin(clip.a),y=-Math.cos(clip.a);
        gl.uniform3f(u.uExteriorPlane,x,y,-x*clip.x-y*clip.z+.09);
      }else gl.uniform3f(u.uExteriorPlane,0,0,-1);
    }
    if(ext)for(const key of layout)if(a[key]!==undefined)ext.vertexAttribDivisorANGLE(a[key],1);
    for(const b of batches.values())if(b.count){
      gl.bindBuffer(gl.ARRAY_BUFFER,b.v);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b.i);
      if(!ext&&b.count>b.capacity&&b.capacity<16){
        const expanded=facadeArray(b.src,b.count);
        if(expanded.capacity>b.capacity){
          gl.bufferData(gl.ARRAY_BUFFER,expanded.data,gl.STATIC_DRAW);
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,expanded.indices,gl.STATIC_DRAW);
          b.capacity=expanded.capacity;
        }
      }
      gl.vertexAttribPointer(a.aPoint,4,gl.FLOAT,false,32,0);
      if(a.aColor!==undefined)gl.vertexAttribPointer(a.aColor,4,gl.UNSIGNED_BYTE,false,32,20);
      // Some WebGL drivers retain these attributes in the depth program.
      // Bind every live input to this mesh, even in the shadow pass. Leaving
      // a pointer on a smaller, previous road tile can reject the whole draw.
      if(a.aFace!==undefined)gl.vertexAttribPointer(a.aFace,4,gl.BYTE,false,32,16);
      if(a.aUv!==undefined)gl.vertexAttribPointer(a.aUv,2,gl.FLOAT,false,32,24);
      if(ext){
        gl.bindBuffer(gl.ARRAY_BUFFER,instances);
        for(let i=0;i<layout.length;i++){
          const loc=a[layout[i]];
          if(loc!==undefined)gl.vertexAttribPointer(loc,4,gl.FLOAT,false,64,b.first*4+i*16);
        }
        ext.drawElementsInstancedANGLE(gl.TRIANGLES,b.n,gl.UNSIGNED_SHORT,0,b.count);
      }else{
        for(let i=0;i<b.count;i+=b.capacity){
          const count=Math.min(b.capacity,b.count-i),k=b.first+i*16;
          gl.uniform4fv(u['uSites[0]'],stream.subarray(k,k+count*16));
          gl.drawElements(gl.TRIANGLES,b.n*count,gl.UNSIGNED_SHORT,0);
        }
      }
    }
    if(ext)for(const key of layout)if(a[key]!==undefined)ext.vertexAttribDivisorANGLE(a[key],0);
    return true;
  }
  return {draw,dispose(){
    for(const b of batches.values()){gl.deleteBuffer(b.v);gl.deleteBuffer(b.i);}
    if(ext)gl.deleteBuffer(instances);
    gl.deleteProgram(shader.p);gl.deleteProgram(shadow.p);
  }};
}
