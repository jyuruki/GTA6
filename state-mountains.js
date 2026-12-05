// Compact uplifts occupy the open interiors of surveyed park road loops.
// The reference supplies the park footprint, not summit names or heights.
export const summits=[
  {id:'kalaga',name:'Mount Kalaga',u:285,v:190,rx:17.4,rz:15.7,angle:-.43,rise:510},
  {id:'sawtooth',name:'Sawtooth Ridge',u:363,v:168,rx:11.5,rz:15.2,angle:.11,rise:395},
  {id:'red-bluff',name:'Red Bluff',u:410,v:213,rx:12.8,rz:12.1,angle:.55,rise:346},
  {id:'cedar',name:'Cedar Crown',u:288,v:136,rx:11.5,rz:10.5,angle:-.67,rise:259}
];
const clamp=x=>Math.max(0,Math.min(1,x));
function shape(peak,u,v){
  const dx=u-peak.u,dz=v-peak.v,c=Math.cos(peak.angle),s=Math.sin(peak.angle);
  const a=(dx*c+dz*s)/peak.rx,b=(dz*c-dx*s)/peak.rz,r=Math.hypot(a,b);
  if(r>=1)return 0;
  const t=Math.atan2(b,a),core=clamp((1-r)/.92),smooth=core*core*(3-2*core);
  // Asymmetric ribs, saddles and short rock spurs taper into an unbroken foot.
  const ribs=(.09*Math.sin(3*t+.5)+.075*Math.cos(5*t-r*3.5)+.058*Math.sin(2*t+r*5.5))*Math.min(1,r*6);
  return peak.rise*Math.max(0,smooth+Math.sin(Math.PI*core)*ribs);
}
export function createMountainPatches({x0,z0,spacing,scaleX,scaleZ}){
  const step=spacing/4,cells=new Map(),coarse=new Set();
  const key=(i,j)=>i+j*2048;
  for(const peak of summits){
    const cx=(peak.u-310)*scaleX,cz=(peak.v-425)*scaleZ,reach=Math.max(peak.rx,peak.rz)*Math.max(scaleX,scaleZ);
    for(let j=Math.floor((cz-reach-z0)/step);j<=Math.ceil((cz+reach-z0)/step);j++){
      for(let i=Math.floor((cx-reach-x0)/step);i<=Math.ceil((cx+reach-x0)/step);i++){
        const h=shape(peak,(x0+i*step)/scaleX+310,(z0+j*step)/scaleZ+425);
        if(!h)continue;
        cells.set(key(i,j),h);
        for(const di of [-1,0])for(const dj of [-1,0])coarse.add(key(Math.floor((i+di)/4),Math.floor((j+dj)/4)));
      }
    }
  }
  function height(x,z){
    const gx=(x-x0)/step,gz=(z-z0)/step,i=Math.floor(gx),j=Math.floor(gz);
    const f=gx-i,t=gz-j,k=key(i,j),a=cells.get(k)||0,b=cells.get(k+1)||0,c=cells.get(k+2048)||0,d=cells.get(k+2049)||0;
    return f+t<=1?a+(b-a)*f+(c-a)*t:d+(c-d)*(1-f)+(b-d)*(1-t);
  }
  return {height,refined:(i,j)=>coarse.has(key(i,j))};
}
