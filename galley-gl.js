// A small, independent insert uses the character shaders from the street.
// Static buffers stay resident between steps. Only the joint palette and
// utensil transforms change. Both passes share the same deformation.
import {actorMaterial} from './actor-model.js';
import {jointFloats,skinPalette} from './actor-skin.js';
import {weightedTag,actorJointShader} from './actor-light.js';
import {indexMesh,packMesh} from './mesh-buffer.js';
import {cookLight,kitchenModel,kitchenView,itemVisible} from './galley-stage.js';

const vert=`
precision highp float;
attribute vec3 aPosition,aNormal,aColor;
attribute float aMat;
uniform mat4 uProjection,uObject,uJoint[27];
uniform vec3 uInverse;
varying vec3 vPos,vNormal,vColor;
varying float vSurface;
void main(){
  vec3 p=aPosition,n=aNormal;
  float material=aMat<-.5?-27.:aMat;
  ${actorJointShader}
  vSurface=material<-.5?-material-27.:material;
  vColor=aColor;
  vPos=(uObject*vec4(p,1.)).xyz;
  vNormal=normalize(mat3(uObject)*(n*uInverse));
  gl_Position=uProjection*vec4(vPos,1.);
}`;

const cast=`
precision highp float;
void main(){
  float d=gl_FragCoord.z*255.;
  gl_FragColor=vec4(floor(d)/255.,fract(d),0.,1.);
}`;

const lit=`
precision highp float;
uniform sampler2D uShade;
uniform mat4 uLamp;
uniform vec3 uEye,uKey,uWork,uLeft,uRight;
uniform float uDay,uAlpha,uPitch,uPan;
varying vec3 vPos,vNormal,vColor;
varying float vSurface;

float check(vec2 uv,float depth){
  vec2 storage=texture2D(uShade,uv).rg;
  return smoothstep(-.00038,.00012,dot(storage,vec2(1.,1./255.))-depth);
}
float visibility(vec3 n,float facing){
  vec3 q=(uLamp*vec4(vPos+.0016*n,1.)).xyz*.5+.5;
  if(min(q.x,q.y)<.006||max(q.x,q.y)>.994||q.z<0.||q.z>1.)return 1.;
  q.z-=.00024+.00073*(1.-max(0.,facing));
  // Average a stationary tent of taps. Bilinearly interpolate the nearest
  // comparisons rather than interpolating discontinuous depths at an edge.
  vec2 p=q.xy/uPitch-.5;
  vec2 f=fract(p),at=(floor(p)+.5)*uPitch;
#ifdef COMPACT
  float top=mix(check(at,q.z),check(at+vec2(uPitch,0.),q.z),f.x);
  float low=mix(check(at+vec2(0.,uPitch),q.z),check(at+vec2(uPitch),q.z),f.x);
  return mix(top,low,f.y);
#else
  float total=0.;
  for(int y=0;y<4;y++)for(int x=0;x<4;x++){
    vec2 d=vec2(float(x)-1.,float(y)-1.);
    vec2 w=max(vec2(0.),vec2(2.)-abs(d-f));
    total+=w.x*w.y*check(at+d*uPitch,q.z);
  }
  return total*.0625;
#endif
}

void main(){
  vec3 n=normalize(vNormal),view=normalize(uEye-vPos);
  if(dot(n,view)<-.08)n=-n;
  vec3 albedo=vColor*vColor;
  float facing=dot(n,uKey),nv=max(0.,dot(n,view));
  float day=uDay;
  float height=vPos.y-uWork.y;
  vec2 plane=vPos.xz-uWork.xz;
  float r=length(plane);
  float vis=1.;
  if(abs(height)<1.04&&r<.93)vis=visibility(n,facing);
  vec3 warm=vec3(1.12,.863,.58),cool=vec3(.628,.865,1.);
  vec3 wall=mix(vec3(.202,.139,.109),vec3(.336,.273,.215),day);
  vec3 sky=mix(vec3(.423,.348,.328),vec3(.494,.602,.736),day);
  vec3 light=mix(wall,sky,clamp(.53+.47*n.y,0.,1.));
  float direct=max(0.,facing);
  float window=max(0.,dot(n,normalize(vec3(-.97,.13,.23))));
  float front=max(0.,dot(n,normalize(vec3(.54,.396,-.69))));
  float rim=pow(1.-min(1.,nv),3.);
  float skin=1.-step(.33,abs(vSurface-1.));
  float hair=1.-step(.33,abs(vSurface-2.));
  float metal=1.-step(.32,abs(vSurface-4.));
  float china=1.-step(.32,abs(vSurface-5.));
  float eye=1.-step(.32,abs(vSurface-3.));
  float food=1.-step(.32,abs(vSurface-7.));
  float hot=1.-step(.32,abs(vSurface-6.));
  float strip=exp(-1.8*abs(plane.y+.145))*(1.-smoothstep(.42,1.55,height));
  light+=cool*window*(.08+.51*day)+warm*front*(.169+.19*strip);
  light+=mix(warm,vec3(1.12,1.012,.895),day)*vis*(.677+.16*day)*direct;
  light+=vec3(.215,.109,.055)*skin*(1.-max(0.,-facing));
  light+=warm*.14*strip*(.33+.67*abs(n.y));
  float occlusion=(1.-smoothstep(.09,.203,r))*(1.-smoothstep(0.,.043,height))*.31;
  float fingers=min(distance(vPos,uRight),distance(vPos,uLeft));
  occlusion+=.172*(1.-smoothstep(.04,.169,fingers))*(1.-skin);
  vec3 rgb=albedo*light*(1.-occlusion);
  float spec=.025+.31*metal+.063*china+.157*eye+.017*food+.014*hair;
  float sharp=22.+56.*china+61.*metal+36.*food+116.*eye;
  vec3 refl=reflect(-view,n);
  float softbox=1.-smoothstep(.01,.123,abs(refl.z+.336));
  softbox*=smoothstep(.21,.74,refl.y);
  float shine=pow(max(0.,dot(normalize(view+uKey),n)),sharp)*vis;
  float backlight=max(0.,dot(-view,uKey));
  rgb+=vec3(1.,.955,.861)*spec*(shine+.56*softbox+.51*rim);
  rgb+=cool*(.085+.14*day)*rim*(.25+backlight+.27*hair);
  rgb+=hot*vec3(1.1,.76,.332);
  rgb+=uPan*vec3(.11,.031,.009)*(1.-smoothstep(.093,.187,r))*(1.-smoothstep(0.,.105,abs(height)));
  // Compress enamel highlights but leave the dark hair and stove black.
  rgb=rgb/(vec3(1.036)+max(vec3(0.),rgb-.36)*.566);
  float floorShade=(1.-smoothstep(.0,.036,vPos.y));
  rgb*=1.-floorShade*.23;
  float haze=smoothstep(2.63,21.,distance(uEye,vPos));
  rgb=mix(rgb,mix(vec3(.028,.057,.116),vec3(.71,.837,.882),day),haze*.541);
  gl_FragColor=vec4(sqrt(max(vec3(0.),rgb)),uAlpha);
}`;

