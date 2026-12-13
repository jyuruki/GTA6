// The plank coordinates are endpoints, half-widths and shifts of complete
// rows. Snap those fractions back after 8-bit vertex storage. Use the last
// byte for the orientation of each span, shared by all four corners.
export const cedarVertex=`
 if(uStatic&&abs(aMat-199.)<.1){
   vCoat.xy=floor(aColor.xy*vec2(2.,48.)+.5)/vec2(2.,24.);
   float yaw=aColor.b*6.2831853;
   vBind.xy=vec2(cos(yaw),sin(yaw));
 }
 if(!uStatic&&aMat>203.5&&aMat<209.5){
   // The shore wings meet in a mitre. Keep the grain aligned with
   // each tread on its own side. UVs are local to the instanced kit.
   float stride=aMat<206.5?.25:aMat<207.5?6./26.:aMat<208.5?7./30.:8./34.;
   // Keep the object axes. The instanced station ramps follow the
   // coast and can rotate independently of the east-west quays.
   float yaw=uModel.w+aObjectPose.w;
   vBind.zw=vec2(cos(yaw)-(aMat==205.&&aPos.z<0.?5.:2.),sin(yaw));
   vBind.xy=aMat==205.?vec2(aPos.x/3.2,(abs(aPos.z)-6.125)/(12.*.368)):
            aMat==206.?vec2(aPos.z/3.2,-aPos.x/(12.*.368)):
                        vec2(aPos.z/3.2,aPos.x/(24.*stride));
 }
`;

export const cedarShader=`
vec3 quayLight(inout vec3 n,float dist){
 bool reverse=vBind.z< -3.5;
 vec3 u=vec3(vBind.z+(reverse?5.:2.),0.,vBind.w),v=vec3(-u.z,0.,u.x);
 bool wing=abs(vMat-205.)<.5;
 vec3 along=wing?v:u;
 vec3 move=uTread.xyz+dist*uSweep;
 // A sideways track can cross hundreds of knot and grain texels
 // even if it does not cross a single plank boundary.
 float grain=dot(move,wing?u:v),pitch=dot(move,along);
 float width=min(.162,length(vec2(pitch,.846*grain)))/max(.002,dist*uTread.w);
 float bias=.43+min(3.39,.52*log2(1.+width*width*1.42));
 vec3 paint=texture2D(uArtwork,vBind.xy,bias).rgb;
 if(width>.22&&dist<41.){
   float rows=vMat<204.5?.166667:vMat<206.5?.22645:vMat<207.5?.18056:vMat<208.5?.17857:.17708;
   vec2 drift=vec2(grain*.3125,(reverse||abs(vMat-206.)<.5?-pitch:pitch)*rows);
   vec2 travel=drift*min(1.19-.285*abs(grain)/max(.00001,length(move.xz)),.034/max(.00001,length(drift)));
   vec3 lo=texture2D(uArtwork,vBind.xy-travel,bias).rgb;
   vec3 hi=texture2D(uArtwork,vBind.xy+travel,bias).rgb;
   paint+=(lo+hi-2.*paint)*(.316*smoothstep(.22,1.,width)*(1.-smoothstep(29.,41.,dist)));
 }
 float close=1.-smoothstep(39.,96.,dist);
 float fibre=(paint.g-.5)*(1.-smoothstep(9.,53.,dist));
 n=normalize(n+along*fibre*.47);
 vec3 stock=mix(vec3(.608,.531,.453),vec3(.741,.46,.28),paint.b);
 return mix(vCoat,mix(vCoat,stock,.53+.233*smoothstep(.56,4.,width))*(.134+1.698*paint.r),close)*(1.-.21*uWeather.z);
}
vec3 timberLight(inout vec3 n,float dist){
 vec3 along=vec3(vBind.x,0.,vBind.y);
 along=normalize(along-n*dot(n,along));
 vec3 move=uTread.xyz+dist*uSweep;
 float pitch=dot(move,along);
 float stride=min(.162,abs(pitch))/max(.002,dist*uTread.w);
 float bias=.58+min(3.1,.5*log2(1.+stride*stride*1.328));
 vec3 paint=texture2D(uArtwork,vCoat.xy,bias).rgb;
 if(stride>.18&&dist<55.){
   float amount=.315*smoothstep(.18,.86,stride)*(1.-smoothstep(36.,53.,dist));
   vec2 stepUV=vec2(0.,min(.026,abs(pitch)*.198));
   vec3 a=texture2D(uArtwork,vCoat.xy+stepUV,bias).rgb;
   vec3 b=texture2D(uArtwork,vCoat.xy-stepUV,bias).rgb;
   paint+=amount*(a+b-2.*paint);
 }
 float fibre=(paint.g-.5)*(1.-smoothstep(11.,67.,dist));
 n=normalize(n+along*fibre*.78);
 vec3 heart=vec3(.649,.408,.233),silver=vec3(.59,.54,.464);
 vec3 tint=mix(silver,heart,paint.b);
 float value=.086+1.81*paint.r;
 return tint*value*(1.-.19*uWeather.z);
}
`;
