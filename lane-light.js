// Local, eye-relative coordinates for all three installations. Use the same
// simulated transforms for reflections and contact shadows as for the mesh.
import {lanePosition,laneY,rack} from './bowling-alley.js';
import {covers} from './lane-finish.js';

const spots=rack();
const inks=covers.map(p=>[1,3,5].map(i=>parseInt(p[3].slice(i,i+2),16)/255));
export function alleyState(site,frame,buffer=new Float32Array(40)){
  const active=frame.sport?.lane?.id===site.id;
  const items=active?frame.sport.items:[];
  let n=0,ball=null,ink=inks[0],lift=0;
  for(const item of items){
    if(item.returned||item.name!=='Pin'&&item.name!=='HouseBall')continue;
    const [x,y,z]=lanePosition(site,[item.x,item.y,item.z]);
    if(item.name==='HouseBall'){
      ball=[x,y-laneY,z,item.blur||0];ink=inks[item.dye]||inks[0];
    }else if(n<10){
      const k=Math.sin(-item.spin||0),a=item.a-site.a-Math.PI;
      const i=4*n++;
      buffer[i]=x;buffer[i+1]=z;buffer[i+2]=k*Math.sin(a);buffer[i+3]=-k*Math.cos(a);
      if(k<.001)lift=Math.max(lift,y-laneY);
    }
  }
  // In free roam the centre lane also has its full rack.
  if(!active)for(const p of spots){
    buffer.set([p.x,-p.z,0,0],n*4);n++;
  }
  return {ball,ink,pins:buffer,n,lift};
}

export function installAlley(gl,u,site,eye,frame,pins){
  if(!site){gl.uniform4f(u.uAlley,0,0,0,0);return}
  const {ball,ink,pins:rows,n,lift}=alleyState(site,frame,pins);
  gl.uniform4f(u.uAlley,...lanePosition(site,eye),1);
  gl.uniform4f(u.uHallAxis,site.house.c,site.house.s,n,lift);
  gl.uniform4fv(u['uLanePins[0]'],rows);
  gl.uniform4f(u.uLaneBall,...(ball||[0,-2,0,0]));
  gl.uniform3fv(u.uLaneInk,ink);
}

