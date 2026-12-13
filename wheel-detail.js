// Wheels share the same spindle, measured in tire radii, on every car.
// Keep the inexpensive traffic wheels available if this optional kit
// cannot be loaded. Nothing in the first drive depends on the request.
import {studioMesh,panelShading} from './studio-mesh.js';

export const UPRIGHT=212;
export let wheelKit;
let request;
export function loadWheels(){
  return request??(request=import('./studio-wheels.js').then(({default:kit})=>{
    wheelKit=kit;
    return true;
  }).catch(()=>false));
}

const alloy={Turbine:'#899aad',Split:'#d0c4aa',Five:'#a8b4ba',Petal:'#b3b7c2'};

export function wheelUnit(g,rim,level){
  const key=level===2?'':'Road';
  for(const asset of [wheelKit['Corner'+key],wheelKit[rim+key]]){
    for(const part of studioMesh(asset)){
      for(const {ids,slot,corners,n} of panelShading(part)){
        const v=part.vertices,color=slot==='alloy'?alloy[rim]:asset.palette[slot];
        for(let i=1;i+1<ids.length;i++)
          g.tri(v[ids[0]],v[ids[i]],v[ids[i+1]],color,part.bone,n,[corners[0],corners[i],corners[i+1]]);
      }
    }
  }
  return g;
}

// Hysteresis prevents flicker when following another car near a boundary.
// A caliper or branch in a spoke has to cover several pixels to be legible.
export function wheelDetail(){
  const levels=new WeakMap();
  return (car,radius)=>{
    if(!wheelKit)return 0;
    const prior=levels.get(car)||0;
    const next=radius>=(prior===2?66:82)?2:radius>=(prior?13:17)?1:0;
    if(next!==prior)levels.set(car,next);
    return next;
  };
}

// uMount.x is the lateral offset of the hub. For the original traffic
// wheels the rest of uMount stays zero. The close-up mesh is instanced
// by supplying its side, longitudinal offset and radius as well.
export const wheelVertex=`
  if((aMat>22.5&&aMat<24.5)||abs(aMat-${UPRIGHT}.)<.1){
   if(uMount.w>0.){
    p=p*uMount.w;
    p.x=(uMount.x+p.x)*uMount.y;
    p.yz+=vec2(uWheel.w,uMount.z);
    // Mirroring X reverses the face winding too. The fragment shader
    // uses gl_FrontFacing, so reverse the other two normal axes here.
    n.yz*=uMount.y;
   }
   bool frontWheel=p.z<0.;
   float axle=uWheel.z*(frontWheel?-.59:.58);
   if(aMat<24.5){
    mat2 wheel=mat2(cos(uWheel.x),sin(uWheel.x),-sin(uWheel.x),cos(uWheel.x));
    vec2 center=vec2(uWheel.w,axle);
    p.yz=wheel*(p.yz-center)+center;
    n.yz=wheel*n.yz;
   }
   if(uMount.w>0.){
    bool rubber=aMat<23.5&&length(aPos.yz)>.71;
    vBind=rubber?vec4(aPos.yz*vec2(1.,uMount.y),-2.,aPos.x):
                 vec4((p.yz-vec2(uWheel.w,axle))/uMount.w,-1.,aPos.x);
   }
   if(frontWheel){
    mat2 turn=mat2(cos(uWheel.y),sin(uWheel.y),-sin(uWheel.y),cos(uWheel.y));
    vec2 hub=vec2(sign(p.x)*uMount.x,axle);
    p.xz=turn*(p.xz-hub)+hub;n.xz=turn*n.xz;
   }
  }
`;

// 16 rows hold four circular averages, 40 hold sidewall type and the
// remaining 8 hold four blade interval rows and padding. Reuse the portrait unit
// while drawing wheels. The people pass restores its atlas afterwards.
export function treadPixels(){
  const data=new Uint8Array(1024*64*4);
  for(const model of Object.values(wheelKit)){
    const {sweep,row}=model.meta;
    if(!sweep)continue;
    const b=atob(sweep),arcs=atob(model.meta.arcs);
    for(let x=0;x<1024;x++){
      const j=Math.min(x>>2,191)*4;
      const i=(16+row)*4096+x*4;
      for(let k=0;k<4;k++)data[i+k]=arcs.charCodeAt(j+k);
    }
    for(let y=row*4;y<row*4+4;y++)for(let x=0;x<1024;x++){
      const i=y*4096+x*4,j=Math.min(x>>2,191)*3;
      for(let k=0;k<3;k++)data[i+k]=b.charCodeAt(j+k);
    }
  }
  const mask=atob(wheelKit.Corner.meta.letters);
  for(let i=0;i<mask.length;i++){
    let q=mask.charCodeAt(i);
    for(let j=0;j<4;j++,q>>=2)data[20*4096+16*i+4*j+3]=(q&3)*85;
  }
  return data;
}

