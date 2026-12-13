import {streetReflection} from './street-reflection.js';

export function reflectionSubject(vehicles,eye){
  let best=null,score=45*45;
  for(const car of vehicles||[]){
    if(car.style==='boat'||car.style==='seaplane'||car.style==='plane')continue;
    const d=(car.x-eye[0])**2+(car.z-eye[2])**2;
    if(car.occupied&&d<65**2)return car;
    if(d<score){best=car;score=d}
  }
  return best;
}

// Share the illustration unit with stonework, court markings and the
// signs. A car never needs any of those maps in its paint or glass pass.
export function motorLight(gl,world,buildings,stream,heightAt){
  let map,texture,ready=false,active=false,inside=false;
  const capable=gl.getParameter(gl.MAX_TEXTURE_SIZE)>=512;
  function select(u,eye,paint){
    if(!ready||active===paint)return;
    active=paint;
    if(!paint){gl.uniform4f(u.uMotor,0,0,0,0);return}
    gl.uniform4f(u.uMotor,map.x-eye[0],map.y-eye[1],map.z-eye[2],inside?2:1);
  }
  function bind(u,eye){
    if(!ready)return;
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.uniform1i(u.uArtwork,3);
    select(u,eye,true);
    gl.activeTexture(gl.TEXTURE0);
  }
  function prepare(u,eye,vehicles,driver){
    const car=capable&&reflectionSubject(vehicles,eye);
    ready=!!car;inside=driver&&car?.occupied;
    if(!car)return;
    if(!map){
      map=streetReflection(world,buildings);
      texture=gl.createTexture();
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,map.width,map.height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    }
    const changed=map.collect(car.x,heightAt(car.x,car.z)+1.016+(car.y||0),car.z,stream);
    bind(u,eye);
    if(changed){
      gl.activeTexture(gl.TEXTURE3);
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,map.width,map.height,gl.RGBA,gl.UNSIGNED_BYTE,map.data);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.activeTexture(gl.TEXTURE0);
    }
  }
  return {prepare,bind,select,release(u){select(u,null,false)},
    dispose(){if(texture)gl.deleteTexture(texture);texture=null;map=null;ready=active=false}};
}

export const finishShader=`
uniform highp vec4 uMotor;

vec3 carriageSky(vec3 dir){
 float h=max(0.,dir.y);
 vec3 sky=mix(horizon(),zenith(),pow(h,.54));
 float alignment=max(dot(dir,uSun),0.);
 sky+=vec3(.209,.089,.045)*pow(alignment,5.)*(.12+uDusk);
 if(dir.y>.019){
   vec2 p=dir.xz/(h*.79+.105)*1.50+vec2(.65+uTime*.002,2.48);
   float vol=.63*noise(p)+.26*noise(p*2.13)+.11*noise(p*4.36);
   float cloud=smoothstep(.45,.69,vol)*smoothstep(.019,.109,h)*(1.-smoothstep(.64,1.,h));
   vec3 light=mix(vec3(.095,.14,.22),vec3(.96,.957,.934),uLight);
   light=mix(light,vec3(1.,.65,.54),uDusk*.66);
   sky=mix(sky,light,cloud*.74*(1.-.91*uWeather.x));
 }
 return sky;
}
float azimuth(vec3 dir){
 return atan(dir.z,dir.x+1.e-8)*.159154943+.5;
}

vec3 cityMirror(vec3 dir,vec3 local,float dist,float roughness){
 vec3 sky=carriageSky(dir);
 float light=uLight*(1.-.37*uWeather.x);
 vec3 road=vec3(.148,.146,.15)*(.42+.88*light);
 road=mix(road,vec3(.347,.361,.38)*(.24+.75*light),smoothstep(-.7,.0,dir.y));
 road=mix(road,sky,.392*uWeather.z);
 float ground=smoothstep(-.147,.012,dir.y);
 vec3 reflection=mix(road,sky,ground);
 float range=length(local);
 if(range>37.||dir.y<-.236)return reflection;
 vec3 offset=local/max(1.,range*.25);
 // Estimate the depth of a matching surface at three elevations and
 // use it to shift the reflection from the car centre to this panel.
 float u=azimuth(dir+offset*.047);
 vec3 inverseRange=texture2D(uArtwork,vec2(u,.015625),-12.).rgb;
 float strength=mix(inverseRange.r,inverseRange.g,smoothstep(.016,.151,dir.y));
 strength=mix(strength,inverseRange.b,smoothstep(.131,.451,dir.y));
 vec3 correct=normalize(dir+offset*clamp(strength*.2695,.007,.233));
 vec2 uv=vec2(azimuth(correct),clamp(.1875+.796875*correct.y,.07,.992));
 // Subpixel trim and window lights sweep across the coat even when
 // the camera follows the car. Blur along the projected angular travel.
 vec3 slip=uTread.xyz-dot(uTread.xyz,dir)*dir;
 vec3 sweep=slip*(strength*.2695)+uSweep;
 float spread=min(2.7,.50*log2(1.+dot(sweep,sweep)*12000.));
 vec4 tower=texture2D(uArtwork,uv,roughness+spread);
 vec3 face=tower.rgb*(vec3(.20,.241,.297)+vec3(.897,.848,.799)*light);
 face*=mix(vec3(1.),vec3(1.10,.927,.813),uDusk);
 float lamps=smoothstep(.79,.94,tower.r)*(1.-smoothstep(.54,.68,tower.b));
 face+=vec3(.79,.479,.21)*lamps*(1.-light);
 vec3 outLight=reflection*(1.-tower.a)+face;
 float amount=(1.-smoothstep(6.,37.,range))*smoothstep(-.182,-.029,dir.y);
 return mix(reflection,outLight,amount);
}

vec3 enamel(vec3 pigment,vec3 base,vec3 ray,vec3 n,float vis,float dist,vec3 sunColor,bool rim){
 vec3 dir=reflect(ray,n);
 float angle=clamp(dot(n,-ray),0.,1.);
 float fres=pow(1.-angle,4.1);
 float sky=smoothstep(-.11,.154,dir.y);
 vec3 reflected=cityMirror(dir,vScene-uMotor.xyz,dist,rim?.47:.712);
 float lit=max(dot(dir,uSun),0.);
 float glint=pow(lit,rim?138.:433.);
 float soft=pow(lit,44.);
 vec3 direct=vis*sunColor*max(.07,uLight)*(1.-.898*uWeather.x);
 float bright=max(pigment.r,max(pigment.g,pigment.b));
 float metal=rim?.76:.382;
 vec3 flake=mix(vec3(1.),pigment/max(.11,bright),metal);
 float coat=rim?.42:.107+.131*(1.-bright);
 coat+=.064*uWeather.z;
 coat=mix(coat,.643,fres);
 vec3 deep=base*(.666+.361*angle)*(1.-.16*coat);
 deep+=pigment*pow(max(0.,dot(n,uSun)),1.86)*direct*.216;
 vec3 color=mix(deep,reflected*flake,coat);
 color+=reflected*(.046+.085*sky+.089*fres);
 color+=direct*(glint*1.93+soft*(rim?.76:.37));
 color*=.74+.26*smoothstep(.021,.566,vScene.y-uMotor.y+1.016);
 return color;
}
`;
