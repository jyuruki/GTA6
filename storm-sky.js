// Tileable noise across azimuth keeps the cloud deck continuous across north.
const clamp=x=>Math.max(0,Math.min(1,x));
function corner(x,y,period){
  let n=Math.imul((x%period+period)%period,2246822507)^Math.imul(y,3266489909);
  n=Math.imul(n^(n>>>13),16777619);return ((n^(n>>>16))>>>0)/4294967295;
}
function field(u,v,bands){
  const x=u*bands,y=v*bands*.82,i=Math.floor(x),j=Math.floor(y);
  let a=x-i,b=y-j;a=a*a*(3-2*a);b=b*b*(3-2*b);
  const low=corner(i,j,bands)*(1-a)+corner(i+1,j,bands)*a;
  const high=corner(i,j+1,bands)*(1-a)+corner(i+1,j+1,bands)*a;
  return low+(high-low)*b;
}
export function createStormPanorama(){
  const layer=document.createElement('canvas'),night=document.createElement('canvas');
  layer.width=night.width=640;layer.height=night.height=144;
  const ctx=layer.getContext('2d'),dim=night.getContext('2d'),lit=ctx.createImageData(layer.width,layer.height),dark=dim.createImageData(layer.width,layer.height);
  for(let y=0,k=0;y<layer.height;y++){
    const h=1-y/(layer.height-1),alt=Math.pow(h,.56);
    for(let x=0;x<layer.width;x++,k+=4){
      const u=x/layer.width,v=alt*.92+field(u,alt,6)*.055;
      const cloud=.53*field(u,v,9)+.28*field(u,v,19)+.13*field(u,v,38)+.06*field(u,v,81);
      const scud=clamp((field(u+.18,v*.95,16)-.45)*2.6);
      const shade=clamp((cloud-.19)*1.97-scud*.23),fade=clamp(h*13);
      lit.data[k]=120+((39+shade*118)-120)*fade;
      lit.data[k+1]=142+((55+shade*113)-142)*fade;
      lit.data[k+2]=151+((64+shade*109)-151)*fade;
      dark.data[k]=24+((5+shade*32)-24)*fade;
      dark.data[k+1]=35+((11+shade*34)-35)*fade;
      dark.data[k+2]=45+((20+shade*38)-45)*fade;
      lit.data[k+3]=dark.data[k+3]=255;
    }
  }
  ctx.putImageData(lit,0,0);dim.putImageData(dark,0,0);
  return {day:layer,night};
}
