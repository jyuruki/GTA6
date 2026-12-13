// The static pass finishes before the tree cutouts and court illustrations
// use unit 3. Reuse that sampler to stay inside WebGL 1's eight-unit floor.
export function stoneAtlas(gl,aniso,url,create=()=>new Image()){
  if(!url)return {ready:Promise.resolve(false),dispose(){},bind(u){gl.uniform1i(u.uArtwork,0)}};
  const texture=gl.createTexture();
  let image,pending,resolve,closed=false,uploaded=false;
  const ready=new Promise(r=>{resolve=r});
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([128,128,128,255]));
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  if(aniso)gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(2,gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  function done(valid){
    if(closed||!image)return;
    image.onload=image.onerror=null;
    if(valid&&image.naturalWidth===512&&image.naturalHeight===512)pending=image;
    image=null;resolve(!!pending);
  }
  if(gl.getParameter(gl.MAX_TEXTURE_SIZE)<512)resolve(false);
  else try{
    image=create();
    image.onload=()=>done(true);
    image.onerror=()=>done(false);
    image.src=url;
  }catch{if(image)done(false);else resolve(false)}
  return {
    ready,
    get loaded(){return uploaded&&!closed},
    bind(u){
      if(closed)return;
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.uniform1i(u.uArtwork,3);
      if(pending){
        try{
          gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,pending);
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
          uploaded=true;
        }catch{/* Keep the neutral fallback if the image cannot be uploaded. */}
        finally{gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.BROWSER_DEFAULT_WEBGL)}
        pending=null;
      }
    },
    dispose(){
      if(closed)return;
      closed=true;
      if(image)image.onload=image.onerror=null;
      image=pending=null;resolve(false);gl.deleteTexture(texture);
    }
  };
}

// Project each rock sample onto all three planes. Derivatives and texture
// coordinates stay continuous across the dominant-axis transition. The
// normal rotates with the weight of the texture that authored the slope.
export const stoneShader=`
uniform vec4 uTread;
uniform vec3 uSweep;
vec4 strata(vec3 p,vec3 w,float bias){
  vec3 x=texture2D(uArtwork,p.zy,bias).rgb-.5;
  vec3 y=texture2D(uArtwork,p.xz,bias).rgb-.5;
  vec3 z=texture2D(uArtwork,p.xy,bias).rgb-.5;
  vec3 d=vec3(y.g*w.y+z.g*w.z,x.b*w.x+z.b*w.z,x.g*w.x+y.b*w.y);
  return vec4(d,dot(w,vec3(x.r,y.r,z.r)));
}
`;