function program(gl,frag){
  const p=gl.createProgram();
  for(const [type,code] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,code);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(p,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  const attributes=['aPosition','aNormal','aColor','aMat'].map(name=>gl.getAttribLocation(p,name));
  const u={};
  for(const key of 'Object Joint Projection Key Inverse Eye Work Left Right Day Alpha Pitch Lamp Shade Pan'.split(' ')){
    u[key]=gl.getUniformLocation(p,'u'+key);
  }
  return {p,attributes,u};
}

function batch(gl,source){
  const list=[];
  for(const {vertices,faces,occlusion} of kitchenModel(source)){
    for(const {ids,corners,rgb,bone,finish} of faces){
      const mat=source.pivots?actorMaterial(bone,finish):finish;
      for(let i=1;i<ids.length-1;i++)for(const j of [0,i,i+1]){
        const v=vertices[ids[j]],n=corners[j],shade=(1-(occlusion?.[ids[j]]||0)*.024)/255;
        list.push(v[0],v[1],v[2],n[0],n[1],n[2],rgb[0]*shade,rgb[1]*shade,rgb[2]*shade,
          v[4]<-32?weightedTag(v[4],mat):mat);
      }
    }
  }
  const {vertices,indices}=indexMesh(packMesh(list));
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
  let index=null;
  if(indices){
    index=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  }
  return {buffer,index,count:list.length/10};
}

export function chefGL(gl){
  // llvmpipe and SwiftShader rasterize every tap on the CPU. Bound the
  // kernel and shadow area on those backends and small touchscreens.
  const adapter=gl.getExtension('WEBGL_debug_renderer_info');
  const slow=adapter&&/swiftshader|llvmpipe|software rasterizer/i.test(gl.getParameter(adapter.UNMASKED_RENDERER_WEBGL));
  const compact=slow||Math.min(innerWidth,innerHeight)<=480;
  const shade=program(gl,cast),screen=program(gl,compact?'#define COMPACT\n'+lit:lit);
  const target=gl.createFramebuffer(),depth=gl.createRenderbuffer(),map=gl.createTexture();
  const size=Math.min(compact?640:1024,gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),gl.getParameter(gl.MAX_TEXTURE_SIZE));
  gl.bindTexture(gl.TEXTURE_2D,map);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.bindFramebuffer(gl.FRAMEBUFFER,target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,map,0);
  gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
  gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,size,size);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('No kitchen shadow map');
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);gl.disable(gl.DITHER);
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  const cache=new Map(),palette=new Float32Array(jointFloats),model=new Float32Array(16);
  let actor=null;
  function drop(source){
    const data=cache.get(source);
    if(!data)return;
    gl.deleteBuffer(data.buffer);
    if(data.index)gl.deleteBuffer(data.index);
    cache.delete(source);
  }
  function mesh(obj,pass){
    const {u,attributes:a}=pass;
    const {source,scale,basis,pos}=obj;
    if(!cache.has(source))cache.set(source,batch(gl,source));
    const {buffer,index,count}=cache.get(source);
    for(let i=0;i<3;i++){
      model[12+i]=pos[i];
      for(let j=0;j<3;j++)model[4*i+j]=basis[i][j]*scale[i];
    }
    model[15]=1;
    gl.uniformMatrix4fv(u.Object,false,model);
    gl.uniform3f(u.Inverse,1/(scale[0]*scale[0]),1/(scale[1]*scale[1]),1/(scale[2]*scale[2]));
    gl.uniform1f(u.Alpha,obj.opacity??1);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.vertexAttribPointer(a[0],3,gl.FLOAT,false,20,0);
    if(a[1]>=0)gl.vertexAttribPointer(a[1],3,gl.BYTE,true,20,12);
    if(a[2]>=0)gl.vertexAttribPointer(a[2],3,gl.UNSIGNED_BYTE,true,20,15);
    gl.vertexAttribPointer(a[3],1,gl.SHORT,false,20,18);
    if(index){
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0);
    }else gl.drawArrays(gl.TRIANGLES,0,count);
  }
  function bind(pass,matrix){
    gl.useProgram(pass.p);
    for(const a of pass.attributes)if(a>=0)gl.enableVertexAttribArray(a);
    gl.uniformMatrix4fv(pass.u.Projection,false,matrix);
    gl.uniformMatrix4fv(pass.u.Joint,false,palette);
  }
  function draw(frame){
    const cook=frame.items.find(o=>o.motion);
    if(actor!==cook.source){drop(actor);actor=cook.source}
    skinPalette(cook.motion.matrices,palette,cook.motion.expression);
    const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
    const key=kitchenView(frame,1,true),view=kitchenView(frame,w/h);
    gl.bindTexture(gl.TEXTURE_2D,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,target);
    gl.viewport(0,0,size,size);gl.clearColor(1,1,1,1);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    bind(shade,key.matrix);
    for(const item of frame.items)if(item.opacity===undefined)mesh(item,shade);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);
    gl.bindTexture(gl.TEXTURE_2D,map);
    const {daylight:d}=frame;
    gl.clearColor(.08+.649*d,.138+.763*d,.29+.71*d,1);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    bind(screen,view.matrix);
    const u=screen.u;
    gl.uniformMatrix4fv(u.Lamp,false,key.matrix);
    gl.uniform1i(u.Shade,0);gl.uniform1f(u.Pitch,1/size);gl.uniform1f(u.Day,d);
    gl.uniform3fv(u.Key,cookLight);gl.uniform3fv(u.Eye,view.pos);gl.uniform3fv(u.Work,frame.work);
    gl.uniform3fv(u.Left,frame.person.cooking[0].point);
    gl.uniform3fv(u.Right,frame.person.cooking[1].point);
    gl.uniform1f(u.Pan,frame.station==='pan'?1:0);
    for(const item of frame.room)if(itemVisible(item,view))mesh(item,screen);
    for(const item of frame.items)if(item.opacity===undefined&&itemVisible(item,view))mesh(item,screen);
    gl.enable(gl.BLEND);gl.depthMask(false);
    for(const item of frame.items)if(item.opacity>0)mesh(item,screen);
    gl.depthMask(true);gl.disable(gl.BLEND);
  }
  return {draw,compact,slow,dispose(){
    for(const k of cache.keys())drop(k);
    gl.deleteTexture(map);gl.deleteRenderbuffer(depth);gl.deleteFramebuffer(target);
    gl.deleteProgram(screen.p);gl.deleteProgram(shade.p);
  }};
}