export function treadLight(gl){
  let texture;
  const capable=gl.getParameter(gl.MAX_TEXTURE_SIZE)>=1024;
  function bind(u){
    if(!capable)return false;
    gl.activeTexture(gl.TEXTURE4);
    if(!texture){
      texture=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1024,64,0,gl.RGBA,gl.UNSIGNED_BYTE,treadPixels());
      gl.generateMipmap(gl.TEXTURE_2D);
    }else gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.uniform1i(u.uPaint,4);
    gl.activeTexture(gl.TEXTURE0);
    return true;
  }
  return {bind,dispose(){if(texture)gl.deleteTexture(texture);texture=null}};
}

// Express the camera in the upright's coordinates. Undo yaw, slope
// and steering but leave the caliper in its physical position.
export function axleView(eye,v,y,pose,steer,fit){
  const dx=eye[0]-v.x,dz=eye[2]-v.z,angle=v.a||0,c=Math.cos(angle),s=Math.sin(angle);
  const b=Math.cos(pose.bank),d=Math.sin(pose.bank),p=Math.cos(pose.pitch),q=Math.sin(pose.pitch);
  const x=c*dx+s*dz,h=eye[1]-y,z=c*dz-s*dx,up=p*h+q*z;
  const u=x*b-d*up,w=z*p-q*h;
  const lift=(x*d+b*up-fit.r-.022)/fit.r;
  const cs=Math.cos(steer),sn=Math.sin(steer);
  return (side,axle)=>{
    // Use the same road transform to cull the wheel, including on a bank.
    const shift=side*(fit.w-.076),h0=fit.r+.022;
    const along=shift*b+h0*d,high=h0*b-shift*d;
    const back=high*q+axle*p;
    const cx=v.x+c*along-s*back,cy=y+p*high-q*axle,cz=v.z+s*along+c*back;
    const a=u-side*(fit.w-.076),t=w-axle;
    return axle<0?[side*(a*cs+t*sn)/fit.r,lift,(t*cs-a*sn)/fit.r,cx,cy,cz]:
      [side*a/fit.r,lift,t/fit.r,cx,cy,cz];
  };
}

export function wheelExposure(rim,speed,radius){
  const {spokes,row}=wheelKit[rim].meta;
  // A 1/60 s exposure sweeps a fraction of a repeating spoke interval.
  // Fold that bounded fraction into the row number.
  const sweep=Math.abs(speed)*spokes/(120*Math.PI*radius);
  return row+Math.min(.965,sweep/Math.sqrt(Math.sqrt(1+sweep**4)));
}

