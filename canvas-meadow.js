// The plain and the toes of the hills meet at the same elevation but
// use different passes in Canvas. Shade the grass continuously in map
// coordinates, with a softly varying transition to the mineral map.
const ease=t=>t>=1?1:t<=0?0:t*t*(3-2*t);
const byte=v=>v<0?0:v>255?255:v;

// Bake the two largest, relatively prime scales of vegetation together
// once. Both axes wrap exactly at the boundary of the field. The much
// finer grain is fixed in the world and fades with the projected span.
export function meadowField(filtered){
  const field=new Float32Array(256*256);
  for(let j=0;j<256;j++)for(let i=0;i<256;i++){
    const u=i*.5,v=j*.5;
    const moss=filtered(u,v,0,1.84)-128;
    const tufts=filtered(3*u-2*v,2*u+3*v,0,1.56)-128;
    field[i+256*j]=moss*.00524+tufts*.00249;
  }
  return (x,z,d,span)=>{
    const u=x*.564,v=z*.564,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
    const l=i&255,r=(i+1)&255,t=(j&255)<<8,k=((j+1)&255)<<8;
    const m=field[t+l]+(field[t+r]-field[t+l])*a;
    const n=field[k+l]+(field[k+r]-field[k+l])*a;
    const patch=(m+(n-m)*b)*ease((17-span)/15);
    if(d>=94||span>=.56)return patch;
    return patch+(filtered(x*7.68,z*7.68,0,span*8)-128)*.00149*
      ease((94-d)/71)*ease((.56-span)/.39);
  };
}

export function meadowPaint(field,grass,horizon,haze,travel=0){
  const r=grass&255,g=grass>>8&255,b=grass>>16&255;
  return (x,z,d,span,y=-.038,hill=0,tone=1)=>{
    const t=field(x,z,d,Math.max(span,travel));
    const fog=Math.min(.70,Math.max(0,(d-32)*haze));
    let red=r*(1+t),green=g*(1+.861*t),blue=b*(1+.517*t);
    if(y>-.038){
      const k=ease((y+.038)/Math.min(8,Math.max(2.65,5.97+t*14)));
      tone*=1+t*.749;
      red+=((hill&255)*tone-red)*k;
      green+=((hill>>8&255)*tone-green)*k;
      blue+=((hill>>16&255)*tone-blue)*k;
    }
    return 0xff000000|byte(blue+(horizon[2]-blue)*fog)<<16|
      byte(green+(horizon[1]-green)*fog)<<8|byte(red+(horizon[0]-red)*fog);
  };
}

export function meadowBrush({cam,w,h,lens,forward,up,right},paint){
  return (sx,sy,depth,color,{axis,scale})=>{
    const d=1/depth,u=(sx-w*.5)/lens,v=(h*.5-sy)/lens;
    const x=cam.x+d*(forward[0]+up[0]*v+right[0]*u);
    const y=cam.y+d*(forward[1]+up[1]*v+right[1]*u);
    const z=cam.z+d*(forward[2]+up[2]*v+right[2]*u);
    const span=Math.max(d/lens,d*d*scale);
    let tone=1;
    if(y>-.038&&d<140){
      const s=axis.x+(axis.a+axis.c*v+axis.e*u)*d;
      const t=axis.z+(axis.b+axis.d*v+axis.f*u)*d;
      tone=axis.read(s,t,d,span);
    }
    return paint(x,z,d,span,y,color,tone);
  };
}
