import {skinShader} from './actor-skin.js';
import {expressionShader} from './expressions.js';

// Preserve the Blender material group even after changing clothes and
// recolouring a face. All 27 joints fit in five bits. Use the spare IDs
// between rigid and weighted joints to carry the joint and the finish.
const surfaces=new Map();
for(const [group,list] of [
  [1,'skin blush shade freckle lip rose'],
  [2,'hair lock shine fade beard stubble brow lash'],
  [3,'sclera iris pupil glint'],
  [4,'gold metal button dial brass'],
  [5,'lens glass echo']
])for(const name of list.split(' '))surfaces.set(name,group);
export const actorFinish=slot=>surfaces.get(slot)||0;
// An insert on an arm uses the long form of the plain finish. It follows
// the same joint but does not take the sleeve's weave.
export const rigidTag=(j,finish)=>finish===null?-64-j:finish?-64-finish*32-j:-1-j;

// Match the dry run in scripts/skin-check.py to the actual position and
// normal path. A shared vertex can belong to two surfaces, so bake the
// surface per triangle corner just before constructing the index buffer.
export function weightedTag(tag,rigid){
  const code=-16-tag,pair=code>>7;
  const child=pair>=240?pair-224:pair>>4;
  const group=rigid<-32?(-rigid-64)&~31:0;
  return -16-((32+group+child)<<7)-(code&127);
}
export const actorJointShader=`${expressionShader}
  if(aMat< -511.5){
    ${skinShader}
  }else if(aMat<-.5){
    float slot=-aMat-1.;
    if(slot>62.5){
      slot-=63.;
      // Sunglasses sit on the head joint. Use a half step so the new
      // finish stays in the actor range alongside eyes and jewellery.
      material=slot>=160.?-30.5:-27.-floor(slot/32.);
      slot=mod(slot,32.);
    }
    mat4 bone=uJoint[int(slot)];
    p=(bone*vec4(p,1.)).xyz;
    n=mat3(bone)*n;
  }
`;

// A large sky source from the opposite horizon keeps the face readable
// in the shade. Only specular reflection moves with the viewer. Work in
// the same display colour space as the rest of the street shader.
export const portraitLightShader=`
   if(vMat<-.5&&vMat> -31.5&&dist<21.){
     float close=1.-smoothstep(8.,21.,dist);
     vec3 softKey=normalize(vec3(-uSun.x,.73,-uSun.z));
     vec3 cool=mix(vec3(.52,.70,1.),vec3(.81,.925,1.),uLight);
     float fill=clamp(.46+.54*dot(n,softKey),0.,1.);
     float nv=clamp(dot(-ray,n),0.,1.);
     float edge=(1.-nv)*(1.-nv);
     vec3 reflected=reflect(ray,n);
     float skySpec=max(0.,dot(reflected,softKey));
     float direct=max(0.,dot(reflected,uSun));
     float bright=uLight*vis*(1.-uWeather.x*.85);
     vec3 light=vec3(0.);
     if(abs(vMat+28.)<.2){
       // A darker diffuse base keeps direct light directional across
       // the bridge of the nose, even on very pale complexions.
       c*=1.-.142*close*bright;
       float wrap=clamp(.5+.5*dot(n,uSun),0.,1.);
       vec3 bounceTint=mix(vec3(1.,.628,.445),vec3(1.,.85,.712),wrap);
       light=vColor*(vec3(.093,.052,.037)+fill*cool*(.261-.115*uLight));
       light+=vColor*bounceTint*(.112*bright*(1.-wrap));
       light+=cool*(.011+.060*pow(skySpec,9.)+.031*edge)*fill;
       light+=sunColor*(.086*pow(direct,14.)+.046*edge)*bright;
     }else if(abs(vMat+29.)<.2){
       float strand=1.-smoothstep(.02,.51,abs(reflected.y-.57));
       light=cool*(.016*fill+.062*strand*fill+.045*edge);
       light+=sunColor*bright*(.138*pow(direct,8.)+.073*edge);
     }else if(abs(vMat+30.)<.2){
       light=vec3(.022,.019,.017)+vColor*cool*(.16+.135*fill)*(1.-.7*uLight);
       light+=cool*(.137*pow(skySpec,25.)+.059*edge);
       light+=sunColor*.27*bright*pow(direct,31.);
     }else if(abs(vMat+30.5)<.2){
       // Convex tinted lenses. Keep a moving horizon and sky band even
       // when the reflected sun is hidden by the brim of a cap.
       float sky=smoothstep(-.12,.42,reflected.y);
       float band=1.-smoothstep(.025,.137,abs(reflected.y-.051));
       light=mix(vec3(.037,.027,.019),cool*.237,sky)*(.3+.7*uLight);
       light+=cool*(.083*band+.207*edge+.091*pow(skySpec,13.));
       light+=sunColor*bright*.577*pow(direct,47.);
     }else if(abs(vMat+31.)<.2){
       float strip=1.-smoothstep(.03,.24,abs(reflected.y-.31));
       light=vColor*cool*(.128+.53*strip+.22*edge);
       light+=sunColor*bright*.66*pow(direct,23.);
     }else{
       light=vColor*cool*(.068*fill+.045*edge)+cool*.014*edge;
     }
     // Suppress the fill on an already bright face. Scale by the strongest
     // channel to retain skin hue instead of clipping the channels in turn.
     float level=max(max(c.r,c.g),c.b);
     float headroom=1.-.69*smoothstep(.47,.892,level);
     c+=light*close*headroom;
   }
`;
