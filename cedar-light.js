// The plank coordinates are endpoints, half-widths and shifts of complete
// rows. Snap those fractions back after 8-bit vertex storage. Use the last
// byte for the orientation of each span, shared by all four corners.
export const cedarVertex=`
 if(uStatic&&abs(aMat-199.)<.1){
   vCoat.xy=floor(aColor.xy*vec2(2.,48.)+.5)/vec2(2.,24.);
   float yaw=aColor.b*6.2831853;
   vBind.xy=vec2(cos(yaw),sin(yaw));
 }
`;

export const cedarShader=`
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
