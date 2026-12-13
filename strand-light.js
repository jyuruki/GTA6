import {duneField} from './strand.js';
import {watchField} from './watch-sites.js';

// Shaded sand uses no portrait textures. Borrow that sampler for the
// short beach pass to stay inside the WebGL 1 limit of eight units.
export function sandContacts(gl,watch){
  let texture;
  return {
    bind(u){
      gl.activeTexture(gl.TEXTURE4);
      if(!texture){
        texture=gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D,texture);
        const limit=gl.getParameter(gl.MAX_TEXTURE_SIZE);
        const scale=Math.min(2,limit/1024);
        const {width,height,map}=duneField(scale);
        const alpha=watch&&watchField(watch,scale).map;
        const data=new Uint8Array(map.length*2);
        for(let k=0;k<map.length;k++){
          data[k*2]=map[k];
          if(alpha)data[k*2+1]=alpha[k];
        }
        gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE_ALPHA,width,height,0,gl.LUMINANCE_ALPHA,gl.UNSIGNED_BYTE,data);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      }else gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.uniform1i(u.uPaint,4);
      gl.activeTexture(gl.TEXTURE0);
    },
    dispose(){if(texture)gl.deleteTexture(texture);texture=null}
  };
}

// The surface terminates in the same water pass as open sea. At a
// grazing angle the last depth units of sand and water can coincide.
// Blend to the identical sea colour before the two planes meet.
export const strandLight=`
   if(onBeach){
     vec2 p=vPos.xz-vec2(5700.,390.);
     vec3 broad=texture2D(uSurface,p*.00182,.58).rgb-.5;
     vec3 beds=texture2D(uSurface,p*.0161+broad.rb*.115,.61).rgb-.5;
     vec2 toe=p*.1785714+broad.rg*.45+beds.br*.094;
     vec3 move=uTread.xyz+dist*uSweep;
     float tilt=dot(ray,n);
     move-=ray*(dot(n,move)*tilt/max(.019,tilt*tilt));
     move*=min(1.,.142/max(.0001,length(move)));
     float stride=length(move)/max(.0004,dist*uTread.w);
     float bias=min(3.8,.5*log2(1.+stride*stride*2.18));
     vec2 stepUV=move.xz*.0848*smoothstep(.19,.94,stride)*(1.-smoothstep(29.,47.,dist));
     vec3 sheet=texture2D(uArtwork,toe-stepUV,.65+bias).rgb-.5;
     if(stride>.19&&dist<47.)sheet=mix(sheet,texture2D(uArtwork,toe+stepUV,.65+bias).rgb-.5,.5);
     // A second wind direction varies the grain. Narrow the contrast
     // toward the horizon where the long repeats dominate the image.
     mat2 crosswind=mat2(.842,.539,-.539,.842);
     vec3 dust=texture2D(uArtwork,crosswind*p*.1382+beds.rg*.241,.82+bias).rgb-.5;
     dust.gb=dust.gb*crosswind;
     sheet=mix(sheet,dust,clamp(.416+1.64*beds.r,.12,.84));
     float spread=1.-smoothstep(22.,104.,dist);
     float fleck=texture2D(uSurface,p*.814,.7+bias).a-.5;
     float close=1.-smoothstep(4.,19.,dist);
     float warm=clamp(vCoat.g+.41*beds.r+.39*broad.r+.12*broad.b,0.,1.);
     float oats=smoothstep(.27,1.1,vCoat.r+.67*beds.r+.81*sheet.r+.119*fleck);
     float trail=clamp(2.*vCoat.b-1.+.21*beds.g,0.,1.);
     float seam=smoothstep(0.,1.,1.-vCoat.b*2.+.34*beds.r+.11*sheet.r);
     float ebb=1.-smoothstep(-.42,.027,vPos.y+.049*beds.b+.062*broad.b);
     vec3 sand=mix(vec3(.851,.776,.622),vec3(.755,.613,.458),warm);
     sand=mix(sand,vec3(.441,.389,.227),oats*.72);
     sand=mix(sand,vec3(.735,.571,.398),trail*.53);
     sand*=1.+sheet.r*(.087+.72*spread)+.243*fleck*close+.131*beds.r+.021*beds.b+.122*broad.r;
     sand=mix(sand,vec3(.416,.519,.367)*(1.+beds.r*.23+sheet.r*.39),seam);
     sand*=1.-.25*uWeather.z;
     sand=mix(sand,sand*vec3(.641,.66,.655),ebb);
     vec3 bent=normalize(n+vec3(sheet.g,0.,sheet.b)*(.27+.52*spread-.34*ebb));
     float sunFace=max(0.,dot(bent,uSun))*(1.-uWeather.x*.87);
     float east=step(5784.,vPos.x);
     vec2 mark=(vPos.xz-vec2(5640.+160.*east,-128.)+.052*sheet.gb+.123*beds.rg)/vec2(128.,1024.);
     vec2 marks=texture2D(uPaint,mark,.098+bias*.29).ra;
     float contact=mix(marks.r,marks.g,east);
     float shadowing=(1.-.19*oats)*(1.-contact*.537);
     sand*=mix(vec3(1.),mix(vec3(.806,.88,.668),vec3(.84,.92,1.04),east),contact);
     c=sand*shadowing*(skyFill*.91+sunColor*sunFace*vis*(.13+.57*uLight));
     c+=vec3(.014,.021,.033)*(1.-uLight);
     if(ebb>0.){
       vec3 reflected=reflect(ray,bent);
       vec3 pool=mix(horizon(),zenith(),sqrt(clamp(reflected.y,0.,1.)));
       float grazing=pow(1.-clamp(dot(bent,-ray),0.,1.),3.);
       c=mix(c,pool,ebb*(.051+.39*grazing)*vis);
       c+=sunColor*pow(max(0.,dot(reflected,uSun)),168.)*.48*vis*ebb*uLight;
     }
     if(swimmingEdge){
       // A slow bore runs up the beach. Leave thinner broken lace
       // behind the leading lip with a second cross-flowing sample.
       float time=uTime*uWater.z;
       vec3 tide=texture2D(uWaves,p*.057-vec2(.094,.011)*time,.89).rgb-.5;
       vec3 lace=texture2D(uWaves,p*.27+vec2(.075,.017)*time+tide.gb*.147,.76+bias*.61).rgb-.5;
       float front=sin(time*.884+p.y*.072+2.36*broad.r+.89*tide.b);
       float reach=2.42+1.267*front+.6*sin(time*1.227+.148*p.y+2.9*beds.b);
       float bank=(vPos.y+.62)/.056;
       float distanceToLip=bank-reach-.78*tide.b-.362*lace.g;
       float blur=.047+min(.39,dist*uTread.w*1.25);
       float foamCover=1.-smoothstep(-blur,blur,distanceToLip);
       float soak=1.-smoothstep(.04,1.9,distanceToLip);
       float tongue=smoothstep(0.,1.,bank);
       float plume=1.-smoothstep(.044,.77,abs(distanceToLip+.174+.23*lace.b));
       // Keep the bubble lattice continuous across fragments. Warp it
       // with the broad tide only. The faster lace controls brightness.
       vec2 veil=p*vec2(.126,.155)+vec2(.021,-.0042)*time+.017*tide.rg;
       float bubbles=texture2D(uArtwork,veil,.49+bias*1.03).a-.53;
       float spray=texture2D(uArtwork,veil*3.71+vec2(.0022,.007)*time,.62+bias*.97).a-.53;
       float fluff=smoothstep(-.083,.265,lace.b+.54*tide.b+.14*lace.g);
       float outline=1.-smoothstep(blur,.204+blur,abs(distanceToLip+.089));
       float mass=clamp(.65*plume+.62*fluff+.34*outline,0.,1.);
       float energy=1.-.537*smoothstep(.57,3.1,stride);
       if(stride>.21&&dist<24.){
         vec2 currentUV=move.xz*vec2(.058,.072);
         float a=texture2D(uArtwork,veil-currentUV,.71+.69*bias).a-.53;
         float b=texture2D(uArtwork,veil+currentUV,.71+.69*bias).a-.53;
         bubbles=.29*(a+b)+.42*bubbles;
         spray*=.573;
       }
       float white=clamp(mass*(.782+energy*(.683*bubbles+.58*spray)+.49*lace.b),0.,1.);
       vec3 foam=vec3(.941,.975,.956)*(.41+.68*uLight)*(.69+.31*vis);
       vec3 shallow=mix(wash,foam,.067+white*.933);
       c*=1.-.14*soak;
       c=mix(c,shallow,foamCover*(1.-tongue*(.059+.51*(1.-white))));
       c=mix(wash,c,smoothstep(.066,.75,bank));
     }
   }
`;