// Estimate time-integrated spoke light in the plane of the wheel face.
// Reproject at the shallower depth of the stationary caliper so the
// brake stays behind the sweep even at an oblique viewing angle.
export const wheelFragment=`
uniform highp vec4 uAxle,uWheel;
float bladeTime(vec2 blade,float phase,float width){
 float d=abs(fract(phase-blade.x+.5)-.5);
 float full=min(width,blade.y);
 float sum=.5*(width+blade.y);
 return clamp(sum-d,0.,full)+clamp(sum+d-1.,0.,full);
}
vec3 wheelFinish(vec3 c,vec3 n,vec3 ray,float dist,float vis,vec3 light){
 vec2 p=vBind.xy;
 float x=vBind.w;
 float exposure=uAxle.w<0.?0.:fract(uAxle.w);
 float blur=smoothstep(.019,.366,exposure);
 float daylight=.17+.83*uLight*(1.-.285*uWeather.x);
 float incidence=clamp(dot(n,-ray),0.,1.);
 float edge=1.-incidence;
 float sheen=pow(max(dot(reflect(ray,n),uSun),0.),16.)*vis;
 if(vBind.z< -1.5){
   // Diffuse carbon, a rolled bead, and highlights that broaden on wet rubber.
   float r=length(p);
   float top=.55+.45*n.y;
   float rib=1.-smoothstep(.0,.009,abs(r-.820));
   rib+=1.-smoothstep(.0,.007,abs(r-.912));
   float mould=0.;
   if(x>.345&&uAxle.w>=0.&&dist<6.&&exposure<.35){
     vec2 uv=vec2(.5-atan(p.y,p.x)*.159154943,(20.+clamp((r-.767)*200.,0.,40.))/64.);
     float gain=(1.-smoothstep(3.2,6.,dist))*(1.-smoothstep(.01,.35,exposure));
     float ink=texture2D(uPaint,uv,.27).a;
     float low=texture2D(uPaint,uv+vec2(.0007,.014),.27).a;
     mould=(.076*ink+.063*(ink-low))*gain;
   }
   float skin=(.019+.037*top+.065*edge*edge+(.017*edge+.024)*uWeather.z)*smoothstep(.78,.96,r);
   vec3 rubber=c+vec3(.94,.98,1.03)*daylight*(skin+mould+.013*rib);
   rubber+=light*daylight*sheen*(.056+.136*uWeather.z);
   return rubber;
 }
 float r=length(p);
 if(abs(vMat-23.)<.2){
   float ring=smoothstep(.302,.347,r)*(1.-smoothstep(.535,.577,r));
   c*=.54+.25*ring;
   c+=daylight*ring*(.025+.082*incidence+.074*sheen)*vec3(.99,.98,.93);
 }else if(abs(vMat-${UPRIGHT}.)<.2){
   c*=1.12;
   c+=daylight*vec3(.134,.071,.042)*(.14+edge*edge+.5*sheen);
 }else{
   c*=.62+.38*smoothstep(.155,.319,x);
 }
 if(exposure<.019||uAxle.x<.39||r>.754)return c;
 vec2 slope=(uAxle.yz-p)/max(.03,uAxle.x-x);
 vec2 face=p+slope*(.355-x);
 float ring=length(face);
 float amount=blur*(1.-smoothstep(.639,.70,ring))*smoothstep(.096,.241,ring);
 if(amount<.001)return c;
 float row=floor(uAxle.w);
 vec3 profile=texture2D(uPaint,vec2(ring,(row+.5)/16.),-12.).rgb;
 vec4 arcs=texture2D(uPaint,vec2(ring,(16.5+row)/64.),-12.);
 float branches=row<.5?5.:row<1.5?6.:row<2.5?11.:7.;
 float phase=(atan(face.y,face.x)-uWheel.x)*branches*.159154943+(branches>10.?.25:.5);
 float coverage=clamp((bladeTime(arcs.xy,phase,exposure)+bladeTime(arcs.zw,phase,exposure))/exposure,0.,1.);
 // Damp the part of the blade contrast that is narrower than a
 // frame. At a full turn average there is no residual to damp.
 coverage=mix(coverage,profile.b,.54*(1.-smoothstep(.1,.92,exposure)));
 // The light samples include the angular coverage of the stationary
 // pattern. Replace that component with the actual open time.
 float reflection=clamp(profile.r/max(.031,profile.b),.13,.93)*coverage;
 vec2 radial=face/max(.01,ring);
 float glint=pow(abs(dot(radial,vec2(.952,-.306))),8.);
 float band=pow(abs(dot(radial,vec2(.419,.908))),19.);
 vec3 metal=vec3(.643,.736,.817)+vec3(.491,.514,.563)*glint+vec3(.309,.268,.193)*band;
 vec3 alloy=reflection*metal;
 vec2 brake=p+slope*(.203-x);
 float h=length(brake);
 float angle=atan(brake.y,brake.x+.000001)-1.52996;
 float shape=(1.-smoothstep(.46,.487,abs(angle)))*
             smoothstep(.367,.382,h)*(1.-smoothstep(.608,.628,h));
 float lift=(1.-smoothstep(.378,.403,abs(angle)))*smoothstep(.437,.45,h)*(1.-smoothstep(.565,.586,h));
 float marks=(1.-smoothstep(.023,.039,abs(mod(angle+.195,.117)-.0585)))*
              (1.-smoothstep(.142,.189,abs(angle)))*(1.-smoothstep(.022,.042,abs(h-.511)));
 vec3 rotor=clamp(profile.g/max(.045,1.-profile.b),.033,.75)*vec3(.417,.456,.534)*(.8+.37*band);
 vec3 piston=mix(vec3(.49,.144,.091),vec3(.84,.223,.148),lift);
 piston=mix(piston,vec3(.963,.831,.679),marks);
 vec3 integrated=(alloy+mix(rotor,piston,shape)*(1.-coverage))*daylight;
 return mix(c,integrated,amount);
}
`;
