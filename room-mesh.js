import {boundsOf,fittingCover,localFrustum,inFrustum,worldBounds} from './room-visibility.js';
import {fittingBounds,fittingBuffers,projectFittings} from './room-fittings.js';
import {indexMesh} from './mesh-buffer.js';
import {bakeRoomLighting,windowMap,windowBrush} from './room-lighting.js';
const colors=new Map();
export function roomColor(css){
  if(colors.has(css))return colors.get(css);
  let value;
  if(css.startsWith('#')){
    const n=parseInt(css.slice(1),16);value=[n>>16,n>>8&255,n&255,1];
  }else value=css.match(/[\d.]+/g).map(Number);
  const [r,g,b,a=1]=value;
  const result={rgba:[r/255,g/255,b/255,a],packed:(0xff000000|b<<16|g<<8|r)>>>0};
  colors.set(css,result);return result;
}
const vert=`
attribute vec3 aPosition; attribute vec4 aColor; attribute vec2 aUV;
uniform mat4 uView; uniform vec3 uOrigin; uniform vec2 uAxis; uniform vec4 uRigid;
varying lowp vec4 vColor; varying mediump vec2 vUV; varying mediump vec3 vRoom;
void main(){
 vec3 p=aPosition;
 p.xz=vec2(p.x*uRigid.x-p.z*uRigid.y,p.x*uRigid.y+p.z*uRigid.x)+uRigid.zw;
 vRoom=p;
 p.xz=vec2(p.x*uAxis.x-p.z*uAxis.y,p.x*uAxis.y+p.z*uAxis.x);
 gl_Position=uView*vec4(p+uOrigin,1.0);vColor=aColor;vUV=aUV;
}`;
const frag=`
precision mediump float;
uniform sampler2D uArt,uLighting,uWindow; uniform vec4 uSun; uniform int uTextured;uniform vec4 uMap;
varying lowp vec4 vColor; varying mediump vec2 vUV; varying mediump vec3 vRoom;
void main(){
 vec4 color=vColor;
 if(uTextured>0)color*=texture2D(uArt,vUV);
 if(uTextured!=1&&uMap.z>0.){
   vec2 uv=(vRoom.xz-uMap.xy)*uMap.zw;
   vec4 light=texture2D(uLighting,uv);
   float bounce=1.-smoothstep(.1,2.8,abs(vRoom.y-1.9));
   vec3 sun=vec3(0.);
   float lamp=.105+.17*bounce;
   if(uSun.x>=0.){
     vec4 samples=texture2D(uWindow,uv);
     float contact=.42*samples.r*(1.-smoothstep(.037,.846,abs(vRoom.y)));
     float day=uSun.x;
     lamp=.121+.023*(1.-day)+.144*bounce;
     color.rgb*=.57+.356*day-contact+vec3(0.,.39,1.)*.071*(1.-day);
     sun=vec3(1.,.745,.433)*.254*dot(samples.gba,uSun.yzw)*(1.-smoothstep(.09,.328,abs(vRoom.y)));
   }else{
     float floorWeight=1.-smoothstep(.04,.86,abs(vRoom.y));
     color.rgb*=.94-.35*light.a*floorWeight;
   }
   // Keep diffuse highlights below clipping. On ivory, a centre strip
   // and a pair of wall washers can all illuminate the same point.
   vec3 headroom=clamp((1.-color.rgb)*1.65,0.,1.);
   color.rgb+=(light.rgb*lamp*(.55+color.rgb)+sun)*headroom;
 }
 gl_FragColor=color;
}
`;
// Immutable props need no per-frame vertex comparisons.
// The layout is 3 floats, 4 colour bytes and two normalized 16-bit UVs. Sharing
// the street mesh indexer keeps both colour seams and triangle order.
export function packDisplay(data){
  const buffer=new ArrayBuffer(data.length/9*20);
  const xyz=new Float32Array(buffer),colors=new Uint8ClampedArray(buffer),uv=new Uint16Array(buffer);
  for(let i=0,j=0;i<data.length;i+=9,j+=5){
    xyz[j]=data[i];xyz[j+1]=data[i+1];xyz[j+2]=data[i+2];
    for(let k=0;k<4;k++)colors[j*4+12+k]=data[i+3+k]*255;
    uv[j*2+8]=Math.round(data[i+7]*65535);uv[j*2+9]=Math.round(data[i+8]*65535);
  }
  return indexMesh(buffer);
}
// WebGL 1 needs power-of-two dimensions for filtering through mip levels.
// Resize the upload copy, keeping the original canvas available to its painter.
let scaleCanvas;
function uploadArt(g){
  if(!g.staging)return g.tex;
  const canvas=scaleCanvas??=document.createElement('canvas');
  if(canvas.width!==g.staging.width)canvas.width=g.staging.width;
  if(canvas.height!==g.staging.height)canvas.height=g.staging.height;
  const ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(g.tex,0,0,canvas.width,canvas.height);
  return canvas;
}
export function createRoomMeshes(gl,createProgram,bindProgram){
  const program=createProgram(gl,vert,frag),resident=new Map(),white=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,white);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
  const multi=gl.getExtension('WEBGL_multi_draw');
  const joinGap=multi?.multiDrawElementsWEBGL?0:1650;
  const anisotropy=gl.getExtension('EXT_texture_filter_anisotropic');
  const filtering=anisotropy?Math.min(4,gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)):1;
  const maxArt=Math.min(2048,gl.getParameter(gl.MAX_TEXTURE_SIZE));
  function build(room){
    const groups=new Map(),glass={},display={},fixedShell={};
    const {scene}=room;
    for(const face of [...scene.walls,...scene.faces]){
      const rgba=roomColor(face.col).rgba;
      const fixed=!!face.display||scene.fixedGeometry&&!face.tex||
        scene.batchStatic&&!face.moving&&!face.changingColor;
      const station=face.display;
      // Batch nearby fixtures into cells. Keep a moving belt or luggage out
      // of the immutable buffer, even if its colour matches the stationary rim.
      const batch=station&&scene.batchStatic&&!scene.splitFittings?
        Math.floor(station.x/9)+','+Math.floor(station.z/9):display;
      const key=face.tex||(rgba[3]<1?glass:station?batch:fixed?fixedShell:null);
      if(!groups.has(key))groups.set(key,{fixed:true,tex:face.tex,transparent:rgba[3]<1,data:[],vertices:[],colors:[],
        floor:face.tex&&Math.abs(face.ctr[1])<.04&&face.n[1]>.98});
      const g=groups.get(key);
      if(station&&scene.splitFittings){
        const parts=g.parts??=[];
        if(parts.at(-1)?.station!==station)parts.push({station,start:g.vertices.length});
      }
      if(!fixed||face.uv?.some(p=>p.some(v=>v<0||v>1)))g.fixed=false;
      if(face.changingColor)g.colors.push({face,first:g.vertices.length,count:(face.pts.length-2)*3});
      for(let j=1;j<face.pts.length-1;j++)for(const i of [0,j,j+1]){
        g.vertices.push(face.pts[i]);g.data.push(...face.pts[i],...rgba,...(face.uv?.[i]||[0,0]));
      }
    }
    for(const g of groups.values()){
      g.count=g.vertices.length;
      g.version=g.tex?.artVersion;g.buffer=gl.createBuffer();
      if(g.fixed){
        g.bounds=boundsOf(g.vertices);
        g.world=worldBounds(room,g.bounds);
        const {vertices,indices}=packDisplay(g.data);
        if(g.parts){
          // Imported products share the same static buffer. Keep their small
          // bounds so one visible orange needn't draw a whole aisle.
          if(!indices||g.parts.length<2)g.parts=null;
          else{
            g.runs=[];
            for(let i=0;i<g.parts.length;i++){
              const p=g.parts[i];
              p.end=g.parts[i+1]?.start??g.count;
              p.bounds=boundsOf(g.vertices.slice(p.start,p.end));
              p.station=null;
            }
          }
        }
        gl.bindBuffer(gl.ARRAY_BUFFER,g.buffer);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
        if(indices){
          g.index=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,g.index);
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
        }
        g.data=g.vertices=null;
      }else{
        g.parts=null;
        g.data=new Float32Array(g.data);
        gl.bindBuffer(gl.ARRAY_BUFFER,g.buffer);gl.bufferData(gl.ARRAY_BUFFER,g.data,gl.DYNAMIC_DRAW);
      }
      if(!g.tex)continue;
      g.texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,g.texture);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      const {width,height}=g.tex;
      const fit=n=>Math.min(maxArt,2**Math.round(Math.log2(n)));
      if(width>0&&height>0&&(width!==fit(width)||height!==fit(height))){
        g.staging={width:fit(width),height:fit(height)};
      }
      const tex=uploadArt(g);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,tex);
      g.mips=tex.width>0&&tex.height>0;
      if(g.mips){
        if(anisotropy)gl.texParameterf(gl.TEXTURE_2D,anisotropy.TEXTURE_MAX_ANISOTROPY_EXT,filtering);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      }
    }
    for(const {vertices,indices,count,bounds,motion,parts} of fittingBuffers(scene.fittings||[],scene.splitFittings)){
      const buffer=gl.createBuffer(),index=gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
      groups.set(buffer,{buffer,index,count,bounds,motion,parts,runs:parts&&[],fixed:true,world:worldBounds(room,bounds)});
    }
    const map=bakeRoomLighting(room.scene);
    function upload(map){
      if(!map)return null;
      const texture=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,map.size,map.size,0,gl.RGBA,gl.UNSIGNED_BYTE,map.pixels);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      return texture;
    }
    return {groups:[...groups.values()],stamp:room.lastAnimation,lighting:upload(map),
      window:upload(windowMap(room.scene.daylight)),uv:map?.uv||[0,0,0,0]};
  }
  function drop(mesh){if(mesh.window)gl.deleteTexture(mesh.window);if(mesh.lighting)gl.deleteTexture(mesh.lighting);for(const g of mesh.groups){gl.deleteBuffer(g.buffer);if(g.index)gl.deleteBuffer(g.index);if(g.texture)gl.deleteTexture(g.texture)}}
  function draw(rooms,view,eye=[0,0,0],roomCover,sun=[1,0,1,0]){
    for(const [room,mesh] of resident)if(!rooms.includes(room)){drop(mesh);resident.delete(room)}
    if(!rooms.length)return;
    const {a,u}=program;bindProgram(program);gl.uniformMatrix4fv(u.uView,false,view);
    gl.activeTexture(gl.TEXTURE0);gl.uniform1i(u.uArt,0);gl.uniform1i(u.uLighting,1);gl.uniform1i(u.uWindow,2);
    for(const room of rooms){
      if(!resident.has(room))resident.set(room,build(room));
      const mesh=resident.get(room);
      const planes=localFrustum(view,room,eye);
      const cover=room.scene.screens&&fittingCover(room,...eye,.24*Math.hypot(1,
        1/Math.hypot(view[0],view[4],view[8]),1/Math.hypot(view[1],view[5],view[9])));
      for(const g of mesh.groups){
        if(g.motion){
          g.bounds=fittingBounds(g.motion);g.world=worldBounds(room,g.bounds);
        }
        g.visible=!g.bounds||inFrustum(g.bounds,planes)&&!(roomCover&&roomCover(...g.world));
        if(g.visible&&g.parts){
          // Reject whole pieces, keeping adjacent indices in one draw. Nothing
          // moves in the static buffer and the surviving draw order is unchanged.
          const runs=g.runs;
          runs.length=0;
          for(const p of g.parts)if(inFrustum(p.bounds,planes)&&!cover?.(p.bounds)){
            // A short hidden strip costs less than a separate draw call.
            if(runs.length&&p.start-runs[runs.length-1]<=joinGap)runs[runs.length-1]=p.end;
            else runs.push(p.start,p.end);
          }
          g.visible=runs.length>0;
        }
      }
      if(mesh.stamp===room.lastAnimation)continue;
      mesh.stamp=room.lastAnimation;
      for(const g of mesh.groups){
        if(g.texture&&g.tex.artVersion!==g.version){
          g.version=g.tex.artVersion;gl.bindTexture(gl.TEXTURE_2D,g.texture);
          gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,uploadArt(g));
          if(g.mips)gl.generateMipmap(gl.TEXTURE_2D);
        }
        if(g.fixed||room.scene.fixedGeometry)continue;
        let dirty=false;
        for(const run of g.colors)if(run.css!==run.face.col){
          run.css=run.face.col;const rgba=roomColor(run.css).rgba;
          for(let i=run.first;i<run.first+run.count;i++)g.data.set(rgba,i*9+3);
          dirty=true;
        }
        for(let i=0,j=0;i<g.vertices.length;i++,j+=9){
          const p=g.vertices[i];
          for(let k=0;k<3;k++){const n=Math.fround(p[k]);if(g.data[j+k]!==n){dirty=true;g.data[j+k]=n}}
        }
        if(dirty){gl.bindBuffer(gl.ARRAY_BUFFER,g.buffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,g.data)}
      }
    }
    gl.uniform4f(u.uRigid,1,0,0,0);
    let rotated=false;
    for(const transparent of [false,true]){
      if(transparent){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false)}
      for(const room of rooms){
        gl.uniform3f(u.uOrigin,room.x-eye[0],room.y-eye[1],room.z-eye[2]);gl.uniform2f(u.uAxis,room.c,room.s);
        const mesh=resident.get(room);
        gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,mesh.window||white);
        if(mesh.window)gl.uniform4fv(u.uSun,sun);else gl.uniform4f(u.uSun,-1,0,0,0);
        gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,mesh.lighting||white);
        gl.uniform4fv(u.uMap,mesh.uv);gl.activeTexture(gl.TEXTURE0);
        for(const g of mesh.groups){
          if(!g.visible||g.motion?.hidden||!!g.transparent!==transparent)continue;
          if(rotated||g.motion){
            const m=g.motion;
            if(m)gl.uniform4f(u.uRigid,m.c,m.s,m.x,m.z);
            else gl.uniform4f(u.uRigid,1,0,0,0);
            rotated=!!m;
          }
          gl.bindTexture(gl.TEXTURE_2D,g.texture||white);
          gl.uniform1i(u.uTextured,g.texture?g.floor?2:1:0);
          gl.bindBuffer(gl.ARRAY_BUFFER,g.buffer);
          if(g.fixed){
            gl.vertexAttribPointer(a.aPosition,3,gl.FLOAT,false,20,0);
            gl.vertexAttribPointer(a.aColor,4,gl.UNSIGNED_BYTE,true,20,12);
            gl.vertexAttribPointer(a.aUV,2,gl.UNSIGNED_SHORT,true,20,16);
            if(g.index){
              gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,g.index);
              if(g.runs){
                const r=g.runs;
                if(r.length>2&&multi?.multiDrawElementsWEBGL){
                  // Reuse client lists. Offsets are bytes, unlike the
                  // start and end indices shared with the fallback path.
                  const counts=g.counts??=new Int32Array(g.parts.length);
                  const offsets=g.offsets??=new Int32Array(g.parts.length);
                  for(let j=0;j<r.length;j+=2){
                    counts[j/2]=r[j+1]-r[j];offsets[j/2]=r[j]*2;
                  }
                  multi.multiDrawElementsWEBGL(gl.TRIANGLES,counts,0,gl.UNSIGNED_SHORT,offsets,0,r.length/2);
                }else for(let i=0;i<r.length;i+=2)
                  gl.drawElements(gl.TRIANGLES,r[i+1]-r[i],gl.UNSIGNED_SHORT,r[i]*2);
              }else gl.drawElements(gl.TRIANGLES,g.count,gl.UNSIGNED_SHORT,0);
            }else gl.drawArrays(gl.TRIANGLES,0,g.count);
            continue;
          }
          gl.vertexAttribPointer(a.aPosition,3,gl.FLOAT,false,36,0);gl.vertexAttribPointer(a.aColor,4,gl.FLOAT,false,36,12);gl.vertexAttribPointer(a.aUV,2,gl.FLOAT,false,36,28);
          gl.drawArrays(gl.TRIANGLES,0,g.vertices.length);
        }
      }
    }
    gl.depthMask(true);gl.disable(gl.BLEND);
  }
  return {draw,dispose(){for(const mesh of resident.values())drop(mesh);resident.clear();gl.deleteTexture(white);gl.deleteProgram(program.p)}};
}

