// UVs originate on the Blender panels. A window stays attached to the same
// room at every camera angle, world coordinate and level of detail.
export const exteriorVertex=`
attribute vec4 aPoint,aFace,aColor;
attribute vec2 aUv;
#ifdef FACADE_ARRAY
uniform vec4 uSites[64];
#else
attribute vec4 aRoot,aShape,aPaint,aBand;
#endif
uniform mat4 uView,uSunMat;
uniform vec3 uOrigin;
varying highp vec3 vWorld;
varying highp vec4 vShadow,vPane;
varying mediump vec3 vNormal;
varying mediump vec4 vTone;
varying mediump vec3 vRoom;
void main(){
  float ink=aColor.a;
  #ifdef FACADE_ARRAY
  int k=int(floor(ink*.25))*4;
  ink=mod(ink,4.);
  vec4 aRoot=uSites[k],aShape=uSites[k+1],aPaint=uSites[k+2],aBand=uSites[k+3];
  #endif
  mat2 yaw=mat2(aShape.x,aShape.y,-aShape.y,aShape.x);
  vec3 p=aPoint.xyz;
  if(aPaint.w<-.5){
    // Movable bays stop short of the doorway and the outer wall returns.
    vec2 f=clamp((abs(p.xz)-vec2(1.3,0.))/vec2(5.36,4.5),0.,1.);
    vRoom=vec3(p.xz,1.);
    p.xz+=sign(p.xz)*f*vec2(7.,6.)*(aShape.zw-1.);
  }else{
    vRoom=vec3(0.);
    p.xz*=aShape.zw;
  }
  p.xz=yaw*p.xz;
  p.y+=aPoint.w*aRoot.w;
  vec3 n=aFace.xyz;
  n.xz=yaw*(n.xz/aShape.zw);
  vNormal=normalize(n);
  vec3 pigment=ink<.5?vec3(1.):ink<1.5?aPaint.rgb:aBand.rgb;
  vTone=vec4(pigment*(aColor.rgb/255.),aFace.w);
  float rows=aFace.w>1.5&&aFace.w<3.5?max(1.,aPaint.w):1.;
  vPane=vec4(aUv*vec2(1.,rows),aBand.w,p.y);
  vWorld=p+aRoot.xyz;
  vShadow=uSunMat*vec4(vWorld,1.);
  gl_Position=uView*vec4(p+(aRoot.xyz-uOrigin),1.);
}`;

export const facadeUniforms=`
precision highp float;
varying highp vec3 vWorld;
varying highp vec4 vShadow,vPane;
varying mediump vec3 vNormal;
varying mediump vec4 vTone;
varying mediump vec3 vRoom;
uniform vec3 uEye,uSun,uExteriorPlane;
uniform float uShadows,uFogDensity,uShadowSize,uLight,uDusk;
uniform vec4 uStreet[4],uHead;
uniform float uHeadY;
uniform sampler2D uDepth,uSurface;`;

