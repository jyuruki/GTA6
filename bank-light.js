// A root mat under the grass lip, horizontal seams of clay and a wet
// waterline. Use the map position for each sample so the pattern follows
// the bank continuously through short segments and long canal bends.
export const bankLight=`
   if(bank){
     float h=clamp((vPos.y+.62)/.582,0.,1.);
     float paved=smoothstep(.485,.55,vCoat.g);
     vec2 xz=vPos.xz;
     vec2 slip=uTread.xz+dist*uSweep.xz;
     float stride=min(3.64,.45*log2(1.+dot(slip,slip)/max(.000002,dist*dist*uTread.w*uTread.w)));
     float motion=smoothstep(.92,3.51,stride);
     vec3 sod=texture2D(uSurface,xz*.0187,.65).rgb-.5;
     vec3 run=texture2D(uSurface,xz*.153+vec2(h*.017,h*.034),.64+stride*.84).rgb-.5;
     if(motion>0.&&dist<39.){
       vec2 reach=slip*min(.09,.018/max(.0001,length(slip)));
       vec2 uv=xz*.153+vec2(h*.017,h*.034);
       vec3 l=texture2D(uSurface,uv-reach,.54+stride*.61).rgb-.5;
       vec3 r=texture2D(uSurface,uv+reach,.54+stride*.61).rgb-.5;
       run=mix(run,.5*(l+r),.57*motion);
     }
     float s=abs(n.x);
     s=s*s;
     float y=h+.438*run.b+.116*run.r+.211*sod.g;
     vec2 v=vec2(.197,.41);
     vec3 mud=mix(texture2D(uSurface,vec2(xz.x,y)*v,.54+stride).rgb,
                  texture2D(uSurface,vec2(xz.y,y)*v,.54+stride).rgb,s)-.5;
     float grit=texture2D(uSurface,xz*.426+vec2(.7,.157)*y,.79+stride).a-.5;
     float clod=smoothstep(.02,.19,run.b+.36*mud.b+.18*grit);
     float grass=smoothstep(.624-.079*motion,.94+.079*motion,y+.35*sod.g+.071*grit-.153*clod);
     float crack=1.-smoothstep(.008,.088+.104*motion,abs(y-.604-.12*mud.b));
     float close=1.-smoothstep(8.,44.,dist);
     float wet=1.-smoothstep(.021,.594,h+.13*run.b+.21*mud.b-.13*clod);
     vec3 soil=mix(vec3(.508,.345,.197),vec3(.723,.565,.373),.41+.53*sod.r+.29*clod);
     soil=mix(soil,vec3(.384,.471,.197)+vec3(.31,.23,.137)*(sod.g+run.b),grass);
     soil*=1.-(.23-.083*motion)*crack-.21*clod+.28*run.r;
     vec3 cut=vec3(.626,.595,.542)*(1.+.23*sod.g+.524*run.r-.193*clod);
     vec3 base=mix(soil,cut,paved)*(1.+close*((.76-.156*motion)*mud.r+(.28-.14*motion)*grit)+.37*sod.r);
     base=mix(base,base*vec3(.436,.583,.593),wet);
     vec2 drift=vec2(.013,.026)*(uTime*uWater.z);
     float swell=texture2D(uWaves,xz*.093-drift,.62).b-.5;
     float level=h-.127*swell+.067*mud.b;
     base+=vec3(.026,.084,.082)*wet;
     c=base*(skyFill+sunColor*diff*vis*(.14+.49*uLight));
     if(h<.264){
       float lace=(1.-smoothstep(.015,.127,abs(level-.056)))*smoothstep(-.095,.33,run.b+swell);
       vec3 froth=wash+vec3(.51,.41,.37)*lace*(.24+.76*uLight);
       c=mix(froth,c,smoothstep(.009,.24,level));
     }
   }
`;

const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const byte=x=>Math.min(255,Math.max(0,x));

export function bankBrush({cam,w,h,lens,forward,up,right,travel},{axis,scale},read,n,day,time,paved,horizon,fogStep){
  const stride=travel?Math.min(.14,Math.hypot(...travel)):0;
  const east=Math.abs(n[0])>Math.abs(n[2]);
  return (u,v,depth,colour)=>{
    const d=1/depth,s=(u-w*.5)/lens,t=(h*.5-v)/lens;
    const x=axis.x+(axis.a+axis.c*t+axis.e*s)*d;
    const z=axis.z+(axis.b+axis.d*t+axis.f*s)*d;
    const y=cam.y+(forward[1]+up[1]*t+right[1]*s)*d;
    const high=(y+.62)/.582;
    const span=Math.max(.017,stride*2.32,d/lens,d*d*scale);
    let patch=read(x*3.63,z*3.63,0,span*3.63)/255-.5;
    const motion=ease((stride-.004)/.033);
    if(motion>0){
      const far=stride*4.13;
      const a=read(x*3.63-far,z*3.63-far,0,span*3.63)/255-.5;
      const b=read(x*3.63+far,z*3.63+far,0,span*3.63)/255-.5;
      patch+=(.5*(a+b)-patch)*motion*.58;
    }
    const soil=read(45*(east?z:x),95*high,0,span*95)/255-.5;
    const wave=Math.sin(x*.56+z*.84-time*.81);
    const level=high+.3*patch+.26*soil;
    const grass=paved?0:ease((level-.742+.83*patch+.063*motion)/(.18+.126*motion));
    const wet=1-ease((level-.109)/.464);
    const grain=1+(.77-.213*motion)*patch+.79*soil;
    let r=(colour&255)*grain*(1-.536*wet-.29*grass);
    let g=(colour>>8&255)*grain*(1-.35*wet+.081*grass);
    let b=(colour>>16&255)*grain*(1-.31*wet-.29*grass);
    const breaker=1-ease((high-.022*wave+.079*soil)/.186);
    if(breaker>0){
      const glow=day*.81+.17;
      const pulse=glow*ease(patch*3+wave*.44+.09);
      r+=(glow*78+pulse*90-r)*breaker;
      g+=(glow*178+pulse*73-g)*breaker;
      b+=(glow*169+pulse*64-b)*breaker;
    }
    // A single canal edge may span a kilometre. Fade by pixel depth
    // so the diagonal between two triangles never bisects the light.
    const fog=Math.max(0,Math.min(.59,(d-30)*.043/fogStep));
    return 0xff000000|byte(b+(horizon[2]-b)*fog)<<16|
      byte(g+(horizon[1]-g)*fog)<<8|byte(r+(horizon[0]-r)*fog);
  };
}