const images=new WeakMap();
function texturePixels(canvas){
  if(!images.has(canvas)||images.get(canvas).version!==canvas.artVersion){
    const data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
    images.set(canvas,{pixels:new Uint32Array(data.buffer),w:canvas.width,h:canvas.height,version:canvas.artVersion});
  }
  return images.get(canvas);
}
// Group static fixtures once, in local space, without changing face order.
// The CPU path can then skip an entire stand before projecting its corners.
const bundles=new WeakMap();
function prepareBatches(room){
  if(bundles.has(room))return bundles.get(room);
  const groups=new Map(),map=new WeakMap();
  for(const face of room.scene.faces){
    if(face.moving||face.changingColor)continue;
    const key=face.display||Math.floor(face.ctr[0]/5)+','+Math.floor(face.ctr[2]/5);
    if(!groups.has(key))groups.set(key,{points:[]});
    const g=groups.get(key);
    g.points.push(...face.pts);
    map.set(face,g);
  }
  for(const g of groups.values()){
    const box=boundsOf(g.points);
    g.world=worldBounds(room,box);
    const [x,z,r,s,t,b]=g.world;
    g.center=[(x+r)/2,(t+b)/2,(z+s)/2];
    g.radius=.02+Math.hypot(r-x,t-b,s-z)/2;
    g.points=null;
  }
  const result={groups,map};
  bundles.set(room,result);
  return result;
}

