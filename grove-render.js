import {lampShader,bindDistrict,lampProgram} from './lamp-grid.js';
import {foliageStream,plantMesh,plantStride,plantInstance,plantLevel} from './grove-models.js';
import {barkURL,crownAtlas} from './grove-paint.js';
import {stoneAtlas} from './strata-light.js';

// Every stem is rooted at the collision position. Branches bend in the same
// breeze in both passes, including the alpha-tested shadow silhouettes.
const vertex=`
attribute vec3 aPoint;
attribute vec4 aFace,aTint,aRoot,aPlacement;
attribute vec2 aUv;
uniform vec2 uBreeze,uPixels;
uniform vec3 uSweep;
uniform vec4 uMotion;
varying highp vec2 vFlow;
uniform mat4 uView,uSunMat;
uniform vec3 uOrigin;
varying highp vec3 vWorld;
varying highp vec3 vUV;
varying mediump vec3 vCell;
varying mediump vec3 vNormal,vTone;
varying highp vec4 vShadow;
void main(){
  vec2 r=aPlacement.xy;
  vec3 p=aPoint;
  mat2 yaw=mat2(r.x,r.y,-r.y,r.x);
  bool slope=aPlacement.z<0.;
  vec2 plane=slope?aPlacement.zw+vec2(2.,0.):vec2(0.);
  p.xz=yaw*p.xz*(slope?1.:aPlacement.z);
  p.y+=dot(plane,p.xz);
  float gust=sin(dot(aRoot.xz,vec2(.31,.44))+uBreeze.x+.49*p.y);
  float leaf=sin(dot(p.xz,vec2(1.6,.44))+uBreeze.x*2.12);
  p.xz+=vec2(.071,.036)*aFace.w*(gust+.28*leaf)*uBreeze.y;
  p.y+=.029*aFace.w*leaf*uBreeze.y;
  p=p*aRoot.w+aRoot.xyz;
  vWorld=p;
  vNormal=aFace.xyz;
  vNormal.xz=yaw*vNormal.xz-vNormal.y*plane;
  vUV=vec3(aUv,aTint.w);
  float cell=floor(255.*aTint.w+.5);
  float radius=cell>=128.&&cell<192.?.0625:.125;
  vCell=vec3(vec2(mod(cell,8.),mod(floor(cell*.125),8.))*.125+radius,radius);
  vTone=aTint.xyz*(slope?.974+.18*r.x*r.y:aPlacement.w);
  vShadow=uSunMat*vec4(p,1.);
  vec4 clip=uView*vec4(p-uOrigin,1.);
  gl_Position=clip;
  float d=max(.237,clip.w);
  vec4 slip=uView*vec4(uMotion.xyz+d*uSweep,0.);
  vFlow=uPixels*(slip.xy-clip.xy*(slip.w/d))/d;
}`;
const cut=`
precision highp float;
uniform sampler2D uAtlas;
varying highp vec3 vUV;
varying mediump vec3 vCell;
vec4 spray(float bias,vec2 reach){
  if(vUV.z<.05)return vec4(.55,0.,0.,1.);
  // A multisampled triangle can cover a corner of a pixel whose
  // centre lies outside the chart. Reject extrapolated texture lookups
  // before they leak a hairline from the neighbouring species.
  vec2 edge=abs(vUV.xy-vCell.xy)/vCell.z;
  float rim=max(edge.x,edge.y);
  if(rim>=1.)discard;
  vec4 mask=texture2D(uAtlas,vUV.xy,.84+bias);
  #ifdef LEAF_FOOTPRINT
  if(dot(reach,reach)>.000000074){
    vec2 lo=vCell.xy-vCell.z+.002,hi=vCell.xy+vCell.z-.002;
    vec4 p=texture2D(uAtlas,clamp(vUV.xy-reach,lo,hi),.74+bias);
    vec4 q=texture2D(uAtlas,clamp(vUV.xy+reach,lo,hi),.74+bias);
    mask=.41*mask+.295*(p+q);
  }
  #endif
  if(mask.a<.09)discard;
  return vec4(mask.rgb/mask.a,min(1.,mask.a*1.32)*(1.-smoothstep(.935,1.,rim)));
}`;
const depth=cut+`
void main(){
  if(spray(0.,vec2(0.)).a<.55)discard;
  vec3 v=fract(gl_FragCoord.z*vec3(1.,255.,65025.));
  v.xy-=v.yz/255.;
  gl_FragColor=vec4(v,1.);
}`;
const color=`
varying highp vec3 vWorld;
varying mediump vec3 vNormal,vTone;
varying highp vec4 vShadow;
uniform vec3 uEye,uSun,uExteriorPlane;
varying highp vec2 vFlow;
uniform float uLight,uDusk,uShadows,uShadowSize,uFogDensity,uCoverage;
uniform sampler2D uDepth,uRind;
`;
const body=`
void main(){
  if(dot(vec3(vWorld.xz,1.),uExteriorPlane)>0.)discard;
  vec3 ray=vWorld-uEye;
  float distance=length(ray);
  ray/=max(distance,.0001);
  vec2 reach=vec2(0.);
  float bias=-.64*(1.-smoothstep(.0,1.52,dot(vFlow,vFlow)));
  if(vUV.z>.05){
    // Project the lens motion through the blades and integrate in
    // that direction. A side step need not blur a long horizontal leaf.
    #ifdef LEAF_FOOTPRINT
    vec2 u=dFdx(vUV.xy),v=dFdy(vUV.xy);
    vec2 travel=u*vFlow.x+v*vFlow.y;
    float span=max(1.e-11,max(dot(u,u),dot(v,v)));
    float stride=dot(travel,travel)/span;
    float along=smoothstep(1.42,5.,stride)*(1.-smoothstep(3.9,8.6,distance));
    float width=mix(1.49*dot(vFlow,vFlow),.678*stride,along);
    bias+=min(3.37,.493*log2(1.+width));
    reach=travel*min(.324,.026/max(.0001,length(travel)))*along;
    #else
    bias+=min(3.28,.479*log2(1.+.91*dot(vFlow,vFlow)));
    #endif
  }
  vec4 sampleLeaf=spray(bias,reach);
  if(vUV.z>.05)sampleLeaf.a*=smoothstep(.311,1.193,distance);
  // Fill the solid core before the remaining edges. A nearly clear
  // fragment should never prevent a darker branch behind it from drawing.
  if(uCoverage>.5){
    if(sampleLeaf.a<.878)discard;
    sampleLeaf.a=1.;
  }else if(sampleLeaf.a<.036)discard;
  vec3 n=normalize(vNormal);
  float cloud=uWeather.x;
  float light=dot(n,uSun);
  float visible=distance<95.?mix(shadow(n),1.,cloud*.91):1.;
  vec3 col=vTone;
  if(vUV.z>.05){
    // Keep a low-contrast interior in the lower mip levels, where a
    // single pixel averages several overlapping leaf tips.
    col*=vec3(.99,.936,1.055)*(.644+.458*sampleLeaf.r);
    vec3 wood=vec3(.34,.253,.155)*(.64+.73*sampleLeaf.b);
    if(vUV.z<.5){
      // Oats in row three ripen from russet to straw. In the final
      // row the same accent channel carries brighter flower heads.
      if(vCell.y<.75)wood=mix(vec3(.464,.302,.192),vec3(.916,.761,.441),sampleLeaf.b)*(.7+.39*vTone.g);
      else wood=mix(vec3(.921,.494,.182),vec3(1.,.86,.563),sampleLeaf.b);
    }
    col=mix(col,wood,clamp(sampleLeaf.g,0.,1.));
    light=(light+.36)/1.63;
  }else if(vUV.z>.005&&distance<52.){
    // Each channel describes a different bark. Read the height and
    // local slopes on the same chart that was used by Blender.
    vec3 key=vUV.z<.018?vec3(1.,0.,0.):vUV.z<.029?vec3(0.,1.,0.):vec3(0.,0.,1.);
    vec2 st=vUV.xy*vec2(2.,8.);
    float lod=min(3.65,.55+.49*log2(1.+.94*dot(vFlow,vFlow)));
    float relief=dot(texture2D(uRind,st,lod).rgb,key)-.5;
    float detail=1.-smoothstep(18.,52.,distance);
    if(distance<16.){
      float dx=dot(texture2D(uRind,st+vec2(.0039,0.),lod).rgb,key)-.5;
      float dy=dot(texture2D(uRind,st+vec2(0.,.0039),lod).rgb,key)-.5;
      vec3 side=vec3(-n.z,0.,n.x);
      vec3 axis=cross(side,n);
      n=normalize(n+((relief-dx)*side+(relief-dy)*axis)*(.81*(1.-smoothstep(6.,16.,distance))));
      light=dot(n,uSun);
    }
    vec3 patina=mix(vec3(1.06,1.,.914),vec3(.973,1.,1.05),smoothstep(-.38,.28,relief));
    col*=mix(vec3(1.),patina*(1.+relief*1.07),detail);
  }
  vec3 sunColor=mix(vec3(1.,.979,.906),vec3(1.,.73,.5),uDusk);
  vec3 sky=mix(vec3(.63,.752,.84),vec3(.76,.72,.81),uDusk);
  sky=mix(sky,vec3(.686,.74,.784),cloud);
  float hemi=.76+.24*n.y;
  vec3 fill=mix(vec3(.49,.61,.76),sky*hemi,uLight);
  col*=fill+sunColor*max(light,0.)*visible*(.15+.62*uLight)*(1.-.85*cloud);
  if(vUV.z>.05){
    float trans=pow(max(0.,dot(ray,uSun)),3.)*(.68+.32*n.y);
    col+=vec3(.091,.087,.025)*trans*visible*uLight*(1.-cloud);
  }
  if(distance<158.&&uDistrict.z>0.)col+=.728*localLights(vWorld,n,ray,vTone,distance,0.,0.);
  col*=1.-.13*uWeather.z;
  float fog=(1.-exp(-distance*uFogDensity*(1.+.56*uDusk)))*.91;
  fog+=(1.-exp(-distance*.004))*(.09+.24*uDusk)*(1.-cloud)*(1.-fog);
  col=mix(col+uWeather.w*vec3(.135,.164,.196),fogCol(ray),fog);
  vec3 excess=max(col-.79,0.);
  gl_FragColor=vec4(min(col,vec3(.79))+excess/(1.+4.4*excess),sampleLeaf.a);
}`;

