import {lampShader,bindDistrict,lampProgram} from './lamp-grid.js';
import {foliageStream,plantMesh,plantStride,plantInstance,plantLevel,leafAtlas} from './grove-models.js';

// Every stem is rooted at the collision position. Branches bend in the same
// breeze in both passes, including the alpha-tested shadow silhouettes.
const vertex=`
attribute vec3 aPoint;
attribute vec4 aFace,aTint,aRoot,aPlacement;
attribute vec2 aUv;
uniform vec2 uBreeze;
uniform mat4 uView,uSunMat;
uniform vec3 uOrigin;
varying highp vec3 vWorld;
varying mediump vec3 vUV,vNormal,vTone;
varying highp vec4 vShadow;
void main(){
  vec2 r=aPlacement.xy;
  vec3 p=aPoint;
  mat2 yaw=mat2(r.x,r.y,-r.y,r.x);
  p.xz=yaw*p.xz*aPlacement.z;
  float gust=sin(dot(aRoot.xz,vec2(.31,.44))+uBreeze.x+.49*p.y);
  float leaf=sin(dot(p.xz,vec2(1.6,.44))+uBreeze.x*2.12);
  p.xz+=vec2(.071,.036)*aFace.w*(gust+.28*leaf)*uBreeze.y;
  p.y+=.029*aFace.w*leaf*uBreeze.y;
  p=p*aRoot.w+aRoot.xyz;
  vWorld=p;
  vNormal=aFace.xyz;
  vNormal.xz=yaw*vNormal.xz;
  vUV=vec3(aUv,aTint.w);
  vTone=aTint.xyz*aPlacement.w;
  vShadow=uSunMat*vec4(p,1.);
  gl_Position=uView*vec4(p-uOrigin,1.);
}`;
const cut=`
precision highp float;
uniform sampler2D uAtlas;
varying mediump vec3 vUV;
vec4 spray(){
  if(vUV.z<.05)return vec4(.55,0.,0.,1.);
  vec4 mask=texture2D(uAtlas,vUV.xy,.84);
  if(mask.a<.09)discard;
  return vec4(mask.rgb/mask.a,min(1.,mask.a*1.32));
}`;
const depth=cut+`
void main(){
  if(spray().a<.55)discard;
  vec3 v=fract(gl_FragCoord.z*vec3(1.,255.,65025.));
  v.xy-=v.yz/255.;
  gl_FragColor=vec4(v,1.);
}`;
const color=`
varying highp vec3 vWorld;
varying mediump vec3 vNormal,vTone;
varying highp vec4 vShadow;
uniform vec3 uEye,uSun,uExteriorPlane;
uniform float uLight,uDusk,uShadows,uShadowSize,uFogDensity,uCoverage;
uniform sampler2D uDepth;
`;
const body=`
void main(){
  if(dot(vec3(vWorld.xz,1.),uExteriorPlane)>0.)discard;
  vec4 sampleLeaf=spray();
  if(uCoverage<.5&&sampleLeaf.a<.51)discard;
  vec3 ray=vWorld-uEye;
  float distance=length(ray);
  ray/=max(distance,.0001);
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
    if(vUV.z<.47)wood=mix(vec3(.921,.494,.182),vec3(1.,.86,.563),sampleLeaf.b);
    col=mix(col,wood,clamp(sampleLeaf.g,0.,1.));
    light=(light+.36)/1.63;
  }else{
    float bands=sin(vWorld.y*28.+dot(vWorld.xz,vec2(5.7,9.1)));
    col*=1.+(.075*bands+.127*(noise(vWorld.xz*8.+vWorld.y*.63)-.5))*(1.-smoothstep(8.,32.,distance));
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
  const shader=createProgram(gl,vertex,lampProgram(gl,cut+color+lightCode+shadowCode+lampShader+body));
  const shadow=createProgram(gl,vertex,depth);
  const smooth=!!gl.getContextAttributes()?.antialias;
  const atlas=gl.createTexture(),instances=gl.createBuffer();
  gl.bindTexture(gl.TEXTURE_2D,atlas);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,512,512,0,gl.RGBA,gl.UNSIGNED_BYTE,leafAtlas());
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.generateMipmap(gl.TEXTURE_2D);
  // Group only plants visible in this frustum. Near, grove and horizon
  // share one buffer per species across every tile in the stream.
  const batches=new Map();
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
    const src=plantMesh(name,lod),group={n:src.indices.length,placements:[]};
    if(ext){
      group.geometry=gl.createBuffer();group.elements=gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER,group.geometry);
      gl.bufferData(gl.ARRAY_BUFFER,src.vertices,gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,group.elements);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,src.indices,gl.STATIC_DRAW);
    }else group.mesh=src;
    batches.set(name+lod,group);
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
    gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,atlas);gl.uniform1i(u.uAtlas,3);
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
      gl.uniform1f(u.uShadowSize,pass.shadowSize);
      const clip=frame.cam.streetClip;
      if(clip){
        const x=Math.sin(clip.a),y=-Math.cos(clip.a);
        gl.uniform3f(u.uExteriorPlane,x,y,-x*clip.x-y*clip.z+.09);
      }else gl.uniform3f(u.uExteriorPlane,0,0,-1);
      gl.uniform1f(u.uCoverage,smooth?1:0);
      if(smooth)gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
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
    if(ext){
      ext.vertexAttribDivisorANGLE(a.aRoot,1);ext.vertexAttribDivisorANGLE(a.aPlacement,1);
      for(const batch of batches.values()){
        if(!batch.placements.length)continue;
        bindBuffers(batch,batch.offset);
        ext.drawElementsInstancedANGLE(gl.TRIANGLES,batch.n,gl.UNSIGNED_SHORT,0,batch.placements.length);
      }
      ext.vertexAttribDivisorANGLE(a.aRoot,0);ext.vertexAttribDivisorANGLE(a.aPlacement,0);
    }else{
      bindBuffers(portable,0);
      portable.write(batches.values(),(vertices,indices,roots)=>{
        gl.bindBuffer(gl.ARRAY_BUFFER,portable.geometry);
        gl.bufferSubData(gl.ARRAY_BUFFER,0,vertices);
        gl.bindBuffer(gl.ARRAY_BUFFER,instances);
        gl.bufferSubData(gl.ARRAY_BUFFER,0,roots);
        gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER,0,indices);
        gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
      });
    }
    if(!z&&smooth)gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    return true;
  }
  return {
    place:plantInstance,draw,
    dispose(){
      for(const b of portable?[portable]:batches.values()){gl.deleteBuffer(b.geometry);gl.deleteBuffer(b.elements)}
      gl.deleteProgram(shader.p);gl.deleteProgram(shadow.p);gl.deleteTexture(atlas);gl.deleteBuffer(instances);
    }
  };
}
