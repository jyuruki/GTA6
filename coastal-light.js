// One periodic field for both renderers. The slopes are derivatives of
// the height field, so the light follows the crests. Integer wave counts
// guarantee a seamless tile and allow averaging into hardware mip levels.
let spectrum;
export function waveTile(){
  if(spectrum)return spectrum;
  const size=128,N=size*size,slopes=new Float32Array(N*3),data=new Uint8Array(N*4);
  const circle=2*Math.PI,mask=size-1;
  let seed=19479;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const sine=Float32Array.from({length:size},(_,i)=>Math.sin(i*circle/size));
  const used=new Set();
  for(let i=0;i<96;i++){
    const span=3.2*11.3**random(),theta=.92+(random()+random()-1)*2.16;
    const u=Math.round(span*Math.cos(theta)),v=Math.round(span*Math.sin(theta));
    if(used.has(93*u+v)||used.has(-93*u-v)){i--;continue}
    used.add(93*u+v);
    const k=Math.hypot(u,v),gain=(.42+.58*random())*(4/k)**.41;
    const amplitude=gain/k,dx=u*amplitude,dz=v*amplitude,phase=Math.floor(random()*size);
    for(let y=0,n=0;y<size;y++){
      for(let x=0,p=y*v+phase;x<size;x++,p+=u){
        const c=sine[(p+size/4)&mask];
        slopes[n++]+=dx*c;slopes[n++]+=dz*c;slopes[n++]+=amplitude*sine[p&mask];
      }
    }
  }
  let power=0,height=0;
  for(let i=0;i<slopes.length;i+=3){
    power+=slopes[i]**2+slopes[i+1]**2;height+=slopes[i+2]**2;
  }
  const energy=Math.sqrt(N/power),scale=Math.sqrt(N/height);
  const encode=x=>Math.max(0,Math.min(255,Math.round(x)));
  for(let i=0,j=0,p=0;i<N;i++){
    const x=slopes[j++]*energy,z=slopes[j++]*energy,h=slopes[j++]*scale;
    data[p++]=encode(127.5+x*51);
    data[p++]=encode(127.5+z*51);
    data[p++]=encode(127.5+h*39);
    data[p++]=encode((x*x+z*z)*57);
  }
  return spectrum={size,data};
}

// A small reflected view draws only local waterfront silhouettes. Skip
// this pass inland. In screen space the undisturbed surface lines up
// exactly with the horizon, regardless of aspect ratio or camera roll.
const mirrorVert=`
precision highp float;
attribute vec3 aPos,aNorm,aColor;
attribute float aMat;
uniform mat4 uView;
uniform vec4 uOffset;
uniform vec3 uTilt,uSun;
uniform float uDay,uOvercast,uSea,uOpacity;
varying vec4 vTint;
varying float vHeight;
void main(){
 vec3 p=aPos,n=aNorm;
 mat2 spin=mat2(cos(uOffset.w),sin(uOffset.w),-sin(uOffset.w),cos(uOffset.w));
 mat2 roll=mat2(cos(uTilt.x),-sin(uTilt.x),sin(uTilt.x),cos(uTilt.x));
 mat2 pitch=mat2(cos(uTilt.y),sin(uTilt.y),-sin(uTilt.y),cos(uTilt.y));
 p.y-=uTilt.z;p.xy=roll*p.xy;p.yz=pitch*p.yz;p.y+=uTilt.z;
 n.xy=roll*n.xy;n.yz=pitch*n.yz;
 p.xz=spin*p.xz;n.xz=spin*n.xz;
 p+=uOffset.xyz;
 float sun=max(.0,dot(n,uSun))*(1.-.86*uOvercast);
 vec3 col=aColor*(.16+.51*uDay+.49*sun*uDay);
 if(abs(aMat-4.)<.2)col=aColor*1.07;
 vTint=vec4(col,1.)*uOpacity;
 vHeight=p.y-uSea;
 p.y=2.*uSea-p.y;
 gl_Position=uView*vec4(p,1.);
}`;
const mirrorFrag=`
precision mediump float;
varying vec4 vTint;
varying float vHeight;
void main(){
 if(vHeight<0.)discard;
 gl_FragColor=vTint;
}`;

export function createWaterLight(gl,{createProgram,bindProgram,drawMesh}){
  const wave=gl.createTexture(),{size,data}=waveTile();
  gl.bindTexture(gl.TEXTURE_2D,wave);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  const w=384,h=256;
  let program=null,fb,texture,depth,active=false,enabled=true;
  function allocate(){
    program=createProgram(gl,mirrorVert,mirrorFrag);
    texture=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    for(const wrap of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,wrap,gl.CLAMP_TO_EDGE);
    for(const filter of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,filter,gl.LINEAR);
    fb=gl.createFramebuffer();depth=gl.createRenderbuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
    enabled=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  }
  function project(eye,view,sun,light,cloud,visit){
    active=false;
    if(!enabled||eye[1]>115||eye[1]<-.59)return;
    function reflect(mesh,x,y,z,a,tilt,strength=1){
      if(strength<=0)return;
      if(!program)allocate();
      if(!enabled)return;
      const u=program.u;
      if(!active){
        active=true;
        gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,w,h);
        gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.clearColor(0,0,0,0);
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);bindProgram(program);
        gl.uniformMatrix4fv(u.uView,false,view);
        gl.uniform3fv(u.uSun,sun);gl.uniform1f(u.uDay,light);gl.uniform1f(u.uOvercast,cloud);
        gl.uniform1f(u.uSea,-.62-eye[1]);
      }
      gl.uniform4f(u.uOffset,x-eye[0],y-eye[1],z-eye[2],a);
      gl.uniform3f(u.uTilt,tilt?.bank||0,tilt?.pitch||0,tilt?.pivot||0);
      gl.uniform1f(u.uOpacity,strength);
      drawMesh(program,mesh,0,mesh.solidCount??mesh.count);
    }
    visit(reflect);
    if(active)gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  }
  function bind(u,width,height,still){
    gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,wave);gl.uniform1i(u.uWaves,5);
    gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,active?texture:wave);gl.uniform1i(u.uMirror,6);
    gl.uniform3f(u.uWater,active?1/width:0,1/height,still?0:1);
  }
  function destroy(){
    gl.deleteTexture(wave);
    if(program){
      gl.deleteTexture(texture);gl.deleteFramebuffer(fb);
      gl.deleteRenderbuffer(depth);gl.deleteProgram(program.p);
    }
  }
  return {project,bind,destroy};
}

