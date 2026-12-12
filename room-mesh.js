import {indexMesh} from './mesh-buffer.js';
import {bakeRoomLighting} from './room-lighting.js';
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
uniform mat4 uView; uniform vec3 uOrigin; uniform vec2 uAxis;
varying lowp vec4 vColor; varying mediump vec2 vUV; varying mediump vec3 vRoom;
void main(){
 vRoom=aPosition;vec3 p=aPosition;
 p.xz=vec2(p.x*uAxis.x-p.z*uAxis.y,p.x*uAxis.y+p.z*uAxis.x);
 gl_Position=uView*vec4(p+uOrigin,1.0);vColor=aColor;vUV=aUV;
}`;
const frag=`
precision mediump float;
uniform sampler2D uArt,uLighting; uniform bool uTextured;uniform vec4 uMap;
varying lowp vec4 vColor; varying mediump vec2 vUV; varying mediump vec3 vRoom;
void main(){
 vec4 color=vColor;
 if(uTextured)color*=texture2D(uArt,vUV);
 else if(uMap.z>0.){
   vec4 light=texture2D(uLighting,(vRoom.xz-uMap.xy)*uMap.zw);
   float floorWeight=1.-smoothstep(.04,.86,abs(vRoom.y));
   float bounce=1.-smoothstep(.1,2.8,abs(vRoom.y-1.9));
   color.rgb*=.94-.35*light.a*floorWeight;
   color.rgb+=light.rgb*(.105+.17*bounce)*(.55+color.rgb);
 }
 gl_FragColor=color;
}
`;
// Immutable, untextured props need no per-frame vertex comparisons.
// The layout is 3 floats, 4 colour bytes and a spare 4-byte UV pair. Sharing
// the street mesh indexer keeps both colour seams and triangle order.
export function packDisplay(data){
  const buffer=new ArrayBuffer(data.length/9*20);
  const xyz=new Float32Array(buffer),colors=new Uint8ClampedArray(buffer);
  for(let i=0,j=0;i<data.length;i+=9,j+=5){
    xyz[j]=data[i];xyz[j+1]=data[i+1];xyz[j+2]=data[i+2];
    for(let k=0;k<4;k++)colors[j*4+12+k]=data[i+3+k]*255;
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
  const anisotropy=gl.getExtension('EXT_texture_filter_anisotropic');
  const filtering=anisotropy?Math.min(4,gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)):1;
  const maxArt=Math.min(2048,gl.getParameter(gl.MAX_TEXTURE_SIZE));
  function build(room){
    const groups=new Map(),glass={},display={};
    for(const face of [...room.scene.walls,...room.scene.faces]){
      const rgba=roomColor(face.col).rgba,key=face.tex||(rgba[3]<1?glass:face.display?display:null);
      if(!groups.has(key))groups.set(key,{fixed:key===display||room.scene.fixedGeometry&&!face.tex,tex:face.tex,transparent:rgba[3]<1,data:[],vertices:[],colors:[]});
      const g=groups.get(key);
      if(face.changingColor)g.colors.push({face,first:g.vertices.length,count:(face.pts.length-2)*3});
      for(let j=1;j<face.pts.length-1;j++)for(const i of [0,j,j+1]){
        g.vertices.push(face.pts[i]);g.data.push(...face.pts[i],...rgba,...(face.uv?.[i]||[0,0]));
      }
    }
    for(const g of groups.values()){
      g.count=g.vertices.length;
      g.version=g.tex?.artVersion;g.buffer=gl.createBuffer();
      if(g.fixed){
        const {vertices,indices}=packDisplay(g.data);
        gl.bindBuffer(gl.ARRAY_BUFFER,g.buffer);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
        if(indices){
          g.index=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,g.index);
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
        }
        g.data=g.vertices=null;
        continue;
      }
      g.data=new Float32Array(g.data);
      gl.bindBuffer(gl.ARRAY_BUFFER,g.buffer);gl.bufferData(gl.ARRAY_BUFFER,g.data,gl.DYNAMIC_DRAW);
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
    const map=bakeRoomLighting(room.scene),lighting=map?gl.createTexture():null;
    if(map){
      gl.bindTexture(gl.TEXTURE_2D,lighting);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,map.size,map.size,0,gl.RGBA,gl.UNSIGNED_BYTE,map.pixels);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    }
    return {groups:[...groups.values()],stamp:room.lastAnimation,lighting,uv:map?.uv||[0,0,0,0]};
  }
  function drop(mesh){if(mesh.lighting)gl.deleteTexture(mesh.lighting);for(const g of mesh.groups){gl.deleteBuffer(g.buffer);if(g.index)gl.deleteBuffer(g.index);if(g.texture)gl.deleteTexture(g.texture)}}
  function draw(rooms,view,eye=[0,0,0]){
    for(const [room,mesh] of resident)if(!rooms.includes(room)){drop(mesh);resident.delete(room)}
    if(!rooms.length)return;
    const {a,u}=program;bindProgram(program);gl.uniformMatrix4fv(u.uView,false,view);
    gl.activeTexture(gl.TEXTURE0);gl.uniform1i(u.uArt,0);gl.uniform1i(u.uLighting,1);
    for(const room of rooms){
      if(!resident.has(room))resident.set(room,build(room));
      const mesh=resident.get(room);
      if(mesh.stamp===room.lastAnimation)continue;
      mesh.stamp=room.lastAnimation;
      for(const g of mesh.groups){
        if(g.fixed)continue;
        if(g.texture&&g.tex.artVersion!==g.version){
          g.version=g.tex.artVersion;gl.bindTexture(gl.TEXTURE_2D,g.texture);
          gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,uploadArt(g));
          if(g.mips)gl.generateMipmap(gl.TEXTURE_2D);
        }
        if(room.scene.fixedGeometry)continue;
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
    for(const transparent of [false,true]){
      if(transparent){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false)}
      for(const room of rooms){
        gl.uniform3f(u.uOrigin,room.x-eye[0],room.y-eye[1],room.z-eye[2]);gl.uniform2f(u.uAxis,room.c,room.s);
        const mesh=resident.get(room);
        gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,mesh.lighting||white);
        gl.uniform4fv(u.uMap,mesh.uv);gl.activeTexture(gl.TEXTURE0);
        for(const g of mesh.groups){
          if(!!g.transparent!==transparent)continue;
          gl.bindBuffer(gl.ARRAY_BUFFER,g.buffer);
          if(g.fixed){
            gl.vertexAttribPointer(a.aPosition,3,gl.FLOAT,false,20,0);
            gl.vertexAttribPointer(a.aColor,4,gl.UNSIGNED_BYTE,true,20,12);
            gl.vertexAttribPointer(a.aUV,2,gl.UNSIGNED_SHORT,true,20,16);
            gl.bindTexture(gl.TEXTURE_2D,white);gl.uniform1i(u.uTextured,0);
            if(g.index){
              gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,g.index);
              gl.drawElements(gl.TRIANGLES,g.count,gl.UNSIGNED_SHORT,0);
            }else gl.drawArrays(gl.TRIANGLES,0,g.count);
            continue;
          }
          gl.vertexAttribPointer(a.aPosition,3,gl.FLOAT,false,36,0);gl.vertexAttribPointer(a.aColor,4,gl.FLOAT,false,36,12);gl.vertexAttribPointer(a.aUV,2,gl.FLOAT,false,36,28);
          gl.bindTexture(gl.TEXTURE_2D,g.texture||white);gl.uniform1i(u.uTextured,g.texture?1:0);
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
// The CPU renderer submits interior triangles to the street's own depth buffer.
// Clip texture coordinates together with geometry before perspective division.
export function projectRoom(room,cameraPoint,{w,h,lens,near,cam},queue,glazing){
  const camera=room.place.toLocal(cam),xlim=w/(2*lens),ylim=h/(2*lens);
  for(const faces of [room.scene.walls,room.scene.faces])for(const f of faces){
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
    (alpha<1?glazing:queue).push({xy,iz,uv,texture:f.tex?texturePixels(f.tex):null,color:color.packed,alpha,depth:depth/vs.length,coverage:1});
  }
}
export function textureTriangle(poly,i,w,h,zBuffer,colors){
  const {xy,iz,uv,texture}=poly,j=i+1;
  const x=xy[0],y=xy[1],ax=xy[i*2]-x,ay=xy[i*2+1]-y,bx=xy[j*2]-x,by=xy[j*2+1]-y,D=ax*by-ay*bx;
  if(Math.abs(D)<.001)return;
  const xmin=Math.max(0,Math.ceil(x+Math.min(0,ax,bx)-.5)),xmax=Math.min(w-1,Math.floor(x+Math.max(0,ax,bx)-.5));
  const ymin=Math.max(0,Math.ceil(y+Math.min(0,ay,by)-.5)),ymax=Math.min(h-1,Math.floor(y+Math.max(0,ay,by)-.5));
  for(let yy=ymin;yy<=ymax;yy++)for(let xx=xmin;xx<=xmax;xx++){
    const X=xx+.5-x,Y=yy+.5-y,a=(X*by-Y*bx)/D,b=(ax*Y-ay*X)/D,c=1-a-b;
    if(a<0||b<0||c<0)continue;
    const dep=c*iz[0]+a*iz[i]+b*iz[j],k=yy*w+xx;
    if(dep<=zBuffer[k])continue;
    const u=(c*uv[0]+a*uv[i*2]+b*uv[j*2])/dep,v=(c*uv[1]+a*uv[i*2+1]+b*uv[j*2+1])/dep;
    const nx=Math.max(0,Math.min(texture.w-1,Math.floor(u*texture.w))),ny=Math.max(0,Math.min(texture.h-1,Math.floor(v*texture.h)));
    const sample=texture.pixels[ny*texture.w+nx];if((sample>>>24)<128)continue;
    zBuffer[k]=dep;colors[k]=sample;
  }
}
