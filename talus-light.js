// Encoded in the fourth component of each camera-relative placement.
// Stretch just the foot into the bank. Halfway down the foot the normal
// sees the inverse of this stretch, leaving the sculpted cap unchanged.
export const talusVertex=`
  if(abs(aMat-200.)<.1){
    float code=abs(pose.w);
    float radius=floor(code/16384.)/128.;
    float fall=floor(mod(code,16384.)/1024.)*.1;
    n.y/=1.+fall/.335*smoothstep(0.,.087,-p.y)*(1.-smoothstep(.286,.354,-p.y));
    p.y-=clamp(-p.y/.335,0.,1.)*fall;
    p*=radius;
    if(pose.w<0.)material=201.;
    pose.w=mod(code,1024.)*.0061359231515;
  }
`;

// The fracture sheet and dip match the surrounding relief, with finer
// veins exposed at arm's length. Integrate the two ends of the shutter
// along the surface and increase the mip footprint in motion.
export const talusLight=`
 if(vMat>199.5&&vMat<201.5){
   vec3 local=vPos-vec3(0.,0.,-6000.);
   local.y+=.154*local.x-.091*local.z;
   vec3 w=n*n;
   w=w*w/dot(w,w);
   vec3 move=uTread.xyz+dist*uSweep;
   float tilt=dot(ray,n);
   move-=ray*(dot(n,move)*tilt/max(.012,tilt*tilt));
   move*=min(1.,.172/max(.0001,length(move)));
   float stride=length(move)/max(.0004,dist*uTread.w);
   float bias=min(3.77,.5*log2(1.+stride*stride*3.02));
   move.y+=.154*move.x-.091*move.z;
   vec3 axis=move*.484*smoothstep(.19,.94,stride)*(1.-smoothstep(27.,46.,dist));
   vec3 coarse=vec3(.076,.109,.076),fine=vec3(.315,.398,.315);
   vec4 bed=strata((local-axis)*coarse,w,.39+bias*.81);
   vec4 grit=strata((local-axis)*fine,w,.68+bias);
   if(stride>.19&&dist<46.){
     bed=mix(bed,strata((local+axis)*coarse,w,.39+bias*.81),.5);
     grit=mix(grit,strata((local+axis)*fine,w,.68+bias),.5);
   }
   n=normalize(n+.838*bed.xyz+.683*grit.xyz);
   vColor*=mix(vec3(1.),vec3(1.176,.736,.562),step(200.5,vMat));
   vColor*=vec3(.94+.819*bed.w+.29*grit.w)*(1.-.19*uWeather.z);
 }
`;