// Three different tile orientations, periods and speeds avoid a repeating
// crosshatch. Filtering derivatives and energy separately recovers the
// unresolved variance, which broadens the sun instead of making it sparkle
// in alternating pixels at the horizon.
export const waterUniforms=`
uniform sampler2D uWaves,uMirror;
uniform vec3 uWater;`;
export const waterShader=`
   vec2 w=vPos.xz;
   float t=uTime*uWater.z;
   mat2 current=mat2(.839,.544,-.544,.839),gust=mat2(.438,-.899,.899,.438);
   vec4 swell=texture2D(uWaves,w*.0137+vec2(.007,-.011)*t,.27)-.5;
   vec4 waves=texture2D(uWaves,current*w*.03911-vec2(.013,.026)*t+swell.rg*.048,.31)-.5;
   vec4 chop=texture2D(uWaves,gust*w*.1237+vec2(.041,.017)*t+waves.rg*.072,.82)-.5;
   float nearSea=1.-smoothstep(42.,228.,dist);
   float wind=.93+uWeather.y*.41+uWeather.x*.15;
   vec2 slope=(swell.rg*.259+waves.rg*current*.271+chop.rg*gust*.211*nearSea)*wind;
   vec3 wn=normalize(vec3(slope.x,1.,slope.y));
   float fres=pow(1.-clamp(dot(-ray,wn),0.,1.),3.);
   vec3 base=mix(vColor*.63,vec3(.014,.312,.413),.67)*(.31+.73*uLight);
   float bar=0.;
   if(uChart.x>0.){
     float sea=texture2D(uCoast,w*uChart.xy+uChart.zw).r;
     vec2 tide=texture2D(uSurface,w*.00138+vec2(.000028,-.000018)*t,.65).rg-.5;
     float deep=smoothstep(.508,.97,sea+tide.y*.144);
     bar=1.-smoothstep(.508,.607,sea+.033*tide.x+.016*waves.b);
     vec3 lagoon=mix(vec3(.018,.506,.528),vec3(.014,.199,.314),deep);
     lagoon=mix(lagoon,vec3(.242,.681,.574),bar*.94);
     base=mix(base,lagoon*(.231+.769*uLight),.89);
     base*=1.+tide.x*.25+tide.y*.17;
   }
   vec3 refl=reflect(ray,wn);
   vec3 sky=mix(horizon(),zenith(),sqrt(clamp(refl.y,0.,1.)));
   // The wash turns up against a steep bank. A horizontal receiver
   // would compare those fragments with the bank's own shadow.
   float vis=dist<83.?mix(bank?shadow(n,true):shadow(vec3(0.,1.,0.)),1.,.84*uWeather.x):1.;
   float gloss=.177+fres*.665;
   base*=.65+vis*.35;
   float air=1.;
   if(uWater.x>0.&&dist<190.){
     vec2 uv=gl_FragCoord.xy*uWater.xy;
     float breakUp=clamp(dist*.055,0.,1.)*(1.-smoothstep(42.,174.,dist));
     vec2 flow=vec2(slope.x*.078,slope.y*.194)*(.24+.76*breakUp);
     vec4 image=texture2D(uMirror,uv+flow);
     float weight=1.-smoothstep(126.,189.,dist);
     air=1.-image.a*weight;
     sky=sky*air+image.rgb*weight;
     gloss+=.17*(1.-air)*(1.-gloss);
     base*=.75+.25*air;
   }
   c=mix(base,sky,gloss);
   c*=1.+(.163*waves.b+.081*chop.b*nearSea+.085*swell.b)*wind;
   float glint=clamp(dot(refl,uSun),0.,1.);
   float variance=clamp((waves.a+.5)*1.85-dot(waves.rg,waves.rg)*10.3,0.,1.);
   float sparkle=pow(glint,mix(196.,59.,max(fres,variance)));
   sparkle*=1.-smoothstep(92.,485.,dist)*.825;
   c+=(.76*sparkle+.44*pow(glint,473.))*(1.-.55*variance)*vis*air*
      mix(vec3(1.,.966,.797),vec3(1.,.578,.23),uDusk)*uLight*(1.-uWeather.x*.92);
   float crest=smoothstep(.263,.559,.76*waves.b+.49*swell.b+.81*chop.b);
   float scatter=crest*nearSea*(.42+.35*bar+.4*uWeather.y);
   c+=vec3(.169,.203,.195)*scatter*uLight*vis;
`;
