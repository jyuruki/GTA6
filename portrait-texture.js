// The folded knees and all facial marks stay on the undeformed surface.
// No second UV stream is needed. The colour pass interpolates aPos, the
// shadow shader drops it, and the cast share two filtered atlases.
export const portraitURL=new URL('./art/portraits-1fe694dd98a6.webp',import.meta.url).href;

export const ensembleURL=new URL('./art/ensemble-bfd5a0d53312.webp',import.meta.url).href;

export function dressSpace(p,mesh){
  const index=p.lead==='Lucia'?1:p.lead==='Jason'?2:mesh.panel;
  if(!index||!mesh.pivots?.[32])return;
  const scale=1/(p.scale||1),head=mesh.pivots[32];
  return new Float32Array([index,scale,head[1]*scale-1.518,head[2]*scale+.012]);
}

// Draws use either the four door controls or a costume, never both.
// Reuse the vector so the 27-joint rig fits WebGL 1's 128-vector floor.
// The fragment stage performs one filtered lookup. The hairline, cheeks
// and fabric below the neckline are mapped in the vertex stage.
export const portraitMap=`
vec4 portraitUV(vec3 point,float material,float tag,vec4 dress){
  vec3 p=point*dress.y-vec3(0.,dress.z,dress.w);
  bool town=dress.x>2.5;
  float male=town?step(.25,fract(dress.x)):step(1.5,dress.x);
  vec2 q=p.xy-vec2(0.,1.518);
  if(abs(material+28.)<.25){
    float face=(1.-smoothstep(-.075,.015,p.z))*smoothstep(-.009,.012,q.y);
    if(town){
      // 28 fitted swatches. The two bottom right squares carry the
      // full turn of the hair and a common cloth grain respectively.
      float cell=floor(dress.x)-3.;
      vec2 offset=cell<24.?vec2(mod(cell,6.),floor(cell/6.)):
                          vec2(mod(cell,2.),4.+floor((cell-24.)*.5));
      vec2 uv=vec2(.5+q.x/.248,1.-(q.y+.011)/.272);
      return vec4((2.+170.*(offset+clamp(uv,vec2(.035),vec2(.965))))/1024.,face,-1.);
    }
    vec2 uv=q/vec2(mix(.935,1.025,male),mix(.975,1.015,male));
    uv=vec2(.5+uv.x/.23,1.-(uv.y+.008)/.258);
    return vec4(.5*(clamp(uv,vec2(.02),vec2(.98))+vec2(male,0.)),face,-1.);
  }
  if(abs(material+29.)<.25){
    // Fold a half turn around the skull to keep one continuous trim
    // from the front round the ear. Mix green and blue into the beard.
    float side=atan(abs(p.x)+.00001,-p.z-.024)/3.141593;
    vec2 uv=vec2(.038+.924*side,1.-(q.y-.061*p.z)/.419);
    float beard=(1.-smoothstep(.092,.153,q.y))*(1.-smoothstep(.0,.053,p.z));
    if(town)return vec4((vec2(342.,682.)+340.*clamp(uv,vec2(.019),vec2(.981)))/1024.,.986,mix(male,2.,beard));
    return vec4(vec2(0.,.5)+.5*clamp(uv,vec2(.019),vec2(.981)),.986,male*(1.+beard));
  }
  // The first 13 joints and the weighted sleeves carry garments.
  // Objects in a hand or on the prop joint keep their own finish.
  if(material> -27.25&&(tag> -13.5||tag< -511.5)){
    vec2 uv=vec2(.5+(p.x+.387*p.z)/1.04,1.-(p.y+.049+.14*p.z)/1.93);
    if(town)return vec4((682.+340.*clamp(uv,vec2(.019),vec2(.981)))/1024.,1.-smoothstep(.015,.024,q.y),0.);
    return vec4(vec2(.5)+.5*clamp(uv,vec2(.019),vec2(.981)),1.-smoothstep(.015,.024,q.y),0.);
  }
  return vec4(0.);
}
`;

export const portraitPaint=`
uniform sampler2D uPaint;
vec3 paintActor(vec3 base,vec4 ink,float dist){
  vec3 dye=texture2D(uPaint,ink.xy,.32).rgb*(255./128.);
  float fibre=mix(dye.g,dye.b,max(0.,ink.w-1.));
  vec3 colour=ink.w<-.5?dye:vec3(ink.w<.5?dye.r:fibre);
  return base*mix(vec3(1.),colour,ink.z*(1.-smoothstep(3.75,8.95,dist)));
}
`;

// Upload after decode at the beginning of a draw. A late callback must
// not change a texture binding in a different pass or after disposal.
export function portraitAtlas(gl,anisotropy,create=()=>new Image(),url=portraitURL){
  const tex=gl.createTexture();
  let closed=false,source=null,uploaded=false,image,release;
  const ready=new Promise(resolve=>{release=resolve});
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([128,128,128,255]));
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  if(anisotropy)gl.texParameterf(gl.TEXTURE_2D,anisotropy.TEXTURE_MAX_ANISOTROPY_EXT,
    Math.min(2,gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  function finish(valid){
    if(closed||!image)return;
    image.onload=image.onerror=null;
    if(valid&&image.naturalWidth===1024&&image.naturalHeight===1024)source=image;
    image=null;release(!!source);
  }
  if(gl.getParameter(gl.MAX_TEXTURE_SIZE)<1024)release(false);
  else try{
    image=create();
    image.onload=()=>finish(true);
    image.onerror=()=>finish(false);
    image.src=url;
  }catch{if(image)finish(false);else release(false)}
  return {
    ready,
    bind(u){
      if(closed)return;
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.uniform1i(u.uPaint,4);
      if(source){
        try{
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
          uploaded=true;
        }catch{/* A blocked or unsupported image leaves the base palette in place. */}
        source=null;
      }
    },
    get loaded(){return uploaded&&!closed},
    dispose(){
      if(closed)return;
      if(image)image.onload=image.onerror=null;
      source=image=null;closed=true;release(false);
      gl.deleteTexture(tex);
    }
  };
}