export const stoneLight=`
    if(vColor.b<.08){
      vec3 wp=vPos-vec3(0.,0.,-6000.);
      vec3 w=n*n;
      w=w*w;w/=dot(w,vec3(1.));
      vec3 shadeUV=wp;
      vec3 wash=texture2D(uSurface,wp.xz*.000884+wp.y*vec2(.00071,.00039),.45).rgb-.5;
      shadeUV.y+=.154*wp.x-.091*wp.z+4.3*wash.b;
      vec2 seamUV=vec2(.00141*wp.x+.00109*wp.z,.00239*shadeUV.y);
      vec3 veins=texture2D(uSurface,seamUV+wash.rg*.067,.58).rgb-.5;
      // The larger sheet runs through the whole wall and breaks up the
      // repetition of the small fracture map without a hard fade in LOD.
      // Cover the ground travelled between frames as well as the current
      // pixel. A stationary camera gets the sharp original mip levels.
      // Project the lens displacement along the viewing ray onto the
      // local tangent plane. Integrate along that motion instead of
      // spreading the entire normal map across the same circular radius.
      vec3 move=uTread.xyz+dist*uSweep;
      float tilt=dot(ray,n);
      move-=ray*(dot(n,move)*tilt/max(.012,tilt*tilt));
      move*=min(1.,.213/max(.0001,length(move)));
      float pixel=max(.0004,dist*uTread.w);
      float travel=length(move);
      float stride=travel/pixel;
      float bias=min(3.2,.5*log2(1.+stride*stride*2.76));
      vec3 small=vec3(.076,.109,.076);
      vec4 ledge=strata(shadeUV*vec3(.0112,.0227,.0112),w,.54+.14*bias);
      vec3 axis=move;
      axis.y+=.154*axis.x-.091*axis.z;
      axis*=.505*smoothstep(.19,.94,stride)*(1.-smoothstep(62.,95.,dist));
      vec4 rock=strata((shadeUV-axis)*small,w,.72+bias);
      if(stride>.19&&dist<97.){
        vec4 front=strata((shadeUV+axis)*small,w,.72+bias);
        rock=mix(rock,front,.5);
      }
      vec3 variation=texture2D(uSurface,wp.xz*.00117+wp.y*vec2(.00062,-.00176),.62).rgb-.5;
      float shift=variation.g-.53*variation.r+.52*wash.b+.21*veins.b;
      float detail=1.-smoothstep(19.,147.,dist);
      float red=step(.038,vColor.b);
      float path=step(36.5,vMat);
      float debris=clamp(vColor.g+.24*rock.w+.21*ledge.w,0.,1.);
      vec3 bent=normalize(n+ledge.xyz*.72+rock.xyz*(.54+detail*.43));
      float face=max(0.,dot(uSun,bent))*(1.-uWeather.x*.87);
      float sky=mix(1.,vColor.r,.935);
      float seam=ledge.w*.63+rock.w*.77;
      float dark=smoothstep(-.38,.03,min(ledge.w,rock.w));
      float warmth=clamp(.52+.72*ledge.w+shift*1.25+.45*rock.w,0.,1.);
      vec3 granite=mix(vec3(.256,.252,.227),vec3(.676,.643,.566),warmth);
      vec3 clay=mix(vec3(.381,.207,.139),vec3(.781,.499,.335),warmth);
      vec3 stone=mix(granite,clay,red);
      float cap=smoothstep(-.12,.31,.88*wash.b+1.36*veins.r+.49*veins.g);
      stone*=mix(vec3(.77,.785,.785),vec3(1.11,1.06,1.032),cap);
      float scree=smoothstep(.31,.878,n.y+.29*ledge.w+.22*shift+.31*wash.b);
      vec3 soil=mix(vec3(.246,.325,.185),vec3(.531,.490,.298),clamp(.49+1.81*shift+.5*seam,0.,1.));
      float heath=(1.-smoothstep(281.,712.,vPos.y-127.*shift))*scree;
      float stain=smoothstep(.085,.27,wash.g+.54*variation.r+.43*veins.b);
      stone=mix(stone,soil,max(heath,stain*.46));
      stone*=1.-.19*smoothstep(.02,.22,veins.r-.52*veins.g-.39*wash.b);
      stone*=.85+seam*.48+.21*dark+variation.b*.17;
      vec3 ochre=mix(vec3(.676,.536,.365),vec3(.705,.419,.244),red);
      vec3 wear=ochre*mix(1.14,.74,smoothstep(.04,.71,debris));
      vec2 pitch=vec2(.413,.387);
      vec4 sand=texture2D(uSurface,(wp.xz-axis.xz)*pitch,.68+bias);
      if(path>.5&&stride>.19&&dist<97.)sand=mix(sand,texture2D(uSurface,(wp.xz+axis.xz)*pitch,.68+bias),.5);
      float chalk=(sand.a-.5)*(.44+debris*.34)+.21*(sand.r-.5);
      wear*=1.+seam*.31+detail*chalk;
      // The rim of loose aggregate meets the stone at the outer lip.
      float tread=path*(1.-smoothstep(.59,1.,debris));
      vec3 pigment=mix(stone,wear,tread);
      pigment*=1.-uWeather.z*(.19+.14*tread);
      vec3 sunlit=sunColor*(.12+.66*uLight)*vis*mix(face,diff,tread*.53);
      vec3 ambient=skyFill*sky;
      ambient*=.94+.176*bent.y;
      c=pigment*(ambient+sunlit*(.36+.64*sky));
      c+=vec3(.014,.021,.033)*(1.-uLight);
    }else
`;