// The ceiling, edges of the mural and two rows of wall lights are finite.
// Intersect their planes in the polished wood, blur with distance and angle,
// and limit the ten pin tests to the last few metres of the centre lane.
export const alleyLighting=`
uniform bool uUnderRoof;
uniform vec4 uAlley,uHallAxis,uLaneBall,uLanePins[10];
uniform vec3 uLaneInk;
vec3 hallVector(vec3 w){
  return vec3(dot(w.xz,uHallAxis.xy),w.y,dot(w.xz,vec2(-uHallAxis.y,uHallAxis.x)));
}
float repeatDist(float x,float pitch){
  return abs(x-pitch*floor(x/pitch+.5));
}
vec3 varnish(vec3 c,vec3 p,vec3 ray,float dist){
  vec2 uv=p.xz;
  float grain=texture2D(uSurface,uv*vec2(.84,.048),.58).r-.5;
  float look=max(.045,-ray.y);
  vec2 slope=ray.xz/look;
  float glaze=pow(1.-look,3.);
  vec2 roof=uv+slope*4.5285;
  float blur=.173+min(1.,.009*dist/look);
  float col=repeatDist(roof.x,2.56);
  float row=repeatDist(roof.y+9.584,3.184);
  float border=(1.-smoothstep(6.16,7.51,abs(roof.x)))*(1.-smoothstep(10.37,11.92,abs(roof.y+.032)));
  float lamps=(1.-smoothstep(.24-blur,.36+blur,col))*(1.-smoothstep(1.21-blur,1.55+blur,row));
  float trim=1.-smoothstep(.0,.12+.61*blur,abs(col-.797));
  float rear=(-7.59-uv.y)/min(-.001,slope.y);
  float side=(6.53-sign(slope.x)*uv.x)/max(.001,abs(slope.x));
  float h=min(side,rear)+.149;
  float back=step(rear,side);
  float x=uv.x+slope.x*rear;
  float zone=smoothstep(.11,.31,h)*(1.-smoothstep(4.32,5.38,h));
  float wall=(1.-back)*step(-12.5,uv.y+slope.y*side)*step(uv.y+slope.y*side,14.9);
  float cyan=(1.-smoothstep(.0,.79,abs(h-mix(1.77,2.30,back))))*zone;
  float pink=(1.-smoothstep(.0,.66,abs(h-mix(4.76,.97,back))))*zone;
  float signLight=(1.-smoothstep(.09,.83,abs(h-3.52)))*(1.-smoothstep(2.32,3.56,abs(x)));
  vec3 light=vec3(.014,.01,.023)*glaze;
  light+=border*(vec3(1.,.836,.752)*lamps+.42*vec3(.52,1.,.95)*trim)*(.24+.05*glaze);
  light+=(back+wall)*(vec3(.275,.823,.98)*cyan+vec3(1.,.33,.445)*pink)*.208;
  light+=back*vec3(1.,.857,.693)*(.32*signLight+.088*zone);
  float under=smoothstep(7.18,8.68,-uv.y);
  c*=vec3(.986,.991,1.)+grain*.112;
  c+=light*(1.-.85*under)*(.83+grain*.28);
  c*=1.-.35*under;
  // Surface shadows stay short even at a grazing view. Mirror the ball
  // and pin silhouettes against the floor, with softer edges at distance.
  float shade=0.;
  if(uLaneBall.y>-.1){
    vec3 gap=uLaneBall.xyz-vec3(uv.x,0.,uv.y);
    float drop=max(0.,gap.y-.108);
    float spread=.148+drop*.363;
    float d=length(gap.xz);
    shade+=.55*(1.-smoothstep(.039,spread,d))/(1.+drop*5.);
    vec3 view=ray*vec3(1.,-1.,1.);
    float t=dot(gap,view);
    float soft=.043+.022*dist*.16+drop*.09;
    float orb=1.-smoothstep(.089-soft,.121+soft,length(gap-t*view));
    c=mix(c,uLaneInk,.45*orb*step(0.,t)/(1.+drop));
  }
  if(abs(uv.x)<.535&&uv.y< -5.31){
    float shadow=0.,shine=0.,stripe=0.;
    float smudge=.023+.009*min(7.,dist);
    for(int i=0;i<10;i++){
      if(float(i)>=uHallAxis.z)break;
      vec4 pin=uLanePins[i];
      float tilted=dot(pin.zw,pin.zw);
      float lift=mix(uHallAxis.w,.056,smoothstep(.01,.6,tilted));
      vec2 rod=pin.zw*.381;
      vec2 gap=uv-pin.xy;
      vec2 b=gap-rod*clamp(dot(rod,gap)/max(.0001,dot(rod,rod)),.08,.85);
      float foot=1.-smoothstep(.019,.135+lift*.203,length(b));
      shadow=max(shadow,foot/(1.+lift*9.));
      vec2 segment=rod-slope*(.381*sqrt(max(0.,1.-tilted)));
      vec2 rel=gap+slope*lift;
      float k=clamp(dot(segment,rel)/max(.0001,dot(segment,segment)),0.,.975);
      float r=.059-.036*smoothstep(.34,.74,k)+.02*smoothstep(.74,.91,k);
      float body=1.-smoothstep(r-smudge,r+smudge,length(rel-k*segment));
      stripe=max(stripe,body*(1.-smoothstep(.045,.149,abs(k-.67))));
      shine=max(shine,body);
    }
    float weight=(1.-smoothstep(-6.64,-5.32,uv.y))*.42/(1.+uHallAxis.w);
    c=mix(c,vec3(1.,.971,.953),weight*shine);
    c-=vec3(0.,.61,.55)*stripe*weight;
    shade+=shadow*.62;
  }
  return c*(1.-min(.73,shade));
}
vec3 leagueLight(vec3 c,vec3 base,vec3 delta,vec3 normal,vec3 ray,float mat,float dist){
  vec3 p=hallVector(delta)+uAlley.xyz;
  if(!uUnderRoof&&(abs(p.x)>6.94||p.y< -.087||p.y>5.062||p.z< -12.64||p.z>14.86))return c;
  vec3 n=hallVector(normal),r=hallVector(ray);
  float lateral=abs(p.x);
  float deck=smoothstep(7.22,8.86,-p.z)*(1.-smoothstep(10.,10.87,-p.z));
  float key=clamp(.35+.68*dot(n,vec3(-.402,.816,.416)),0.,1.);
  float fill=clamp(.44+.56*dot(n,vec3(.622,.513,-.591)),0.,1.);
  float edge=1.-smoothstep(.011,.827,min(6.59-lateral,p.y-.067));
  float rim=pow(1.-clamp(dot(-r,n),0.,1.),3.);
  float wash=smoothstep(3.77,6.56,lateral);
  float spread=repeatDist(p.z+10.61,3.843);
  float bulb=wash/(1.+3.*spread*spread+3.*(p.y-3.32)*(p.y-3.32));
  float cove=wash/(1.+14.*(p.y-1.77)*(p.y-1.77));
  vec3 illum=vec3(.59,.501,.568)+vec3(.462,.413,.308)*key+vec3(.185,.232,.276)*fill;
  illum+=vec3(.019,.083,.094)*wash+vec3(.498,.181,.106)*bulb;
  float bounce=.028+.074*rim;
  vec3 lit=base*illum+vec3(.612,.489,.597)*bounce;
  lit+=vec3(.095,.224,.211)*cove+vec3(.382,.196,.134)*bulb;
  if(mat>3.5&&mat<4.5){
    lit=base*1.31+vec3(.087,.071,.068);
  }else if(abs(mat-197.)<.25){
    float seam=smoothstep(.473,.539,repeatDist(p.x,2.56));
    lit=varnish(base*vec3(.908,.927,.994)+vec3(.039,.051,.069),p,r,dist)*(1.-.204*seam);
  }else if(abs(mat-198.)<.25){
    float fade=1.-smoothstep(5.93,6.79,lateral);
    lit=base*(.771+.312*fade)+vec3(.083,.046,.031);
  }else{
    if(p.z< -7.18&&p.y<1.18){
      lit*=.659+.168*max(0.,n.y);
      lit+=base*vec3(.225,.286,.371)*max(0.,n.z)*deck;
    }
    if(mat<-.5){
      lit+=base*vec3(.081,.047,.026)+vec3(.015,.051,.073)*rim;
    }
    if(abs(mat-196.)<.24){
      lit=base*mix(vec3(.569,.643,.759),vec3(1.23,1.19,1.13),key);
      lit+=vec3(.107,.093,.115)*fill;
    }
    if(mat>.5&&mat<2.5){
      vec3 rfl=reflect(r,n);
      float gleam=smoothstep(.06,.83,rfl.y);
      lit=lit*.83+vec3(.152,.183,.216)*gleam+vec3(.17,.224,.211)*rim;
      lit+=vec3(.245,.201,.177)*pow(max(0.,dot(rfl,vec3(-.384,.825,.414))),18.);
    }
    if(p.z< -7.34&&p.z> -7.77&&p.y>2.31)
      lit+=vec3(.105,.128,.116)*(1.-smoothstep(.4,.67,abs(p.y-3.524)));
    lit*=1.-.157*edge;
  }
  float opening=(1.-smoothstep(2.64,2.9,lateral))*smoothstep(13.69,14.86,p.z);
  return uUnderRoof?lit:mix(lit,c,max(opening,smoothstep(14.604,14.84,p.z)));
}
`;