export const facadeLight=`
// When a joint becomes narrower than a pixel, integrate the coverage
// instead of flashing between mortar and paint on successive frames.
float joint(float p,float gap,float blur){
  float a=abs(fract(p+.5)-.5);
  float m=1.-smoothstep(max(0.,gap-blur),gap+blur,a);
  return mix(m,2.*gap,smoothstep(.025,.24,blur));
}
vec3 glazing(vec3 base,vec3 ray,vec3 n,float kind,float span,float visible){
  vec3 refl=reflect(ray,n);
  float view=clamp(-dot(n,ray),.001,1.);
  vec2 cell=floor(vPane.xy),where=fract(vPane.xy);
  float seed=floor(vPane.z+.5);
  float id=hash(cell+vec2(seed,seed*.07));
  float warm=hash(cell+seed*.108+1.1);
  float dissolve=smoothstep(.08,.28,span);
  float detail=1.-smoothstep(.018,.09,span);
  float facing=pow(1.-view,3.);
  vec3 sky=mix(horizon(),zenith(),clamp(refl.y+.15,0.,1.));
  float skyline=smoothstep(.068,.23,refl.y);
  vec3 reflected=mix(mix(vec3(.10,.116,.14),horizon()*.47,uLight),sky,skyline);
  // Intersect the view ray with a shallow room behind each pane. Signed
  // distances to the side, floor and ceiling give four different returns.
  vec2 along=vec2(dot(ray.xz,vec2(n.z,-n.x))*.76,ray.y*.60);
  vec2 hit=(mix(vec2(0.),vec2(1.),step(vec2(0.),along))-where)
           /(sign(along+.00001)*max(abs(along),vec2(.0002))+.000001);
  float back=(.63+.64*id)/view;
  float end=min(back,min(hit.x,hit.y));
  vec2 wall=where+along*end;
  float shade=hit.x<min(back,hit.y)?.58:hit.y<back?(along.y>0.?.85:.45):.72;
  float frame=max(joint(vPane.x,.021,span),joint(vPane.y,.032,.7*span));
  float ceiling=1.-smoothstep(.021+span,.046+span,abs(wall.y-.859));
  float lamp=ceiling*(1.-smoothstep(.24,.38,abs(wall.x-.5)))*step(back,min(hit.x,hit.y));
  float curtain=smoothstep(.63,.69,where.y-id*.36);
  float folds=sin(wall.x*34.+id*32.);
  float slats=joint(where.y*19.,.12,span*19.);
  float shadeScreen=mix(1.,shade,detail);
  vec3 glow=mix(vec3(.94,.56,.282),vec3(1.,.892,.639),warm);
  if(warm<.17)glow=vec3(.59,.827,.92);
  float offices=kind<2.5?.29:.44;
  float on=mix(step(1.-offices,id),offices,dissolve)*(1.-uLight*.85);
  if(kind>3.5&&kind<4.5)on=max(on,.51*(1.-uLight));
  vec3 dark=base*(.70+.29*id*(1.-dissolve))+.018;
  vec3 room=mix(dark,glow,on);
  room*=shadeScreen*(1.-curtain*(.13+.19*slats)*detail);
  room+=(.032*folds*curtain+lamp*(.045+.82*on)*smoothstep(.35,.54,id))*detail*glow;
  vec3 glass=mix(room,reflected,.15+.52*facing+.13*skyline*uLight);
  glass+=.155*visible*pow(max(0.,dot(refl,uSun)),34.)*(1.-uWeather.x);
  if(kind<3.5){
    float spandrel=joint(vPane.y,kind<2.5?.084:.137,span);
    glass=mix(glass,.51*base+.093*reflected,spandrel);
  }
  return mix(glass,mix(base*.41,base*1.21,mix(.43,step(.5,where.x),detail))*.79,frame*.85);
}
void main(){
  if(dot(vec3(vWorld.xz,1.),uExteriorPlane)>0.)discard;
  vec3 delta=vWorld-uEye;
  float dist=length(delta);
  vec3 ray=delta/max(.001,dist);
  vec3 n=normalize(gl_FrontFacing?vNormal:-vNormal);
  float incidence=max(.16,-dot(n,ray));
  float span=(.00043*dist+.001)/incidence;
  float kind=vTone.w;
  float sun=max(0.,dot(n,uSun));
  float vis=dist<96.?mix(shadow(n),1.,uWeather.x*.90):1.;
  vec3 key=mix(vec3(1.,.98,.906),vec3(1.,.73,.5),uDusk);
  vec3 ambient=mix(vec3(.66,.765,.90),vec3(.77,.68,.81),uDusk);
  ambient=mix(ambient,vec3(.65,.722,.775),uWeather.x);
  vec3 moon=vec3(.56,.66,.80)*(.74+.26*max(0.,n.y));
  ambient=ambient*(.79+.21*n.y)+vec3(.19,.118,.064)*max(0.,.45-n.y);
  vec3 light=mix(moon,ambient,uLight)+key*sun*vis*(.12+.66*uLight)*(1.-uWeather.x*.87);
  vec3 c=vTone.rgb*light+vec3(.014,.021,.033)*(1.-uLight);
  if(kind>1.5&&kind<5.5){
    c=glazing(c,ray,n,kind,span,vis);
  }else if(kind>5.5&&kind<6.5){
    c=mix(c,vTone.rgb*1.19,.37+.58*(1.-uLight));
  }else if(kind>.5&&kind<14.5&&dist<184.){
    vec2 uv=abs(n.y)>.55?vWorld.xz:vec2(dot(vWorld.xz,vec2(n.z,-n.x)),vWorld.y);
    vec3 grit=texture2D(uSurface,uv*.254,.51).rgb-.5;
    vec3 patina=texture2D(uSurface,uv*.042).rgb-.5;
    float wear=grit.r*.18+patina.g*.16+patina.r*.12;
    if(kind>6.5){
      if(kind<8.5){
        // Rolling shutters and the shallower joints in lap siding.
        float metal=kind<7.5?1.:0.;
        float pitch=mix(4.15,7.1,metal),gap=joint(uv.y*pitch,.051,span*pitch);
        wear+=.085*sin(uv.y*pitch*6.283)*(1.-smoothstep(.01,.043,span))-gap*(.31+.28*metal);
      }else if(kind<9.5){
        wear+=.117*cos(uv.x*24.)*(1.-smoothstep(.02,.079,span))-joint(uv.x*3.82,.053,span*3.82)*.21;
      }else if(kind<13.5){
        float brick=step(12.5,kind),roof=1.-step(11.5,kind);
        vec2 count=mix(vec2(1.39,3.54),vec2(2.55,5.88),brick);
        count=mix(count,vec2(3.92,2.77),roof);
        vec2 q=uv*count;
        q.x+=.5*mod(floor(q.y),2.);
        float jointLine=max(joint(q.x,.035,span*count.x),joint(q.y,.059,span*count.y));
        wear+=mix(-.335,.29,brick)*jointLine;
        wear+=(hash(floor(q))-.5)*.19*(1.-smoothstep(.02,.065,span));
      }else wear+=(.067*sin(uv.x*28.+patina.b*12.))*(1.-smoothstep(.011,.047,span));
    }
    c*=1.+wear*(1.-smoothstep(72.,184.,dist));
  }
  if(vRoom.z>.5&&vPane.w<3.34&&kind>14.5){
    vec2 q=vRoom.xy;
    vec2 lamp=vec2(abs(q.x)-3.32,abs(q.y+.48)-2.49);
    float height=clamp(vPane.w/3.3,0.,1.);
    float pool=1./(1.+dot(lamp,lamp)*(.23+.17*height));
    float window=smoothstep(1.5,5.99,q.y)*(.125+.43*uLight);
    float shade=smoothstep(0.,.78,min(6.78-abs(q.x),5.81-abs(q.y)));
    float falloff=.59+.11*shade+.157*height;
    vec3 inside=vTone.rgb*vec3(1.,.873,.718)*(falloff+.30*pool);
    inside*=1.+(texture2D(uSurface,vWorld.xz*.32).r-.5)*.135;
    inside*=.89+.11*smoothstep(.05,.87,vPane.w);
    if(kind>15.5&&kind<16.5){
      vec2 paving=q*.90;
      float scheme=mod(floor(vPane.z+.5),3.);
      if(scheme<.5)paving=vec2(q.x*.62,q.y*3.2);
      if(scheme>1.5)paving=mat2(.83,-.83,.83,.83)*q;
      float edge=1.-smoothstep(.009,.037,min(abs(fract(paving)-.5).x,abs(fract(paving)-.5).y));
      if(scheme<.5){
        inside*=vec3(.88,.691,.512)*(.91+.155*hash(floor(paving)));
      }else if(scheme>1.5){
        float checker=mod(floor(paving.x+.5)+floor(paving.y+.5),2.);
        inside*=mix(vec3(.76,.835,.824),vec3(1.23,1.13,1.07),checker);
      }
      float edgeInk=1.-smoothstep(5.1,5.24,max(abs(q.x)*.838,abs(q.y)));
      inside*=.78+.22*edgeInk;
      inside*=.86+.15*shade-.117*edge*(1.-smoothstep(.003,.018,span));
      inside+=vec3(.139,.111,.067)*pool*pool;
    }
    c=mix(inside,c,window);
  }
  c*=.77+.23*smoothstep(-.2,1.34,vPane.w);
  c*=1.-.097*uWeather.z;
  if(dist<99.){
    float amount=0.;
    for(int i=0;i<4;i++){
      vec3 d=uStreet[i].xyz-vWorld;
      float r=clamp(d.y*1.48+2.8,1.,23.);
      float inside=max(0.,1.-dot(d.xz,d.xz)/(r*r));
      amount+=inside*inside*smoothstep(0.,3.,d.y)*(1.-smoothstep(13.,16.,d.y))*uStreet[i].w;
    }
    c+=(.15+vTone.rgb*.42)*vec3(1.,.88,.66)*min(1.,amount)*max(1.-uLight,uWeather.y*.42);
    if(uHead.w>.01){
      vec2 d=vWorld.xz-uHead.xy,dir=vec2(sin(uHead.z),-cos(uHead.z));
      float ahead=dot(d,dir),side=abs(dot(d,vec2(-dir.y,dir.x)));
      float beam=1.-smoothstep(.85+ahead*.11,1.8+ahead*.29,side);
      c+=vTone.rgb*vec3(.72,.66,.52)*beam*uHead.w*smoothstep(1.2,2.5,ahead)*(1.-smoothstep(13.,49.,ahead))*(1.-smoothstep(1.1,3.3,vWorld.y-uHeadY));
    }
  }
  float fog=(1.-exp(-dist*uFogDensity*(1.+.56*uDusk)))*.91;
  fog+=(1.-exp(-dist*.004))*(.09+.24*uDusk)*(1.-uWeather.x)*(1.-fog);
  c=mix(c+uWeather.w*vec3(.135,.164,.196),fogCol(ray),fog);
  vec3 excess=max(c-.79,0.);
  gl_FragColor=vec4(min(c,vec3(.79))+excess/(1.+4.4*excess),1.);
}`;
