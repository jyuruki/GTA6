// Local streets and pavements share the metre coordinates used by the
// highway paint. Everything here is filtered into the top surface.
export const foundryURL=new URL('./art/foundry-c352cd405d19.webp',import.meta.url).href;
export const pavementLight=`
// Project translation and lens rotation onto the street. Keep the
// close aggregate sharp at rest and integrate it over a moving pixel.
float streetSpan(float dist){
 vec2 slip=uTread.xz+dist*uSweep.xz;
 return min(.14,length(slip));
}
float streetFilter(float dist){
 float travel=streetSpan(dist)/max(.00055,dist*uTread.w);
 return min(3.45,.56*log2(1.+1.56*travel*travel));
}
vec2 roadFoot(vec2 uv,float dist){
 #ifdef INK_DERIVATIVES
 return clamp(fwidth(uv.xy)+vec2(min(.066,streetSpan(dist))*.812),vec2(.003),vec2(5.));
 #else
 return max(vec2(.009,.017),vec2(.002,.006)*dist);
 #endif
}

vec3 walkway(vec2 uv,float dist){
 vec2 pixel=roadFoot(uv,dist)+2.60*min(.073,streetSpan(dist));
 float x=uv.x+1.17,t=uv.y;
 float rate=1.-smoothstep(19.,65.,dist);
 float wear=texture2D(uSurface,vScene.xz*.163,.89).g-.5;
 float focus=streetFilter(dist);
 float small=(texture2D(uSurface,vScene.xz*1.32,.28+focus).a-.5)/(1.+.812*focus);
 float slab=mod(t+1.7,3.4)-1.7;
 float join=inkBand(slab,.009,pixel.y);
 float nearJoin=inkBand(slab,.028,pixel.y);
 float lip=inkBand(slab+.023,.009,pixel.y);
 float channel=inkBand(x-.236,.012,pixel.x);
 float border=inkBand(x-1.541,.848,pixel.x);
 float salt=1.-smoothstep(.16,.53,x);
 float pits=(hash(vec2(floor(t/3.4),floor((x-.236)*.756)))-.5)*.094;
 vec3 top=vec3(.582,.555,.512)*(1.+wear*.221+(small*.31+pits)*rate);
 top*=1.-.051*border;
 top=mix(top,vec3(.574,.534,.481)*(1.+wear*.32),salt);
 float grit=(1.-smoothstep(.03,.31,2.34-x))*.17;
 top*=1.-grit-.051*salt;
 float line=max(channel,join);
 top*=1.+rate*(.075*lip-.129*nearJoin-.326*line+.072*inkBand(x-.203,.013,pixel.x));
 return top;
}

vec3 townLane(vec3 uv,float dist,vec3 tar){
 if(dist>=256.)return tar;
 vec2 pixel=roadFoot(uv.xy,dist);
 float side=abs(uv.x);
 float close=1.-smoothstep(29.,103.,dist);
 float stripe=inkBand(side-3.28,.055,pixel.x);
 float edge=smoothstep(3.5,4.046,side);
 float wheels=abs(abs(side-1.6)-.883);
 float grime=1.-smoothstep(.078,.564,wheels);
 float shoulder=1.-smoothstep(.07,.48,abs(side-3.33));
 float seam=inkBand(side-3.477,.021,pixel.x);
 vec3 body=tar*(1.+.135*shoulder-.32*edge*edge-.118*grime*close);
 body=mix(body,vec3(.45,.429,.405),.43*smoothstep(3.44,3.52,side)*(1.-edge));
 body*=1.-(.15*seam+.16*edge)*close;
 float paint=clamp(.743+.195*(texture2D(uSurface,vScene.xz*.149,.81).r-.5),.54,.83);
 body=mix(body,vec3(.863,.841,.744),paint*stripe);
 if(uv.z>7.5){
  float dash=inkBand(mod(uv.y+3.9,7.8)-3.9,1.31,pixel.y);
  dash=mix(dash,.336,smoothstep(2.,6.,pixel.y));
  body=mix(body,vec3(.935,.691,.294),.94*paint*dash*inkBand(side,.061,pixel.x));
 }
 return mix(body,tar,smoothstep(104.,256.,dist));
}

// The iron chart was cast straight down onto six editable Blender models.
// Project the gradient back through the road axes for the sun highlight.
vec3 ironwork(vec3 base,vec2 uv,vec3 n,vec3 toEye,vec3 sky,vec3 direct,float distance){
 vec2 pixel=roadFoot(uv,distance);
 vec2 axis=vec2(1.,0.);
 #ifdef INK_DERIVATIVES
 vec2 screenX=dFdx(uv),screenY=dFdy(uv);
 float det=screenX.x*screenY.y-screenY.x*screenX.y;
 vec2 along=screenX.x*dFdy(vScene.xz)-screenY.x*dFdx(vScene.xz);
 axis=normalize(sign(det)*along+vec2(1.e-12,0.));
 #endif
 float cell=floor((uv.y+36.)/72.);
 float t=uv.y-cell*72.,alt=mod(cell,2.);
 vec2 local=vec2(t,uv.x-(1.-2.*alt)*1.944);
 vec2 panel=vec2(.25+.5*alt,.25);
 float edge=length(local)-.474;
 float row=mod(t-11.+18.,36.)-18.;
 float weather=abs(uv.x)-3.65;
 if(abs(weather)<.605){
   float style=mod(floor((t-11.+18.)/36.)+step(0.,uv.x)+alt,2.);
   bool trunk=row<4.5;
   local=vec2(row-(trunk?0.:9.),weather);
   panel=vec2(trunk?.32:.805,.625+style*.25);
   vec2 block=abs(local)-vec2(trunk?.574:.303,.198);
   edge=length(max(block,0.))-.023;
   if(uv.x<0.)local.y=-local.y;
 }
 float pitch=max(pixel.x,pixel.y);
 float opacity=(1.-smoothstep(-.007,.022+min(.06,.5*pitch),edge))*
   (1.-smoothstep(16.,41.,distance))*(1.-smoothstep(.068,.31,pitch));
 if(opacity<.003)return base;
 vec3 sampleA=texture2D(uArtwork,panel+.5*local,.325+.82*streetFilter(distance)).rgb;
 vec2 tilt=(sampleA.gb-vec2(128./255.))*1.44;
 vec2 gradient=mat2(axis,vec2(-axis.y,axis.x))*tilt;
 vec3 normal=normalize(n+vec3(gradient.x,0.,gradient.y));
 float spec=pow(max(0.,dot(reflect(-toEye,normal),uSun)),24.);
 vec3 k=vec3(1.);
 if(panel.y<.5){
   float r=length(local);
   float ring=smoothstep(.419,.43,r)*(1.-smoothstep(.451,.459,r));
   k=mix(k,vec3(1.23,.86,.65),ring);
   if(alt>.5&&r<.146)k=mix(vec3(.62,1.08,1.19),k,smoothstep(.36,.59,sampleA.r));
 }
 k=mix(k,vec3(1.31,.96,.655),smoothstep(.473,.64,sampleA.r));
 vec3 lit=sampleA.r*k*(sky*.934+direct*max(0.,dot(normal,uSun)));
 lit+=spec*direct*.41;
 return mix(base,lit,opacity);
}
`;