// A face-lit version for the software rasterizer. The lamp positions are
// fixed in room space, so the shading stays stable through nightfall.
const saturate=x=>Math.max(0,Math.min(1,x));
export function alleyFill(site,point,normal,back,mat,source){
  const [u,y,z]=lanePosition(site,point),x=Math.abs(u);
  if(x>6.815||y<.024||y>4.95||z< -12.56||z>14.54)return null;
  if(mat===4)return source.map(c=>c*1.19+17);
  if(mat===197)return [251,249,255];
  if(mat===198)return [255,252,253];
  const {c,s}=site.house,k=back?-1:1;
  const nx=k*(normal[0]*c+normal[2]*s),nz=k*(normal[2]*c-normal[0]*s),ny=k*normal[1];
  const key=saturate(.35+.68*(-.402*nx+.816*ny+.416*nz));
  const fill=saturate(.44+.56*(.622*nx+.513*ny-.591*nz));
  const edge=saturate(1-Math.min(6.59-x,y-.067)/.827);
  const wash=saturate((x-3.77)*.36);
  const d=z+10.61,h=y-3.32;
  const spread=d-3.843*Math.round(d/3.843);
  const bulb=wash/(1+3*spread*spread+3*h*h),cove=wash/(1+14*(y-1.77)**2);
  const power=mat===196?1:z< -7.18&&y<1.18?.72+.219*Math.max(nz,ny,0):1;
  const gain=(1-.15*edge)*power;
  const light=(mat===1||mat===2?13:0)+(mat<0||mat===196?11:0);
  return [
    (source[0]*(.59+.462*key+.185*fill+.019*wash+.498*bulb)+5+24*cove+97*bulb+light)*gain,
    (source[1]*(.501+.413*key+.232*fill+.083*wash+.181*bulb)+4+57*cove+50*bulb+light)*gain,
    (source[2]*(.568+.308*key+.276*fill+.094*wash+.106*bulb)+4+54*cove+34*bulb+light)*gain
  ];
}

export function laneContacts(site,frame,shadow){
  if(frame.sport?.lane?.id!==site.id)return;
  const y=site.baseY+laneY;
  for(const p of frame.sport.items){
    if(p.returned)continue;
    if(p.name==='HouseBall'){
      const h=Math.max(0,p.y-y-.108),r=.143+h*.21;
      for(let i=0;i<5;i++){
        const size=r*(.45+.182*i);
        shadow(p.x,p.z,size,size*1.04,0,(.186-.025*i)/(1+h*4),y-.016);
      }
    }else if(p.name==='Pin'){
      const k=Math.sin(-p.spin||0);
      const lift=Math.max(0,p.y-y-.056*k);
      for(let i=0;i<3;i++){
        const size=.054+i*.029;
        shadow(p.x+Math.sin(p.a)*.159*k,p.z-Math.cos(p.a)*.159*k,size,size+.012+.156*k,p.a,
          (.271-.081*i)/(1+lift*6),y-.015);
      }
    }
  }
}