export function createGrove(gl,{createProgram,bindProgram,volumeVisible,lightCode,shadowCode}){
  const ext=gl.getExtension('ANGLE_instanced_arrays');
  if(gl.getParameter(gl.MAX_VERTEX_ATTRIBS)<6)return null;
  const mode=gl.getExtension('OES_standard_derivatives')?
    '#extension GL_OES_standard_derivatives : enable\n#define LEAF_FOOTPRINT\n':'';
  const shader=createProgram(gl,vertex,mode+lampProgram(gl,cut+color+lightCode+shadowCode+lampShader+body));
  const shadow=createProgram(gl,vertex,depth);
  const atlas=crownAtlas(gl),bark=stoneAtlas(gl,null,barkURL),instances=gl.createBuffer();
  // Group only plants visible in this frustum. Near, grove and horizon
  // share one buffer per species across every tile in the stream.
  const batches=new Map(),order=[];
  const portable=ext?null:foliageStream();
  function allocate(target,data){
    const buffer=gl.createBuffer();
    gl.bindBuffer(target,buffer);
    gl.bufferData(target,data.byteLength,gl.DYNAMIC_DRAW);
    return buffer;
  }
  if(portable){
    portable.geometry=allocate(gl.ARRAY_BUFFER,portable.vertices);
    portable.elements=allocate(gl.ELEMENT_ARRAY_BUFFER,portable.indices);
    gl.bindBuffer(gl.ARRAY_BUFFER,instances);
    gl.bufferData(gl.ARRAY_BUFFER,portable.placements.byteLength,gl.DYNAMIC_DRAW);
  }
  let stream=new Float32Array(0);
  function add(name,lod){
    const src=plantMesh(name,lod),group={n:src.indices.length,solid:src.solid,placements:[],lod};
    if(ext){
      group.geometry=gl.createBuffer();group.elements=gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER,group.geometry);
      gl.bufferData(gl.ARRAY_BUFFER,src.vertices,gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,group.elements);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,src.indices,gl.STATIC_DRAW);
    }else group.mesh=src;
    batches.set(name+lod,group);order.push(group);order.sort((a,b)=>b.lod-a.lod);
    return group;
  }
  function collect(terrain,planes,eye,hidden){
    let count=0;
    for(const g of batches.values())g.placements.length=0;
    terrain.forEach(({trees})=>{
      for(const plant of trees){
        const {root,name,bed,radius}=plant;
        const x=root[0],y=root[1]+(bed?.81:5.1)*root[3],z=root[2];
        const d2=(x-eye[0])**2+(y-eye[1])**2+(z-eye[2])**2;
        if(bed&&d2>10816||!volumeVisible(planes,x,y,z,radius))continue;
        if(hidden&&d2>13225&&hidden(x-radius,z-radius,x+radius,z+radius,y+radius,y-radius))continue;
        const level=plantLevel(plant,Math.sqrt(d2));
        if(bed&&level===2)continue;
        const batch=batches.get(name+level)||add(name,level);
        batch.placements.push(root);count++;
      }
    });
    if(!count||portable)return count;
    gl.bindBuffer(gl.ARRAY_BUFFER,instances);
    if(count*8>stream.length){
      stream=new Float32Array(8*2**Math.ceil(Math.log2(Math.max(256,count))));
      gl.bufferData(gl.ARRAY_BUFFER,stream.byteLength,gl.DYNAMIC_DRAW);
    }
    let p=0;
    for(const b of batches.values()){
      b.offset=p*4;
      for(const transform of b.placements){
        stream.set(transform,p);p+=8;
      }
    }
    gl.bufferSubData(gl.ARRAY_BUFFER,0,stream.subarray(0,p));
    return count;
  }
  function draw(terrain,planes,eye,frame,pass,hidden){
    if(!terrain||!collect(terrain,planes,eye,hidden))return;
    const z=pass.depth,program=z?shadow:shader;
    const {a,u}=program;
    bindProgram(program);
    if(!z)bark.bind({uArtwork:u.uRind});
    atlas.bind(u);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniformMatrix4fv(u.uView,false,pass.view);
    if(z)gl.uniform3f(u.uOrigin,0,0,0);
    else{
      gl.uniform3fv(u.uOrigin,eye);gl.uniform3fv(u.uEye,eye);
      gl.uniformMatrix4fv(u.uSunMat,false,pass.sunMatrix);
      gl.uniform1i(u.uDepth,0);bindDistrict(gl,u,pass);
      gl.uniform4fv(u.uWeather,pass.weather);gl.uniform3fv(u.uSun,pass.sun);
      gl.uniform1f(u.uLight,pass.light);gl.uniform1f(u.uDusk,pass.dusk);
      gl.uniform1f(u.uFogDensity,pass.fog);gl.uniform1f(u.uShadows,pass.shadows?1:0);
      gl.uniform1f(u.uShadowSize,pass.shadowSize);gl.uniform4fv(u.uMoving,pass.moving);
      const clip=frame.cam.streetClip;
      if(clip){
        const x=Math.sin(clip.a),y=-Math.cos(clip.a);
        gl.uniform3f(u.uExteriorPlane,x,y,-x*clip.x-y*clip.z+.09);
      }else gl.uniform3f(u.uExteriorPlane,0,0,-1);
      gl.uniform4f(u.uMotion,pass.motion[0],pass.motion[1],pass.motion[2],pass.pixelAngle);
      gl.uniform3fv(u.uSweep,pass.sweep);
      gl.uniform2f(u.uPixels,gl.drawingBufferWidth*.5,gl.drawingBufferHeight*.5);
      gl.uniform1f(u.uCoverage,1);
    }
    gl.uniform2f(u.uBreeze,(frame.time||0)*1.34,frame.reducedMotion?0:1+Math.min(1,frame.weather?.rain||0));
    function bindBuffers(batch,offset){
      gl.bindBuffer(gl.ARRAY_BUFFER,batch.geometry);
      gl.vertexAttribPointer(a.aPoint,3,gl.FLOAT,false,plantStride,0);
      gl.vertexAttribPointer(a.aFace,4,gl.BYTE,true,plantStride,12);
      gl.vertexAttribPointer(a.aTint,4,gl.UNSIGNED_BYTE,true,plantStride,16);
      gl.vertexAttribPointer(a.aUv,2,gl.UNSIGNED_SHORT,true,plantStride,20);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,batch.elements);
      gl.bindBuffer(gl.ARRAY_BUFFER,instances);
      gl.vertexAttribPointer(a.aRoot,4,gl.FLOAT,false,32,offset);
      gl.vertexAttribPointer(a.aPlacement,4,gl.FLOAT,false,32,offset+16);
    }
    function submit(range){
      if(ext){
        ext.vertexAttribDivisorANGLE(a.aRoot,1);ext.vertexAttribDivisorANGLE(a.aPlacement,1);
        for(const batch of order){
          if(!batch.placements.length)continue;
          const start=range===2?batch.solid:0;
          const end=range===1&&batch.lod?batch.solid:batch.n;
          if(start===end)continue;
          bindBuffers(batch,batch.offset);
          ext.drawElementsInstancedANGLE(gl.TRIANGLES,end-start,gl.UNSIGNED_SHORT,2*start,batch.placements.length);
        }
        ext.vertexAttribDivisorANGLE(a.aRoot,0);ext.vertexAttribDivisorANGLE(a.aPlacement,0);
      }else{
        bindBuffers(portable,0);
        portable.write(order,(vertices,indices,roots)=>{
          gl.bindBuffer(gl.ARRAY_BUFFER,portable.geometry);
          gl.bufferSubData(gl.ARRAY_BUFFER,0,vertices);
          gl.bindBuffer(gl.ARRAY_BUFFER,instances);
          gl.bufferSubData(gl.ARRAY_BUFFER,0,roots);
          gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER,0,indices);
          gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
        },range);
      }
    }
    // Distant cards are a single layer. Only nearby plants need an
    // opaque interior pass ahead of their fine translucent edges.
    submit(z?0:1);
    if(!z){
      gl.uniform1f(u.uCoverage,0);
      gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);submit(2);
      gl.depthMask(true);gl.disable(gl.BLEND);
    }
    return true;
  }
  return {
    place:plantInstance,draw,ready:Promise.all([atlas.ready,bark.ready]),get painted(){return atlas.loaded&&bark.loaded},
    dispose(){
      for(const b of portable?[portable]:batches.values()){gl.deleteBuffer(b.geometry);gl.deleteBuffer(b.elements)}
      gl.deleteProgram(shader.p);gl.deleteProgram(shadow.p);atlas.dispose();bark.dispose();gl.deleteBuffer(instances);
    }
  };
}
