// Work in metres relative to the aircraft, even at the island end of
// the map. The ceiling lamps, window pools and seated cast share a rig.
const lights=new WeakMap();
export function ternRig(v){
  let rig=lights.get(v);
  if(!rig){
    const cb=Math.cos(v.bank),sb=Math.sin(v.bank),cp=Math.cos(v.pitch),sp=Math.sin(v.pitch);
    const c=Math.cos(v.a),s=Math.sin(v.a);
    function fromWorld(x,y,z){
      const u=x*c+z*s,d=z*c-x*s,h=y*cp+d*sp;
      return [u*cb-h*sb,h*cb+u*sb,d*cp-y*sp];
    }
    rig={tern:true,x:v.x,z:v.z,floor:v.y,bank:v.bank,pitch:v.pitch,c,s,
      fromWorld,offset:z=>[-s*cp*z,-sp*z,c*cp*z]};
    lights.set(v,rig);
  }
  return rig;
}
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
export function ternFill(rig,p,n,daylight){
  const [x,y,z]=rig.fromWorld(p[0]-rig.x,p[1]-rig.floor-2.53,p[2]-rig.z);
  const [nx,ny]=rig.fromWorld(...n),h=y+.918,ax=Math.abs(x);
  const weight=smooth((1.32-ax)/.066)*smooth((5.73-Math.abs(z+.5))/.03)*
    smooth((h+.03)/.024)*smooth((2.209-h)/.068);
  if(!weight)return null;
  const lamp=2.055-h,gap=.38-ax;
  const inv=1/Math.sqrt(lamp*lamp+gap*gap+.22);
  const sky=daylight*(.06+.28*ax)*(.64+.36*Math.sign(x)*nx)*smooth((h-.31)/.5);
  const light=(.52+.48*Math.max(0,(lamp*ny+Math.sign(x)*nx*gap)*inv))*inv;
  const floor=1-.35*smooth((Math.abs(x+.297)-.17)/.19)*(1-smooth((h+.02)/.38));
  return {weight,power:floor*(.509+.07*daylight+.27*light+sky+.076*ny)};
}

// uAisle.xy points across the fuselage. Z and W are bank and pitch.
// Unlike a bus, the direction of the sun relative to each overhead panel
// therefore changes on all three axes.
export const ternShader=`
mat3 planeBasis(){
  float cb=cos(uAisle.z),sb=sin(uAisle.z),cp=cos(uAisle.w),sp=sin(uAisle.w);
  float c=uAisle.x,s=uAisle.y;
  return mat3(c*cb+s*sb*sp,-sb*cp,s*cb-c*sb*sp,
              c*sb-s*cb*sp,cb*cp,s*sb+c*cb*sp,-s*cp,-sp,c*cp);
}
vec3 saloon(vec3 base,vec3 norm,vec3 ray,float dist){
  mat3 axes=planeBasis();
  vec3 p=(vScene-vec3(0.,2.53,0.))*axes;
  vec3 n=norm*axes,view=ray*axes,sun=uSun*axes;
  p.y+=2.53;
  float x=abs(p.x),z=abs(p.z+.5),h=p.y-1.612;
  if(x>1.29||h<-.018||h>2.19||z>5.22)return base;
  if(abs(vMat-4.)<.1)return vec3(1.46,1.29,1.04);
  vec3 reflected=reflect(view,n);
  float lit=uLight*(1.-uWeather.x*.54);
  float led=0.,sky=0.,rim=0.,gloss=0.;
  float along=clamp(p.z,-5.44,4.44)-p.z;
  for(int i=0;i<2;i++){
    float side=float(i)*2.-1.;
    vec3 toStrip=vec3(side*.367-p.x,3.675-p.y,along);
    float factor=inversesqrt(dot(toStrip,toStrip)+.24);
    led+=(.4+.6*max(0.,dot(n,toStrip)*factor))*factor;
    // A long soft reflection along tray lips, rails and armrests.
    float band=max(0.,1.-abs(toStrip.x*reflected.y-toStrip.y*reflected.x)*4.1);
    gloss+=band*band*smoothstep(.18,.73,reflected.y);
    vec3 toWindow=vec3(1.246*side-p.x,2.72-p.y,along);
    float q=inversesqrt(dot(toWindow,toWindow)+.21);
    sky+=(.19+.81*max(0.,dot(n,toWindow)*q))*q;
    rim+=pow(max(0.,dot(reflected,toWindow)*q),3.);
  }
  float periodic=.86+.14*cos(p.z*6.2831853);
  float edge=pow(1.-clamp(dot(n,-view),0.,1.),2.);
  vec3 key=mix(vec3(.636,.81,1.04),vec3(1.08,.672,.46),uDusk);
  vec3 warmth=vec3(1.,.912,.776);
  vec3 fill=mix(vec3(.267,.298,.347),vec3(.391,.424,.47),lit);
  fill+=min(led,2.09)*warmth*(.281-.088*lit);
  fill+=key*sky*lit*.271*periodic;
  fill+=vec3(.08,.069,.065)*n.y;
  // A soft-edged shaft can only reach this point through an actual
  // window. Leave the stipple free of screen-space or world-space noise.
  float dx=(1.23-p.x*sign(sun.x))/max(.018,abs(sun.x));
  vec2 hit=p.yz+sun.yz*dx;
  vec2 aperture=abs(vec2(hit.x-2.725,fract(hit.y+.5)-.5));
  float beam=(1.-smoothstep(.153,.312,aperture.x))*(1.-smoothstep(.135,.269,aperture.y));
  beam*=1.-smoothstep(4.15,4.52,abs(hit.y+.5)-.5);
  fill+=mix(vec3(1.,.95,.865),vec3(1.29,.79,.529),uDusk)*beam*lit*max(0.,dot(n,sun))*.55;
  float under=(1.-smoothstep(.012,.428,h))*smoothstep(.17,.33,abs(p.x+.297));
  float occlusion=1.-.39*under-.163*(1.-smoothstep(0.,.168,h));
  occlusion-=.21*(1.-smoothstep(.051,.314,abs(h-1.611)))*smoothstep(.492,.796,x);
  occlusion+=.231*smoothstep(1.913,2.1,h);
  float human=vMat<-.5?1.:0.;
  float skin=abs(vMat+28.)<.5?1.:0.;
  fill+=(.12*human+.072*edge)*vec3(1.,.925,.895);
  vec3 color=vColor*fill*occlusion;
  float satin=abs(vMat-1.)<.1?.19:abs(vMat-10.)<.1?.065:.012;
  color+=satin*(warmth*gloss+key*rim*lit);
  color+=skin*vec3(.057,.017,.013)*smoothstep(.1,.88,edge);
  color+=edge*(.031+.046*lit)*key;
  if(abs(vMat-8.)<.1||abs(vMat-10.)<.1||abs(vMat-12.)<.1){
    vec2 uv=abs(n.x)>abs(n.z)?p.zy:p.xy;
    if(abs(n.y)>.68)uv=p.xz;
    bool grain=abs(vMat-12.)<.1;
    vec2 scale=grain?vec2(2.86,.29):vec2(1.71,2.31);
    vec2 weave=texture2D(uSurface,uv*scale,.59).rg-.5;
    color*=1.+(weave.x+weave.y)*(grain?.21:.102)*(1.-smoothstep(1.,3.,dist));
  }
  return color;
}
`;