// The CPU renderer submits interior triangles to the street's own depth buffer.
// Clip texture coordinates together with geometry before perspective division.
export function projectRoom(room,cameraPoint,view,queue,glazing){
  const {w,h,lens,near,cam,roomCover}=view;
  const polish=room.scene.daylight?windowBrush(room,view):null;
  if(polish&&view.defer)view.defer(polish);
  const camera=room.place.toLocal(cam),xlim=w/(2*lens),ylim=h/(2*lens);
  if(room.scene.fittings)projectFittings(room,cameraPoint,view,queue,polish);
  const batches=room.scene.batchStatic?prepareBatches(room):null;
  if(batches)for(const g of batches.groups.values()){
    const [x,y,z]=cameraPoint(g.center),r=g.radius;
    g.skip=z+r<near||Math.abs(x)>Math.max(0,z)*xlim+r*(1+xlim)||
      Math.abs(y)>Math.max(0,z)*ylim+r*(1+ylim)||roomCover&&roomCover(...g.world);
  }
  for(const faces of [room.scene.walls,room.scene.faces])for(const f of faces){
    if(batches?.map.get(f)?.skip)continue;
    // Reject a whole display by distance before transforming its small faces.
    if(f.display){
      const d=f.display;
      if(d.stamp!==camera){
        d.stamp=camera;
        d.far=(camera.x-d.x)**2+(camera.z-d.z)**2>d.range*d.range;
      }
      if(d.far)continue;
    }
    const [cx,cy,cz]=f.ctr;
    if(f.back&&f.n[0]*(camera.x-cx)+f.n[1]*(camera.y-.14-cy)+f.n[2]*(camera.z-cz)<0)continue;
    const [x,y,z]=cameraPoint([room.x+room.c*cx-room.s*cz,room.y+cy,room.z+room.s*cx+room.c*cz]);
    const r=f.radius??=Math.max(...f.pts.map(pt=>Math.hypot(pt[0]-cx,pt[1]-cy,pt[2]-cz)));
    if(z+r<near||Math.abs(x)>Math.max(0,z)*xlim+r*(1+xlim)||Math.abs(y)>Math.max(0,z)*ylim+r*(1+ylim))continue;
    let vs=f.pts.map(([x,y,z],i)=>{
      const pos=cameraPoint([room.x+room.c*x-room.s*z,room.y+y,room.z+room.s*x+room.c*z]);
      return [...pos,...(f.uv?.[i]||[0,0])];
    });
    if(vs.every(p=>p[2]<near)||vs.every(p=>p[0]*lens< -w*.5*p[2])||vs.every(p=>p[0]*lens>w*.5*p[2])||
       vs.every(p=>p[1]*lens< -h*.5*p[2])||vs.every(p=>p[1]*lens>h*.5*p[2]))continue;
    if(vs.some(p=>p[2]<near)){
      const cut=[];let a=vs.at(-1);
      for(const b of vs){
        if((a[2]<near)!==(b[2]<near)){
          const t=(near-a[2])/(b[2]-a[2]);cut.push(a.map((n,i)=>n+(b[i]-n)*t));
        }
        if(b[2]>=near)cut.push(b);a=b;
      }
      vs=cut;
    }
    const xy=[],iz=[],uv=[];let depth=0;
    for(const [x,y,z,u,v] of vs){xy.push(w/2+lens*x/z,h/2-lens*y/z);iz.push(1/z);uv.push(u/z,v/z);depth+=z}
    const color=roomColor(f.col),alpha=color.rgba[3];
    (alpha<1?glazing:queue).push({xy,iz,uv,polish,texture:f.tex?texturePixels(f.tex):null,color:color.packed,alpha,depth:depth/vs.length,coverage:1});
  }
}
export {textureTriangle} from './room-filter.js';
