// An occupied car can move several metres between street shadow updates.
// Keep its depth in a separate 256 px tile on the same texture. Heading,
// doors, tilt, steering, damage and the direction of light affect the
// silhouette. Translation alone only moves the lookup into this tile.
const zoom=12,xyScale=46,zScale=325;
export function followProjection(){
  const tile=new Float32Array(16),offset=new Float32Array(4);
  const projection={tile,offset,redraw:false};
  let shape=null,damage=null,angles=null;
  return (sun,x,y,z,model,pose)=>{
    for(let i=0;i<3;i++){
      offset[i]=.5+.5*(sun[i]*x+sun[i+4]*y+sun[i+8]*z+sun[i+12]);
    }
    offset[3]=.8;
    // One tile texel is about 3 cm. A daylight drift of 0.001 radians
    // moves the end of a 6 m truck by only a tenth of a texel.
    let redraw=model!==shape||model.crush!==damage||!angles||
      pose.some((a,i)=>Math.abs(a-angles[i])>.001);
    for(let j=0;j<12&&!redraw;j+=4){
      if(Math.abs(tile[j]-sun[j]*zoom)*xyScale>.001*zoom||
         Math.abs(tile[j+1]-sun[j+1]*zoom)*xyScale>.001*zoom||
         Math.abs(tile[j+2]-sun[j+2])*zScale>.001)redraw=true;
    }
    if(redraw){
      shape=model;damage=model.crush;angles=pose;
      tile.set(sun);
      for(let i=0;i<12;i+=4){tile[i]*=zoom;tile[i+1]*=zoom}
      tile[12]=0;tile[13]=0;tile[14]=0;
    }
    projection.redraw=redraw;
    return projection;
  };
}
export const movingShadow=`
uniform highp vec4 uMoving;
float readPacked(vec2 uv){return dot(texture2D(uDepth,uv).rgb,vec3(1.,1./255.,1./65025.));}
float depthRead(vec2 uv){return readPacked(uv*vec2(uMoving.w,1.));}
float movingSun(vec3 q,float slope,bool person){
 if(uMoving.z<0.)return 1.;
 vec2 local=(q.xy-uMoving.xy)*${zoom}.+.5;
 if(min(local.x,local.y)<.01||max(local.x,local.y)>.99)return 1.;
 float size=.25*uShadowSize;
 vec2 unit=vec2(.2,.25)/size;
 vec2 pixel=local*size-.5,f=fract(pixel),uv=vec2(.8,0.)+(floor(pixel)+.5)*unit;
 vec4 z=vec4(readPacked(uv),readPacked(uv+vec2(unit.x,0.)),readPacked(uv+vec2(0.,unit.y)),readPacked(uv+unit));
 float w=person?.00014:.000046;
 float d=q.z-uMoving.z+.5-(person?.000285:clamp(.000073+.000051*slope,.000071,.00042));
 vec4 s=smoothstep(vec4(d-w),vec4(d+w),z);
 return mix(mix(s.x,s.y,f.x),mix(s.z,s.w,f.x),f.y);
}
`;
